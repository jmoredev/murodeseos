import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    reserveWishlistItem,
    cancelWishlistReservation,
    getWishlistReservationStates,
    getWishlistReservationStatesSafe,
    isWishSchemaMismatchError,
    WishAlreadyReservedError,
    WishNotAvailableError,
    WishReservationError,
    WishSchemaMismatchError,
} from '@/lib/wish-reservation';
import { supabase } from '@/lib/supabase';

describe('wish-reservation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // El mock global de Supabase no declara `rpc`; se añade aquí.
        (supabase as any).rpc = vi.fn();
    });

    it('reserves by inserting item_id and reserver_id, no legacy column', async () => {
        const insert = vi.fn().mockResolvedValue({ error: null });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        await expect(reserveWishlistItem('wish-1', 'user-2')).resolves.toBe('user-2');

        expect(supabase.from).toHaveBeenCalledWith('wishlist_reservations');
        expect(insert).toHaveBeenCalledWith({ item_id: 'wish-1', reserver_id: 'user-2' });
        // El payload tiene exactamente estas dos claves: ninguna columna heredada.
        expect(Object.keys(insert.mock.calls[0][0]).sort()).toEqual(['item_id', 'reserver_id']);
    });

    it('maps 23505 (already reserved) to WishReservationError', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        await expect(reserveWishlistItem('wish-1', 'user-2')).rejects.toBeInstanceOf(WishReservationError);
    });

    it('23505 se distingue del resto: la carrera de dos reservas es un caso esperado (S16)', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        // La pantalla necesita saber que «ya lo tiene otra persona» para poder decirlo en vez de
        // dejar el deseo como libre; con el tipo genérico no podía afirmarlo.
        await expect(reserveWishlistItem('wish-1', 'user-2')).rejects.toBeInstanceOf(WishAlreadyReservedError);
    });

    it('42501 no se confunde con la carrera: ahí no se puede afirmar quién lo reservó', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: '42501', message: 'new row violates row-level security policy' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        const error = await reserveWishlistItem('wish-1', 'user-2').catch((err) => err);

        expect(error).toBeInstanceOf(WishReservationError);
        expect(error).not.toBeInstanceOf(WishAlreadyReservedError);
    });

    it('maps 42501 (RLS: not visible or own wish) to WishReservationError', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: '42501', message: 'new row violates row-level security policy' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        await expect(reserveWishlistItem('wish-1', 'user-2')).rejects.toBeInstanceOf(WishReservationError);
    });

    /**
     * `P0001` «Este deseo ya no está disponible.» (T9a1, R3-001; T9a2 · S24): el disparador
     * `tr_lock_wish_received` rechaza reservar un deseo que su dueño ya marcó como recibido. No es
     * «ya reservado» (`23505`) ni un RLS genérico (`42501`): se dice con su propia frase.
     */
    it('P0001 es un deseo que ya no está disponible, con su propio tipo y su frase', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: 'P0001', message: 'Este deseo ya no está disponible.' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        const error = await reserveWishlistItem('wish-1', 'user-2').catch((err) => err);

        expect(error).toBeInstanceOf(WishNotAvailableError);
        expect(error).toBeInstanceOf(WishReservationError);
        expect(error).not.toBeInstanceOf(WishAlreadyReservedError);
        expect(error.message).toBe('Este deseo ya no está disponible.');
    });

    /**
     * Sólo **la frase del disparador** es «el deseo ya no está disponible» (T9a3 · R1-P0001-GENERIC).
     * `P0001` es el código genérico de `raise` en PL/pgSQL: cualquier otro disparador —o una función
     * futura— lo usa para decir otra cosa, y contarla como «ya no está disponible» sería inventar.
     */
    it('un P0001 con otro mensaje no se lee como «ya no está disponible» (R1-P0001-GENERIC)', async () => {
        const error = { code: 'P0001', message: 'El cupón ya no vale.' };
        const insert = vi.fn().mockResolvedValue({ error });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        const lanzado = await reserveWishlistItem('wish-1', 'user-2').catch((err) => err);

        expect(lanzado).not.toBeInstanceOf(WishNotAvailableError);
        expect(lanzado).not.toBeInstanceOf(WishReservationError);
        // Sigue el camino de siempre: el error original, tal cual.
        expect(lanzado).toBe(error);
    });

    it('rethrows unrelated errors', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: '500', message: 'boom' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        await expect(reserveWishlistItem('wish-1', 'user-2')).rejects.toMatchObject({ code: '500' });
    });

    it('cancels the current user reservation', async () => {
        const maybeSingle = vi.fn().mockResolvedValue({ data: { item_id: 'wish-1' }, error: null });
        const chain = {
            delete: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            select: vi.fn().mockReturnThis(),
            maybeSingle,
        };
        vi.mocked(supabase.from).mockReturnValue(chain as any);

        await expect(cancelWishlistReservation('wish-1', 'user-2')).resolves.toBeUndefined();

        expect(supabase.from).toHaveBeenCalledWith('wishlist_reservations');
        expect(chain.eq).toHaveBeenCalledWith('item_id', 'wish-1');
        expect(chain.eq).toHaveBeenCalledWith('reserver_id', 'user-2');
        expect(chain.select).toHaveBeenCalledWith('item_id');
    });

    it('throws when the cancel delete returns no row', async () => {
        const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
        const chain = {
            delete: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            select: vi.fn().mockReturnThis(),
            maybeSingle,
        };
        vi.mocked(supabase.from).mockReturnValue(chain as any);

        await expect(cancelWishlistReservation('wish-1', 'user-2')).rejects.toBeInstanceOf(
            WishReservationError
        );
    });

    it('builds the reservation state map from the RPC rows', async () => {
        const rpc = vi.fn().mockResolvedValue({
            data: [
                { item_id: 'wish-1', reserved_by_me: true },
                { item_id: 'wish-2', reserved_by_me: false },
            ],
            error: null,
        });
        (supabase as any).rpc = rpc;

        const states = await getWishlistReservationStates('owner-1');

        expect(rpc).toHaveBeenCalledWith('get_wishlist_reservation_states', { owner_uuid: 'owner-1' });
        expect(states.get('wish-1')).toBe(true);
        expect(states.get('wish-2')).toBe(false);
        expect(states.has('wish-3')).toBe(false);
    });

    it('throws when the reservation state RPC fails instead of returning an empty map', async () => {
        const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'nope' } });
        (supabase as any).rpc = rpc;

        await expect(getWishlistReservationStates('owner-1')).rejects.toMatchObject({ message: 'nope' });
    });

    describe('getWishlistReservationStatesSafe', () => {
        it('returns the states without degradation when the RPC succeeds', async () => {
            const rpc = vi.fn().mockResolvedValue({
                data: [{ item_id: 'wish-1', reserved_by_me: true }],
                error: null,
            });
            (supabase as any).rpc = rpc;

            const { states, degraded } = await getWishlistReservationStatesSafe('owner-1');

            expect(degraded).toBe(false);
            expect(states.get('wish-1')).toBe(true);
        });

        it('returns degraded with no invented states when the RPC fails', async () => {
            const rpc = vi.fn().mockResolvedValue({
                data: null,
                error: { code: 'PGRST202', message: 'function not found' },
            });
            (supabase as any).rpc = rpc;

            const { states, degraded } = await getWishlistReservationStatesSafe('owner-1');

            expect(degraded).toBe(true);
            expect(states.size).toBe(0);
        });
    });

    describe('isWishSchemaMismatchError', () => {
        it('recognizes the schema-mismatch codes', () => {
            for (const code of ['42703', '42P01', '42883', 'PGRST202', 'PGRST204']) {
                expect(isWishSchemaMismatchError({ code, message: 'x' })).toBe(true);
            }
        });

        it('does not classify generic errors', () => {
            expect(isWishSchemaMismatchError({ code: '23505', message: 'duplicate key' })).toBe(false);
            expect(isWishSchemaMismatchError({ message: 'boom' })).toBe(false);
            expect(isWishSchemaMismatchError(new Error('boom'))).toBe(false);
        });
    });

    it('surfaces the actionable reload message on a schema mismatch', async () => {
        const insert = vi.fn().mockResolvedValue({
            error: { code: '42703', message: 'column "reserver_id" does not exist' },
        });
        vi.mocked(supabase.from).mockReturnValue({ insert } as any);

        await expect(reserveWishlistItem('wish-1', 'user-2')).rejects.toBeInstanceOf(WishSchemaMismatchError);
        await expect(reserveWishlistItem('wish-1', 'user-2')).rejects.toMatchObject({
            message: expect.stringContaining('Recarga la página'),
            cause: { code: '42703' },
        });
    });
});

import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserWishlistPage from '@/app/wishlist/[id]/index';
import { supabase } from '@/lib/supabase';

/**
 * Reservar con palabras y confirmación (08 · P1–P4, T5b · S4, S7, S16).
 *
 * Lo que se fija aquí, por la interfaz y por las llamadas a Supabase —nunca por el estado interno—:
 *
 * 1. Reservar **pide confirmación** en los dos sitios que lo ofrecen: la tarjeta de la lista y la
 *    barra fija del detalle (decisión del propietario en S16). Cancelar la hoja **no inserta**.
 * 2. Dejar de reservarlo **no** pide confirmación y borra la reserva propia.
 * 3. La **carrera** de dos reservas (`23505`, la clave primaria de `wishlist_reservations.item_id`)
 *    deja el deseo como *reservado por otra persona* y lo dice con la verdad; no se reintenta.
 * 4. El estado de reserva se lee **sólo** por el RPC `get_wishlist_reservation_states`: ninguna
 *    consulta nueva a `wishlist_reservations`, y de ella nunca sale quién reservó.
 */

let mockParams: Record<string, string> = {};

vi.mock('expo-router', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
    useLocalSearchParams: () => mockParams,
    useGlobalSearchParams: () => mockParams,
    Link: ({ children }: any) => children,
    useFocusEffect: (cb: any) => React.useEffect(cb, [cb]),
    useSegments: () => [],
    usePathname: () => '/wishlist/u-2',
}));

const DESEO = {
    id: 'i-1',
    title: 'Cafetera',
    links: [],
    image_url: null,
    price_numeric: 25,
    currency: 'EUR',
    notes: null,
    priority: 'high',
    excluded_group_ids: [],
};

/** Las dos escrituras de la reserva, para afirmar qué se pide y cuántas veces. */
const insertar = vi.fn();
const borrar = vi.fn();
/** Las tablas que se consultan con `select`: ninguna debe ser `wishlist_reservations`. */
const tablasLeidas: string[] = [];

const rpc = vi.fn();

function cadenas(reservaPropia: boolean) {
    vi.mocked(supabase.from).mockImplementation((tabla: string) => {
        if (tabla === 'wishlist_reservations') {
            const cadena: any = {
                insert: insertar,
                delete: () => cadena,
                select: () => {
                    tablasLeidas.push(tabla);
                    return cadena;
                },
                eq: () => cadena,
                maybeSingle: borrar,
            };
            return cadena;
        }

        const filas = tabla === 'wishlist_items' ? [DESEO] : [];
        if (tabla !== 'profiles') tablasLeidas.push(tabla);

        const cadena: any = {
            select: vi.fn().mockImplementation(() => cadena),
            insert: vi.fn().mockImplementation(() => cadena),
            delete: vi.fn().mockImplementation(() => cadena),
            update: vi.fn().mockImplementation(() => cadena),
            eq: vi.fn().mockImplementation(() => cadena),
            order: vi.fn().mockImplementation(() => cadena),
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
            maybeSingle: vi
                .fn()
                .mockResolvedValue({ data: tabla === 'profiles' ? { display_name: 'Ana' } : null, error: null }),
            then: (resolve: any) => Promise.resolve({ data: filas, error: null }).then(resolve),
        };
        return cadena;
    });

    rpc.mockResolvedValue({
        data: reservaPropia ? [{ item_id: DESEO.id, reserved_by_me: true }] : [],
        error: null,
    });
    (supabase as any).rpc = rpc;
}

async function abrirLista() {
    render(<UserWishlistPage />);
    const tarjeta = await screen.findByTestId(`wishlist-card-${DESEO.id}`, {}, { timeout: 4000 });
    return tarjeta;
}

async function abrirDetalle(tarjeta: HTMLElement) {
    fireEvent.click(within(tarjeta).getByText(DESEO.title));
    await screen.findByTestId('wish-detail-modal');
}

beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { id: 'u-2', name: 'Ana' };
    tablasLeidas.length = 0;

    insertar.mockResolvedValue({ error: null });
    borrar.mockResolvedValue({ data: { item_id: DESEO.id }, error: null });

    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'u-1' } }, error: null } as any);
    (supabase as any).channel = vi.fn(() => {
        const ch: any = { on: () => ch, subscribe: () => ch, unsubscribe: () => ch };
        return ch;
    });
    (supabase as any).removeChannel = vi.fn();

    cadenas(false);
});

describe('reservar pide confirmación (08 · P2)', () => {
    it('desde la tarjeta: la hoja «¿Lo regalas tú?» sale antes de insertar', async () => {
        const tarjeta = await abrirLista();

        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));

        expect(await screen.findByTestId('reserve-sheet')).toBeInTheDocument();
        expect(screen.getByText('¿Lo regalas tú?')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();

        // Cancelar la hoja no reserva nada y deja el deseo como estaba.
        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));

        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        expect(insertar).not.toHaveBeenCalled();
        expect(within(tarjeta).getByTestId('wish-reserve-button')).toBeInTheDocument();
    });

    it('desde la barra del detalle: también confirma, y al confirmar inserta una sola vez', async () => {
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        expect(await screen.findByTestId('reserve-sheet')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();

        await act(async () => {
            fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        });

        expect(insertar).toHaveBeenCalledTimes(1);
        expect(insertar).toHaveBeenCalledWith({ item_id: DESEO.id, reserver_id: 'u-1' });
        // El detalle abierto pasa al estado reservado por ti, con sus palabras.
        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú'),
        );
        expect(await screen.findByText('Regalo reservado')).toBeInTheDocument();
    });
});

describe('dejar de reservarlo no pide confirmación (S16)', () => {
    it('borra la reserva propia de una vez y vuelve a dejarlo libre', async () => {
        cadenas(true);
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú');

        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-detail-cancel-reserve-button'));
        });

        expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument();
        expect(borrar).toHaveBeenCalledTimes(1);
        await waitFor(() =>
            expect(screen.queryByTestId('wish-detail-reserved-by-me')).not.toBeInTheDocument(),
        );
        expect(screen.getByTestId('wish-detail-reserve-button')).toBeInTheDocument();
        expect(await screen.findByText('Reserva cancelada')).toBeInTheDocument();
    });
});

describe('la carrera de dos reservas (23505) deja el deseo reservado por otra persona', () => {
    it('lo dice con la verdad, sin reintentar y sin dejar el deseo como libre', async () => {
        insertar.mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await act(async () => {
            fireEvent.click(await screen.findByTestId('reserve-sheet-confirm'));
        });

        // Una sola petición: la carrera no se reintenta.
        expect(insertar).toHaveBeenCalledTimes(1);

        // El detalle abierto pasa al estado real: lo regala otra persona, y no hay botón.
        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-other')).toHaveTextContent(
                'Ya lo regala otra persona',
            ),
        );
        expect(screen.queryByTestId('wish-detail-reserve-button')).not.toBeInTheDocument();
        expect(screen.getByText('No puedes reservarlo')).toBeInTheDocument();
        // Y se dice también con un aviso: no se queda en un estado mudo.
        expect(await screen.findByText('Ese regalo ya lo regala otra persona.')).toBeInTheDocument();

        // La tarjeta de la lista ya no ofrece reservar: el estado no vuelve a «libre».
        await waitFor(() =>
            expect(within(tarjeta).queryByTestId('wish-reserve-button')).not.toBeInTheDocument(),
        );
    });
});

describe('el estado de reserva se lee sólo por el RPC (S16, seguridad)', () => {
    it('montar la lista no consulta `wishlist_reservations` y usa `get_wishlist_reservation_states`', async () => {
        await abrirLista();

        await waitFor(() => expect(rpc).toHaveBeenCalledWith('get_wishlist_reservation_states', { owner_uuid: 'u-2' }));
        expect(tablasLeidas).not.toContain('wishlist_reservations');
    });
});

describe('el atrás de la hoja no cierra el detalle a la vez (S16, forma)', () => {
    it('un gesto de atrás cierra sólo la confirmación; el detalle sigue abierto', async () => {
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');

        await act(async () => {
            window.history.replaceState(null, '');
            window.dispatchEvent(new PopStateEvent('popstate'));
        });

        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        expect(screen.getByTestId('wish-detail-modal')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();
    });
});

// Casos límite del verificador independiente de T5b (S16).
describe('reservar: casos límite (S16)', () => {
    it('42501 dice «ya no está disponible» y NO «otra persona»', async () => {
        insertar.mockResolvedValue({
            error: { code: '42501', message: 'new row violates row-level security policy for table "wishlist_reservations"', details: null, hint: null },
        });
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        await act(async () => {
            fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        });
        expect(insertar).toHaveBeenCalledTimes(1);
        expect(await screen.findByText('Este regalo ya no está disponible.')).toBeInTheDocument();
        expect(screen.queryByText('Ese regalo ya lo regala otra persona.')).not.toBeInTheDocument();
        expect(within(tarjeta).getByTestId('wish-reserve-button')).toBeInTheDocument();
    });

    it('dos toques en «Sí, lo regalo yo» insertan una sola vez', async () => {
        let resolver: (v: any) => void = () => {};
        insertar.mockImplementation(() => new Promise((res) => { resolver = res; }));
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));
        const confirmar = await screen.findByTestId('reserve-sheet-confirm');
        fireEvent.click(confirmar);
        fireEvent.click(confirmar);
        await act(async () => {
            resolver({ error: null });
        });
        expect(insertar).toHaveBeenCalledTimes(1);
    });

    it('Escape cierra la hoja y deja el detalle abierto', async () => {
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByText(DESEO.title));
        await screen.findByTestId('wish-detail-modal');
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        });
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        expect(screen.getByTestId('wish-detail-modal')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();
    });

    it('la hoja muestra el título y el precio del deseo', async () => {
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));
        const hoja = await screen.findByTestId('reserve-sheet-wish');
        expect(within(hoja).getByText(DESEO.title)).toBeInTheDocument();
        expect(hoja.textContent).toMatch(/25,00\s*€/);
    });
});

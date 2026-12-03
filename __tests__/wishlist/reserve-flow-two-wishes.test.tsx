import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserWishlistPage from '@/app/wishlist/[id]/index';
import { supabase } from '@/lib/supabase';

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

const A = { id: 'i-a', title: 'Cafetera', links: [], image_url: null, price_numeric: 25, currency: 'EUR', notes: null, priority: 'high', excluded_group_ids: [] };
const B = { id: 'i-b', title: 'Tostadora', links: [], image_url: null, price_numeric: 40, currency: 'EUR', notes: null, priority: 'high', excluded_group_ids: [] };

const insertar = vi.fn();
const borrar = vi.fn();
const tablasLeidas: string[] = [];
const reservasSelect = vi.fn();
const rpc = vi.fn();

function cadenas(filas: any[]) {
    vi.mocked(supabase.from).mockImplementation((tabla: string) => {
        if (tabla === 'wishlist_reservations') {
            const cadena: any = {
                insert: insertar,
                delete: () => cadena,
                select: (...args: any[]) => { reservasSelect(...args); tablasLeidas.push(tabla); return cadena; },
                eq: () => cadena,
                maybeSingle: borrar,
            };
            return cadena;
        }
        if (tabla !== 'profiles') tablasLeidas.push(tabla);
        const cadena: any = {
            select: vi.fn().mockImplementation(() => cadena),
            insert: vi.fn().mockImplementation(() => cadena),
            delete: vi.fn().mockImplementation(() => cadena),
            update: vi.fn().mockImplementation(() => cadena),
            eq: vi.fn().mockImplementation(() => cadena),
            order: vi.fn().mockImplementation(() => cadena),
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
            maybeSingle: vi.fn().mockResolvedValue({ data: tabla === 'profiles' ? { display_name: 'Ana' } : null, error: null }),
            then: (resolve: any) => Promise.resolve({ data: tabla === 'wishlist_items' ? filas : [], error: null }).then(resolve),
        };
        return cadena;
    });
    rpc.mockResolvedValue({ data: [], error: null });
    (supabase as any).rpc = rpc;
}

beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { id: 'u-2', name: 'Ana' };
    tablasLeidas.length = 0;
    insertar.mockResolvedValue({ error: null });
    borrar.mockResolvedValue({ data: { item_id: A.id }, error: null });
    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'u-1' } }, error: null } as any);
    (supabase as any).channel = vi.fn(() => { const ch: any = { on: () => ch, subscribe: () => ch, unsubscribe: () => ch }; return ch; });
    (supabase as any).removeChannel = vi.fn();
    cadenas([A, B]);
});

async function abrirLista() {
    render(<UserWishlistPage />);
    return screen.findByTestId(`wishlist-card-${A.id}`, {}, { timeout: 4000 });
}

const botonReservarA = () => screen.getByTestId(`wishlist-card-${A.id}`).querySelector('[data-testid="wish-reserve-button"]') as HTMLElement;
const botonReservarB = () => screen.getByTestId(`wishlist-card-${B.id}`).querySelector('[data-testid="wish-reserve-button"]') as HTMLElement;

describe('P1 · R3-002: una respuesta tardia de A no debe tocar la hoja de B', () => {
    it('el exito tardio de A deja abierta la hoja de B que el usuario acaba de abrir', async () => {
        let resolver: (v: any) => void = () => {};
        insertar.mockImplementation(() => new Promise((res) => { resolver = res; }));

        await abrirLista();
        fireEvent.click(botonReservarA());
        await screen.findByTestId('reserve-sheet');
        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());

        fireEvent.click(botonReservarB());
        await screen.findByTestId('reserve-sheet');
        expect(screen.getByTestId('reserve-sheet-wish').textContent).toContain(B.title);

        await act(async () => { resolver({ error: null }); });

        expect(insertar).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('reserve-sheet'), 'la hoja de B se cerro sola con la respuesta de A').toBeInTheDocument();
    });

    it('con la insercion de A colgada, el usuario sigue pudiendo confirmar la reserva de B', async () => {
        insertar.mockImplementationOnce(() => new Promise(() => {}));
        await abrirLista();
        fireEvent.click(botonReservarA());
        await screen.findByTestId('reserve-sheet');
        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());

        fireEvent.click(botonReservarB());
        const confirmar = await screen.findByTestId('reserve-sheet-confirm');
        fireEvent.click(confirmar);

        expect(insertar, 'la insercion de B no se llego a pedir: sigue bloqueada por A').toHaveBeenCalledTimes(2);
    });
});

describe('P5 · R3-002: el resultado tardio cae en el deseo correcto', () => {
    it('A pasa a reservado por mi y B sigue libre aunque su hoja se cierre', async () => {
        let resolver: (v: any) => void = () => {};
        insertar.mockImplementation(() => new Promise((res) => { resolver = res; }));
        await abrirLista();
        fireEvent.click(botonReservarA());
        await screen.findByTestId('reserve-sheet');
        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        fireEvent.click(botonReservarB());
        await screen.findByTestId('reserve-sheet');

        await act(async () => { resolver({ error: null }); });

        await waitFor(() => expect(botonReservarA()).toBeNull());
        expect(screen.getByTestId(`wishlist-card-${A.id}`).querySelector('[data-testid="wish-cancel-reserve-button"]')).not.toBeNull();
        expect(botonReservarB(), 'el estado de B no debe cambiar').not.toBeNull();
        expect(borrar, 'cerrar la hoja no cancela la reserva').not.toHaveBeenCalled();
        expect(insertar, 'cerrar la hoja no repite la reserva').toHaveBeenCalledTimes(1);
    });
});

describe('P2 · R3-003: el 23505 se contrasta por el RPC del deseo correcto', () => {
    it('si el RPC dice mia pero de OTRO deseo, A queda reservado por otra persona', async () => {
        insertar.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
        await abrirLista();
        fireEvent.click(screen.getByText(A.title));
        await screen.findByTestId('wish-detail-modal');
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        rpc.mockResolvedValue({ data: [{ item_id: B.id, reserved_by_me: true }], error: null });
        await act(async () => { fireEvent.click(screen.getByTestId('reserve-sheet-confirm')); });
        await waitFor(() => expect(screen.getByTestId('wish-detail-reserved-by-other')).toBeInTheDocument());
        expect(reservasSelect).not.toHaveBeenCalled();
    });

    it('una reserva mia re-leida pone Lo regalas tu + Dejar de reservarlo + Ya lo tenias reservado', async () => {
        insertar.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
        await abrirLista();
        fireEvent.click(screen.getByText(A.title));
        await screen.findByTestId('wish-detail-modal');
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        rpc.mockResolvedValue({ data: [{ item_id: A.id, reserved_by_me: true }], error: null });
        await act(async () => { fireEvent.click(screen.getByTestId('reserve-sheet-confirm')); });
        await waitFor(() => expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú'));
        expect(screen.getByTestId('wish-detail-cancel-reserve-button')).toHaveTextContent('Dejar de reservarlo');
        expect(await screen.findByText('Ya lo tenías reservado.')).toBeInTheDocument();
        expect(screen.queryByText('Ese regalo ya lo regala otra persona.')).not.toBeInTheDocument();
        expect(insertar).toHaveBeenCalledTimes(1);
        expect(reservasSelect).not.toHaveBeenCalled();
    });

    it('si la relectura falla, A queda reservado por otra persona con su aviso', async () => {
        insertar.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
        await abrirLista();
        fireEvent.click(screen.getByText(A.title));
        await screen.findByTestId('wish-detail-modal');
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        rpc.mockRejectedValue(new Error('rpc caido'));
        await act(async () => { fireEvent.click(screen.getByTestId('reserve-sheet-confirm')); });
        await waitFor(() => expect(screen.getByTestId('wish-detail-reserved-by-other')).toBeInTheDocument());
        expect(await screen.findByText('Ese regalo ya lo regala otra persona.')).toBeInTheDocument();
        expect(screen.queryByText('Ya lo tenías reservado.')).not.toBeInTheDocument();
    });
});

describe('R4-001: la hoja reabierta durante la relectura del 23505', () => {
    it('se cierra al llegar la relectura y no deja confirmar otra vez un deseo ya resuelto', async () => {
        insertar.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
        await abrirLista();
        let resolverRpc: (v: any) => void = () => {};
        rpc.mockImplementationOnce(() => new Promise((res) => { resolverRpc = res; }));

        fireEvent.click(botonReservarA());
        await screen.findByTestId('reserve-sheet');
        await act(async () => { fireEvent.click(screen.getByTestId('reserve-sheet-confirm')); });
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());

        // Mientras la relectura sigue en vuelo, el usuario vuelve a abrir la hoja del mismo deseo.
        fireEvent.click(botonReservarA());
        await screen.findByTestId('reserve-sheet');

        await act(async () => { resolverRpc({ data: [{ item_id: A.id, reserved_by_me: true }], error: null }); });

        await waitFor(() => expect(screen.queryByTestId('reserve-sheet'), 'la hoja reabierta sigue abierta sobre un deseo ya resuelto').not.toBeInTheDocument());
        expect(screen.getByTestId(`wishlist-card-${A.id}`).querySelector('[data-testid="wish-cancel-reserve-button"]')).not.toBeNull();
        expect(insertar).toHaveBeenCalledTimes(1);
    });
});

describe('P4 · R3-001: ancho de los botones por forma (helper, sin jsdom)', () => {
    it('movil pide fila entera; escritorio no', async () => {
        const { reserveSheetActionClassName } = await import('@/components/wishlist/ReserveConfirmSheet');
        expect(reserveSheetActionClassName(false)).toContain('w-full');
        expect(reserveSheetActionClassName(true)).not.toContain('w-full');
        expect(reserveSheetActionClassName(true)).not.toContain('flex-1');
        expect(reserveSheetActionClassName(true)).not.toContain('self-stretch');
    });
});

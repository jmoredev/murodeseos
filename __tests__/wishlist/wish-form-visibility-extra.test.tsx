import React, { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Platform } from 'react-native';
import { WishListTab } from '@/components/WishListTab';
import { supabase } from '@/lib/supabase';
import { notifyWishAdded } from '@/lib/notification-utils';
import { savePendingDraft } from '@/lib/share-draft';

/**
 * «¿Quién puede verlo?» escribe `excluded_group_ids`, el permiso que la RLS aplica para decidir qué
 * grupos ven cada deseo (T4b, riesgo 2). Estas pruebas fijan las dos direcciones del mapeo, que una
 * exclusión de un grupo del que ya no eres parte no se pierde, que el formulario se rederiva al
 * reabrir, que no depende de la plataforma y que el deseo recién creado ya dice quién lo ve.
 * Vienen de las sondas del verificador independiente de T4b.
 */

vi.mock('@/lib/notification-utils', () => ({ notifyWishAdded: vi.fn() }));
vi.mock('expo-router', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
    useLocalSearchParams: () => ({}),
    useGlobalSearchParams: () => ({}),
    Link: ({ children }: any) => children,
    useFocusEffect: (cb: any) => useEffect(cb, [cb]),
    useSegments: () => [],
    usePathname: () => '/',
}));

const GRUPOS = [
    { id: 'g1', name: 'Familia Martin' },
    { id: 'g2', name: 'Amigos de la Uni' },
];

function fila(extra: Record<string, unknown> = {}) {
    return {
        id: 'w1', title: 'Auriculares', links: ['https://www.amazon.es/dp/B09'],
        image_url: 'https://cdn.example/foto.jpg', price_numeric: 50, currency: 'EUR',
        notes: null, priority: 'medium', excluded_group_ids: [], ...extra,
    };
}

let inserts: any[] = [];
let updates: any[] = [];

function montarSupabase(rows: Record<string, unknown>[]) {
    inserts = [];
    updates = [];
    (supabase.from as any).mockImplementation((table: string) => {
        const chain: any = {
            select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
            delete: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            // La fila que devuelve el alta no trae `excluded_group_ids`: la lista no puede
            // depender de que la base de datos lo devuelva para decir quién ve el deseo.
            single: vi.fn().mockResolvedValue({ data: { id: 'nuevo', title: 'Regalo', priority: 'medium' }, error: null }),
            insert: vi.fn((p: any) => { inserts.push(p); return chain; }),
            update: vi.fn((p: any) => { updates.push(p); return chain; }),
            then(resolve: any) {
                const data = table === 'wishlist_items' ? rows
                    : GRUPOS.map((g) => ({ group_id: g.id, groups: { id: g.id, name: g.name, icon: 'x' } }));
                return Promise.resolve({ data, error: null }).then(resolve);
            },
        };
        return chain;
    });
}

const TITULO = '¿Qué te gustaría?';

async function abrirNuevo() {
    savePendingDraft({});
    await act(async () => { render(<WishListTab userId="u-1" />); });
    await waitFor(() => expect(screen.getByPlaceholderText(TITULO)).toBeVisible());
}

async function abrirEdicion(titulo = 'Auriculares') {
    await act(async () => { render(<WishListTab userId="u-1" />); });
    fireEvent.click(await screen.findByLabelText(`Editar: ${titulo}`));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeVisible());
}

async function soloAlgunos() {
    await act(async () => { fireEvent.click(screen.getByRole('radio', { name: 'Solo algunos grupos' })); });
}

const grupo = (nombre: RegExp) => screen.getByRole('checkbox', { name: nombre });

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    montarSupabase([fila()]);
});

describe('exclusión de grupos (S12): las dos direcciones', () => {
    it('excluir el segundo grupo guarda [g2], sigue viéndolo g1 y la tarjeta nueva lo dice', async () => {
        montarSupabase([]);
        await abrirNuevo();
        fireEvent.change(screen.getByPlaceholderText(TITULO), { target: { value: 'Regalo' } });
        await soloAlgunos();
        await act(async () => { fireEvent.click(grupo(/Amigos de la Uni/)); });
        expect(grupo(/Familia Martin/)).toHaveAttribute('aria-checked', 'true');
        expect(grupo(/Amigos de la Uni/)).toHaveAttribute('aria-checked', 'false');
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' })); });
        expect(inserts[0].excluded_group_ids).toEqual(['g2']);
        expect(vi.mocked(notifyWishAdded)).toHaveBeenCalledWith('u-1', 'nuevo', ['g2']);
        expect(screen.getByTestId('wish-visibility-nuevo')).toHaveTextContent('Solo lo ve Familia Martin');
    });

    it('«Solo algunos grupos» sin excluir a nadie guarda []', async () => {
        montarSupabase([]);
        await abrirNuevo();
        fireEvent.change(screen.getByPlaceholderText(TITULO), { target: { value: 'Regalo' } });
        await soloAlgunos();
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' })); });
        expect(inserts[0].excluded_group_ids).toEqual([]);
        expect(vi.mocked(notifyWishAdded)).toHaveBeenCalledWith('u-1', 'nuevo', []);
        expect(screen.queryByTestId('wish-visibility-nuevo')).not.toBeInTheDocument();
    });

    it('una exclusión de un grupo del que ya no es miembro no se pierde al guardar', async () => {
        montarSupabase([fila({ excluded_group_ids: ['huerfano'] })]);
        await abrirEdicion();
        expect(screen.getByRole('radio', { name: 'Solo algunos grupos' })).toHaveAttribute('aria-checked', 'true');
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' })); });
        expect(updates[0].excluded_group_ids).toEqual(['huerfano']);
    });

    it('la vista se rederiva al reabrir: otro deseo vuelve a «Todos mis grupos»', async () => {
        montarSupabase([
            fila({ id: 'w1', title: 'Auriculares', excluded_group_ids: ['g1'] }),
            fila({ id: 'w2', title: 'Libro', links: [], image_url: null, price_numeric: null, currency: null }),
        ]);
        await abrirEdicion('Auriculares');
        expect(screen.getByRole('radio', { name: 'Solo algunos grupos' })).toHaveAttribute('aria-checked', 'true');
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Cancelar' })); });
        await act(async () => { fireEvent.click(await screen.findByLabelText('Editar: Libro')); });
        await waitFor(() =>
            expect(screen.getByRole('radio', { name: 'Todos mis grupos' })).toHaveAttribute('aria-checked', 'true'),
        );
    });
});

describe('lo que el formulario no pide (S12, S13)', () => {
    it('al editar no se pierde la foto y los enlaces se recortan a cinco', async () => {
        montarSupabase([fila({ links: [
            'https://a.example/1', 'https://b.example/2', 'https://c.example/3',
            'https://d.example/4', 'https://e.example/5', 'https://a.example/1', 'https://f.example/6',
        ] })]);
        await abrirEdicion();
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' })); });
        expect(updates[0].image_url).toBe('https://cdn.example/foto.jpg');
        expect(updates[0].links).toEqual([
            'https://a.example/1', 'https://b.example/2', 'https://c.example/3',
            'https://d.example/4', 'https://e.example/5',
        ]);
    });

    it('con Platform.OS android los radios siguen ahí y guardan la misma exclusión', async () => {
        const original = Object.getOwnPropertyDescriptor(Platform, 'OS');
        Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
        try {
            expect(Platform.OS).toBe('android');
            montarSupabase([]);
            await abrirNuevo();
            fireEvent.change(screen.getByPlaceholderText(TITULO), { target: { value: 'Regalo' } });
            expect(screen.getByRole('radio', { name: 'Todos mis grupos' })).toBeInTheDocument();
            await soloAlgunos();
            await act(async () => { fireEvent.click(grupo(/Familia Martin/)); });
            await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' })); });
            expect(inserts[0].excluded_group_ids).toEqual(['g1']);
        } finally {
            if (original) Object.defineProperty(Platform, 'OS', original);
        }
    });
});

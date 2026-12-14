import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PERSONAS_VIEW, LAST_VIEW_STORAGE_KEY, readLastView, writeLastView } from '@/lib/people/last-view';
import { buildPeople, celebrationLine, groupMetaLine, nearestCelebration, peopleCountLine, searchPeople } from '@/lib/people/personas';
import { supabase } from '@/lib/supabase';
import { getUserAliases } from '@/lib/aliases';
import { loadPersonas } from '@/lib/people/load';

const memoria = (inicial: Record<string, string> = {}) => { const store = { ...inicial }; return { getItem: (k: string) => (k in store ? store[k] : null), setItem: (k: string, v: string) => { store[k] = v; }, dump: () => ({ ...store }) }; };

describe('S17 · la última vista se recuerda en el dispositivo', () => {
    it('sin nada guardado abre «Personas» y un valor basura también', () => {
        expect(DEFAULT_PERSONAS_VIEW).toBe('people');
        expect(readLastView(null)).toBe('people');
        expect(readLastView(memoria({ [LAST_VIEW_STORAGE_KEY]: 'contacts' }))).toBe('people');
    });
    it('guarda «groups» y lo devuelve; un almacenamiento que lanza no rompe', () => {
        const store = memoria(); writeLastView(store, 'groups');
        expect(store.dump()[LAST_VIEW_STORAGE_KEY]).toBe('groups'); expect(readLastView(store)).toBe('groups');
        const roto = { getItem: () => { throw new Error('privado'); }, setItem: () => { throw new Error('privado'); } };
        expect(readLastView(roto)).toBe('people'); expect(() => writeLastView(roto, 'groups')).not.toThrow();
    });
});

describe('S17 · «Personas»: cada una una vez, sin ti, palabras del artboard', () => {
    const memberships = [{ group_id: 'g1', user_id: 'yo' }, { group_id: 'g1', user_id: 'ana' }, { group_id: 'g2', user_id: 'yo' }, { group_id: 'g2', user_id: 'ana' }, { group_id: 'g2', user_id: 'juan' }];
    const profiles = [{ id: 'yo', display_name: 'Yo Mismo' }, { id: 'ana', display_name: 'Ana López' }, { id: 'juan', display_name: 'Juan Pérez' }];

    it('no te lista, junta las pertenencias y ordena de la A a la Z', () => {
        const filas = buildPeople({ userId: 'yo', memberships, profiles, aliases: {}, wishCounts: { ana: 2, juan: 5 } });
        expect(filas.map((f) => f.id)).toEqual(['ana', 'juan']);
        expect(filas[0].groupIds).toEqual(['g1', 'g2']);
        expect(filas.map((f) => f.wishCount)).toEqual([2, 5]);
        expect(searchPeople(filas, 'PEREZ').map((f) => f.id)).toEqual(['juan']);
    });
    it('dice las palabras del artboard 07 (P1, P2, P8)', () => {
        expect(peopleCountLine(11, 3)).toBe('11 personas en 3 grupos');
        expect(peopleCountLine(0, 0)).toBe('Nadie todavía · 0 grupos');
        expect(groupMetaLine(6, true)).toBe('6 personas · administras tú');
        const hoy = new Date(2026, 10, 26);
        expect(celebrationLine(nearestCelebration({ name_day: '2000-12-03' }, hoy))).toBe('La próxima: su santo, el 3 de diciembre · faltan 7 días');
        expect(celebrationLine(null)).toBe('Sin fechas todavía');
    });
});

describe('S7/S17 · la carga no lee de más', () => {
    beforeEach(() => { vi.clearAllMocks(); (getUserAliases as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({}); });
    it('cuenta sólo `user_id` de los deseos de las demás y no toca las reservas', async () => {
        const llamadas: { table: string; select?: string; inVals?: unknown[] }[] = [];
        const filas: Record<string, unknown[]> = {
            group_members: [{ group_id: 'g1', user_id: 'yo', role: 'admin' }, { group_id: 'g1', user_id: 'ana', role: 'member' }],
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸' }],
            profiles: [{ id: 'ana', display_name: 'Ana', avatar_url: null, birth_date: null, name_day: null }],
            wishlist_items: [{ user_id: 'ana' }, { user_id: 'ana' }, { user_id: 'yo' }],
        };
        (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
            const llamada: { table: string; select?: string; inVals?: unknown[] } = { table }; llamadas.push(llamada);
            const cadena: Record<string, unknown> = {};
            cadena.select = (columnas: string) => { llamada.select = columnas; return cadena; };
            cadena.eq = (col: string, val: unknown) => Promise.resolve({ data: (filas[table] ?? []).filter((f) => (f as never)[col] === val), error: null });
            cadena.in = (col: string, vals: unknown[]) => { llamada.inVals = vals; return Promise.resolve({ data: (filas[table] ?? []).filter((f) => vals.includes((f as never)[col])), error: null }); };
            cadena.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: filas[table] ?? [], error: null }).then(res);
            return cadena;
        });
        const datos = await loadPersonas('yo');
        expect(llamadas.map((l) => l.table)).not.toContain('wishlist_reservations');
        const items = llamadas.filter((l) => l.table === 'wishlist_items');
        expect(items).toHaveLength(1); expect(items[0].select).toBe('user_id, received_at'); expect(items[0].inVals).toEqual(['ana']);
        expect(llamadas[0].select).toBe('group_id, role'); expect(llamadas[0].select).not.toContain('group_alias');
        expect(datos.people.map((p) => p.id)).toEqual(['ana']); expect(datos.people[0].wishCount).toBe(2);
    });
});

describe('S17 · la etiqueta de grupo nunca va dentro del control de la persona', () => {
    it('la fila de la persona no contiene la etiqueta ni ningún otro enlace', async () => {
        const { PersonRow } = await import('@/components/people/PersonRow');
        const { TourTargetProvider } = await import('@/components/tour/TourTargetProvider');
        render(<TourTargetProvider><PersonRow person={{ id: 'ana', name: 'Ana', wishCount: 3, groupIds: ['g1'] }} groups={[{ id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 6, isAdmin: false, adminCount: 1, memberIds: [] }]} celebration={null} /></TourTargetProvider>);
        const persona = screen.getByTestId('person-ana');
        expect(persona.contains(screen.getByTestId('person-group-ana-g1'))).toBe(false);
        expect(screen.getByTestId('person-group-ana-g1').getAttribute('aria-label')).toBe('Abrir el grupo Familia Martín');
    });
});

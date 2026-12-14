import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import { getUserAliases } from '@/lib/aliases';
import { loadGroupPeople, loadPersonas } from '@/lib/people/load';

/**
 * La carga de la pestaña «Personas» (T6a · S17).
 *
 * Lo que se ancla aquí es lo que el tramo decide sobre los datos:
 *
 * - **el alias de grupo no se lee**: la consulta de pertenencias pide `group_id` y `role` y nada
 *   más, y el nombre del grupo es su nombre público (`groups.name`);
 * - **la cuenta de deseos es la que puedes ver**: se cuentan filas de `wishlist_items`, sin RPC ni
 *   consulta nueva, y sólo de las demás;
 * - **el alias de persona sí se aplica**: `user_aliases` sigue mandando en el nombre que ves.
 */

interface TableRows {
    [table: string]: unknown;
}

/** Un doble de PostgREST que devuelve las filas de cada tabla y apunta cómo se preguntó. */
function mockSupabase(rows: TableRows) {
    const calls: { table: string; select?: string; eq?: [string, unknown]; in?: [string, unknown[]] }[] = [];

    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
        const call: { table: string; select?: string; eq?: [string, unknown]; in?: [string, unknown[]] } = { table };
        calls.push(call);

        const chain: Record<string, unknown> = {};

        chain.select = vi.fn((columns: string) => {
            call.select = columns;
            return chain;
        });
        // Como PostgREST: `eq` e `in` filtran de verdad, así que la consulta de tus pertenencias no
        // puede devolver las de los demás y el doble no puede ocultar un error de acotado.
        const filas = (): Record<string, unknown>[] => (rows[table] ?? []) as Record<string, unknown>[];

        chain.eq = vi.fn((column: string, value: unknown) => {
            call.eq = [column, value];
            return Promise.resolve({ data: filas().filter((fila) => fila[column] === value), error: null });
        });
        chain.in = vi.fn((column: string, values: unknown[]) => {
            call.in = [column, values];
            return Promise.resolve({
                data: filas().filter((fila) => (values as unknown[]).includes(fila[column])),
                error: null,
            });
        });
        chain.then = (resolve: (value: unknown) => unknown) =>
            Promise.resolve({ data: rows[table] ?? [], error: null }).then(resolve);

        return chain;
    });

    return calls;
}

describe('loadGroupPeople: las personas de un grupo al que acabas de unirte', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getUserAliases).mockResolvedValue({});
    });

    it('si no se pueden leer los miembros, falla en vez de decir que estás solo', async () => {
        (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation(() => {
            const chain: Record<string, unknown> = {};
            chain.select = vi.fn(() => chain);
            chain.eq = vi.fn(() => Promise.resolve({ data: null, error: { message: 'permission denied' } }));
            return chain;
        });
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});

        await expect(loadGroupPeople('g1', 'yo')).rejects.toThrow();
        consola.mockRestore();
    });

    it('con los miembros leídos devuelve las demás personas, sin ti', async () => {
        mockSupabase({
            group_members: [
                { group_id: 'g1', user_id: 'yo' },
                { group_id: 'g1', user_id: 'ana' },
            ],
            profiles: [{ id: 'ana', display_name: 'Ana' }],
            wishlist_items: [],
        });

        const { people } = await loadGroupPeople('g1', 'yo');

        expect(people.map((persona) => persona.id)).toEqual(['ana']);
    });
});

describe('loadPersonas', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (getUserAliases as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({});
    });

    it('no lee el alias de grupo: sólo el grupo y tu papel', async () => {
        const calls = mockSupabase({
            group_members: [
                { group_id: 'g1', role: 'admin', user_id: 'yo' },
                { group_id: 'g1', role: 'member', user_id: 'javier' },
            ],
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸' }],
            profiles: [{ id: 'javier', display_name: 'Javier', avatar_url: '🎸', birth_date: null, name_day: null }],
            wishlist_items: [],
        });

        await loadPersonas('yo');

        const pertenencias = calls.filter((call) => call.table === 'group_members' && call.eq?.[0] === 'user_id');

        expect(pertenencias).toHaveLength(1);
        expect(pertenencias[0].select).toBe('group_id, role');
        expect(pertenencias[0].select).not.toContain('group_alias');
    });

    it('el grupo se llama por su nombre público, con su icono, su cuenta y tu papel', async () => {
        mockSupabase({
            group_members: [
                { group_id: 'g1', role: 'admin', user_id: 'yo' },
                { group_id: 'g1', role: 'member', user_id: 'javier' },
                { group_id: 'g1', role: 'member', user_id: 'marta' },
            ],
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸' }],
            profiles: [],
            wishlist_items: [],
        });

        const datos = await loadPersonas('yo');

        expect(datos.groups).toEqual([
            {
                id: 'g1',
                name: 'Familia Martín',
                icon: '🎸',
                memberCount: 3,
                isAdmin: true,
                adminCount: 1,
                memberIds: ['yo', 'javier', 'marta'],
            },
        ]);
    });

    it('cuenta cuántas personas administran cada grupo (T7d: el último admin no puede salir)', async () => {
        mockSupabase({
            group_members: [
                { group_id: 'g1', role: 'admin', user_id: 'yo' },
                { group_id: 'g1', role: 'admin', user_id: 'javier' },
                { group_id: 'g1', role: 'member', user_id: 'marta' },
                { group_id: 'g2', role: 'member', user_id: 'yo' },
                { group_id: 'g2', role: 'admin', user_id: 'javier' },
            ],
            groups: [
                { id: 'g1', name: 'Familia Martín', icon: '🎸' },
                { id: 'g2', name: 'Amigos de la Uni', icon: '📚' },
            ],
            profiles: [
                { id: 'javier', display_name: 'Javier', avatar_url: null, birth_date: null, name_day: null },
                { id: 'marta', display_name: 'Marta', avatar_url: null, birth_date: null, name_day: null },
            ],
            wishlist_items: [],
        });

        const datos = await loadPersonas('yo');

        expect(datos.groups.map((grupo) => [grupo.id, grupo.isAdmin, grupo.adminCount])).toEqual([
            ['g1', true, 2],
            ['g2', false, 1],
        ]);
    });

    it('cuenta los deseos que puedes ver, y sólo de las demás personas', async () => {
        const calls = mockSupabase({
            group_members: [
                { group_id: 'g1', role: 'member', user_id: 'yo' },
                { group_id: 'g1', role: 'member', user_id: 'javier' },
                { group_id: 'g1', role: 'member', user_id: 'marta' },
            ],
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸' }],
            profiles: [
                { id: 'javier', display_name: 'Javier', avatar_url: null, birth_date: null, name_day: null },
                { id: 'marta', display_name: 'Marta', avatar_url: null, birth_date: null, name_day: null },
            ],
            wishlist_items: [
                { user_id: 'javier' },
                { user_id: 'javier' },
                { user_id: 'marta' },
            ],
        });

        const datos = await loadPersonas('yo');

        expect(datos.people.find((persona) => persona.id === 'javier')?.wishCount).toBe(2);
        expect(datos.people.find((persona) => persona.id === 'marta')?.wishCount).toBe(1);

        // La consulta de deseos acota a los demás: pedir tu propia lista es contar lo que no se pinta.
        const deseos = calls.find((call) => call.table === 'wishlist_items');

        expect(deseos?.select).toBe('user_id, received_at');
        expect(deseos?.in).toEqual(['user_id', ['javier', 'marta']]);
    });

    it('aplica tus alias de persona al nombre que ves', async () => {
        (getUserAliases as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ javier: 'Mi hermano' });

        mockSupabase({
            group_members: [
                { group_id: 'g1', role: 'member', user_id: 'yo' },
                { group_id: 'g1', role: 'member', user_id: 'javier' },
            ],
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸' }],
            profiles: [{ id: 'javier', display_name: 'Javier', avatar_url: null, birth_date: null, name_day: null }],
            wishlist_items: [],
        });

        const datos = await loadPersonas('yo');

        expect(datos.people[0].name).toBe('Mi hermano');
        expect(datos.people[0].realName).toBe('Javier');
    });

    it('si fallan los alias, la lista sigue cargando con los nombres reales (R3-002)', async () => {
        // Los alias son un adorno: `user_aliases` es privado y secundario, así que su fallo no
        // puede tumbar la pestaña entera (el módulo promete que lo secundario degrada).
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        (getUserAliases as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(
            new Error('aliases caídos'),
        );

        mockSupabase({
            group_members: [
                { group_id: 'g1', role: 'member', user_id: 'yo' },
                { group_id: 'g1', role: 'member', user_id: 'javier' },
            ],
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸' }],
            profiles: [{ id: 'javier', display_name: 'Javier', avatar_url: null, birth_date: null, name_day: null }],
            wishlist_items: [{ user_id: 'javier' }],
        });

        const datos = await loadPersonas('yo');

        expect(datos.groups.map((grupo) => grupo.id)).toEqual(['g1']);
        expect(datos.people.map((persona) => persona.id)).toEqual(['javier']);
        // Sin alias, el nombre que se ve es el público y no hay nada que tapar detrás.
        expect(datos.people[0].name).toBe('Javier');
        expect(datos.people[0].realName).toBeUndefined();
        expect(datos.people[0].wishCount).toBe(1);
        expect(consoleError).toHaveBeenCalledWith('Error fetching aliases:', expect.any(Error));

        consoleError.mockRestore();
    });

    it('sin grupos no pregunta nada más', async () => {
        const calls = mockSupabase({ group_members: [] });

        const datos = await loadPersonas('yo');

        expect(datos).toEqual({ groups: [], people: [], profiles: {} });
        expect(calls.map((call) => call.table)).toEqual(['group_members']);
    });

    it('si falla lo imprescindible, lanza: la pantalla lo dice en vez de fingir vacío', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

        (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockResolvedValue({ data: null, error: { message: 'Database error' } }),
        });

        await expect(loadPersonas('yo')).rejects.toEqual({ message: 'Database error' });

        consoleError.mockRestore();
    });
});

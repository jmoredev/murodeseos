import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import { getUserAliases } from '@/lib/aliases';
import { GroupPageNotFoundError, loadGroupPage } from '@/lib/groups/load';

/**
 * La carga de la ficha de grupo (T7a · S4, S7, S18).
 *
 * Lo que se ancla aquí es lo que el tramo decide sobre los datos:
 *
 * - **las palabras salen del modelo**, no de la pantalla: la carga devuelve la ficha ya resuelta
 *   («6 participantes · Tú lo administras», «Su santo · 3 de diciembre», «Faltan 7 días»);
 * - **la cuenta de deseos es la que puedes ver** y también cuenta los tuyos (en escritorio tu fila
 *   lleva «5 deseos»): se piden los `user_id` (y `received_at`, para no contar lo recibido) de `wishlist_items` y se cuentan en el cliente, sin RPC
 *   ni consulta nueva;
 * - **lo secundario degrada y lo imprescindible no**: sin alias o sin perfiles la ficha se pinta;
 *   si falla el grupo o sus miembros, la carga **rechaza** en vez de devolver una ficha vacía que
 *   diría «1 participante» de un grupo de seis.
 */

const HOY = new Date(2026, 10, 26); // 26 de noviembre de 2026, el «hoy» del artboard.

interface TableRows {
    [table: string]: Record<string, unknown>[];
}

interface Failures {
    [table: string]: { message: string };
}

interface Call {
    table: string;
    select?: string;
    eq?: [string, unknown];
    in?: [string, unknown[]];
    order?: [string, boolean];
}

/** Un doble de PostgREST: devuelve las filas de cada tabla y apunta cómo se preguntó. */
function mockSupabase(rows: TableRows, failures: Failures = {}) {
    const calls: Call[] = [];

    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
        const call: Call = { table };
        calls.push(call);

        const filtros: ((fila: Record<string, unknown>) => boolean)[] = [];
        let orden: { column: string; ascending: boolean } | null = null;

        const resultantes = () => {
            let filas = (rows[table] ?? []).filter((fila) => filtros.every((filtro) => filtro(fila)));

            if (orden) {
                const { column, ascending } = orden;
                filas = [...filas].sort((a, b) =>
                    String(a[column] ?? '').localeCompare(String(b[column] ?? '')) * (ascending ? 1 : -1),
                );
            }

            return filas;
        };

        const respuesta = () =>
            failures[table] ? { data: null, error: failures[table] } : { data: resultantes(), error: null };

        const chain: Record<string, unknown> = {};

        chain.select = vi.fn((columns: string) => {
            call.select = columns;
            return chain;
        });
        chain.eq = vi.fn((column: string, value: unknown) => {
            call.eq = [column, value];
            filtros.push((fila) => fila[column] === value);
            return chain;
        });
        chain.in = vi.fn((column: string, values: unknown[]) => {
            call.in = [column, values];
            filtros.push((fila) => (values as unknown[]).includes(fila[column]));
            return chain;
        });
        chain.order = vi.fn((column: string, options?: { ascending?: boolean }) => {
            call.order = [column, options?.ascending !== false];
            orden = { column, ascending: options?.ascending !== false };
            return chain;
        });
        chain.maybeSingle = vi.fn(() => {
            if (failures[table]) return Promise.resolve({ data: null, error: failures[table] });

            return Promise.resolve({ data: resultantes()[0] ?? null, error: null });
        });
        chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(respuesta()).then(resolve);

        return chain;
    });

    return calls;
}

const GRUPO = { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' };

function filasBase() {
    return {
        groups: [GRUPO],
        group_members: [
            { group_id: 'K7P2QX', user_id: 'yo', role: 'admin', joined_at: '2026-01-01' },
            { group_id: 'K7P2QX', user_id: 'javier', role: 'member', joined_at: '2026-01-02' },
            { group_id: 'K7P2QX', user_id: 'andres', role: 'member', joined_at: '2026-01-03' },
        ],
        profiles: [
            { id: 'yo', display_name: 'Lucía', avatar_url: '🌻', birth_date: null, name_day: null },
            { id: 'javier', display_name: 'Javier', avatar_url: '🎸', birth_date: '1990-12-12', name_day: '2000-12-03' },
            { id: 'andres', display_name: 'Andrés', avatar_url: '⚽', birth_date: null, name_day: null },
        ],
        wishlist_items: [{ user_id: 'yo' }, { user_id: 'yo' }, { user_id: 'javier' }],
    };
}

describe('loadGroupPage: la ficha de un grupo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(getUserAliases).mockResolvedValue({});
    });

    it('pide el grupo, sus miembros en orden de llegada, sus perfiles, los deseos y tus alias', async () => {
        const calls = mockSupabase(filasBase());

        await loadGroupPage('K7P2QX', 'yo', { today: HOY });

        const grupo = calls.find((call) => call.table === 'groups');
        expect(grupo?.select).toBe('id, name, icon');
        expect(grupo?.eq).toEqual(['id', 'K7P2QX']);

        const miembros = calls.find((call) => call.table === 'group_members');
        expect(miembros?.select).toBe('user_id, role');
        expect(miembros?.eq).toEqual(['group_id', 'K7P2QX']);
        expect(miembros?.order).toEqual(['joined_at', true]);

        const perfiles = calls.find((call) => call.table === 'profiles');
        expect(perfiles?.select).toContain('birth_date');
        expect(perfiles?.select).toContain('name_day');
        expect(perfiles?.in?.[1]).toEqual(['yo', 'javier', 'andres']);

        const deseos = calls.find((call) => call.table === 'wishlist_items');
        expect(deseos?.select).toBe('user_id, received_at');
        // Los tuyos también: en escritorio tu fila lleva «2 deseos».
        expect(deseos?.in?.[1]).toEqual(['yo', 'javier', 'andres']);
    });

    it('devuelve la ficha con las palabras del artboard', async () => {
        mockSupabase(filasBase());

        const datos = await loadGroupPage('K7P2QX', 'yo', { today: HOY });

        expect(datos.id).toBe('K7P2QX');
        expect(datos.name).toBe('Familia Martín');
        expect(datos.icon).toBe('🎸');
        expect(datos.code).toBe('K7P2QX');
        expect(datos.metaLine).toBe('3 participantes · Tú lo administras');
        expect(datos.participants.map((persona) => persona.id)).toEqual(['yo', 'javier', 'andres']);
        expect(datos.participants[0].subline).toBe('Tú · Administras el grupo');
        expect(datos.participants[1].dateLine).toBe('Su santo · 3 de diciembre');
        expect(datos.participants[2].dateLine).toBe('Sin fechas todavía');
        // L56: «Las 3 más cercanas, sin límite». Ya no hay ventana de 15 días que recorte: Javier
        // entra con sus dos fechas —el santo a 7 días y el cumpleaños a 16— y «La próxima» se queda
        // en la primera. Es lo que el artboard dibuja en su columna de escritorio.
        expect(datos.celebrations.map((celebracion) => `${celebracion.title} · ${celebracion.daysLine}`)).toEqual([
            'Javier · Su santo · Faltan 7 días',
            'Javier · Su cumpleaños · Faltan 16 días',
        ]);
        expect(datos.celebrations[0]).toEqual({
            id: 'javier-santo',
            participantId: 'javier',
            name: 'Javier',
            label: 'Su santo',
            title: 'Javier · Su santo',
            dateLine: '3 de diciembre',
            days: 7,
            daysLine: 'Faltan 7 días',
            isNext: true,
        });
    });

    it('cuenta los deseos que puedes ver de cada uno, también los tuyos', async () => {
        mockSupabase(filasBase());

        const datos = await loadGroupPage('K7P2QX', 'yo', { today: HOY });
        const cuenta = Object.fromEntries(datos.participants.map((persona) => [persona.id, persona.wishCount]));

        expect(cuenta).toEqual({ yo: 2, javier: 1, andres: 0 });
        expect(datos.participants[2].wishCountLine).toBe('Sin deseos todavía');
    });

    it('tu fila no cuenta lo que ya tienes: los recibidos no son deseos (T9a2, S23)', async () => {
        // La RLS ya esconde a los demás lo recibido, pero a ti te deja leerlo todo: sin acotar,
        // tu fila diría «3 deseos» con dos pendientes.
        mockSupabase({
            ...filasBase(),
            wishlist_items: [
                { user_id: 'yo', received_at: null },
                { user_id: 'yo', received_at: null },
                { user_id: 'yo', received_at: '2026-11-20T10:00:00Z' },
                { user_id: 'javier', received_at: null },
            ],
        });

        const datos = await loadGroupPage('K7P2QX', 'yo', { today: HOY });
        const cuenta = Object.fromEntries(datos.participants.map((persona) => [persona.id, persona.wishCount]));

        expect(cuenta).toEqual({ yo: 2, javier: 1, andres: 0 });
    });

    it('aplica tus alias de persona al nombre que ves', async () => {
        vi.mocked(getUserAliases).mockResolvedValue({ javier: 'Mi hermano' });
        mockSupabase(filasBase());

        const datos = await loadGroupPage('K7P2QX', 'yo', { today: HOY });
        const javier = datos.participants.find((persona) => persona.id === 'javier');

        expect(javier?.name).toBe('Mi hermano');
        expect(javier?.realName).toBe('Javier');
        expect(datos.celebrations[0].title).toBe('Mi hermano · Su santo');
    });

    it('si fallan los alias, la ficha se pinta igual con los nombres reales', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(getUserAliases).mockRejectedValue(new Error('aliases caídos'));
        mockSupabase(filasBase());

        const datos = await loadGroupPage('K7P2QX', 'yo', { today: HOY });

        expect(datos.participants.map((persona) => persona.name)).toEqual(['Lucía', 'Javier', 'Andrés']);
        expect(consola).toHaveBeenCalledWith('Error fetching aliases:', expect.any(Error));

        consola.mockRestore();
    });

    it('si fallan los perfiles, cada fila dice «Usuario» y los deseos se cuentan igual', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const filas = filasBase();

        mockSupabase({ ...filas, profiles: [] });
        const datos = await loadGroupPage('K7P2QX', 'yo', { today: HOY });

        expect(datos.participants.map((persona) => persona.name)).toEqual(['Usuario', 'Usuario', 'Usuario']);
        expect(datos.participants.find((persona) => persona.id === 'javier')?.dateLine).toBe('Sin fechas todavía');
        expect(datos.participants.find((persona) => persona.id === 'javier')?.wishCount).toBe(1);

        consola.mockRestore();
    });

    it('si no existe el grupo, rechaza en vez de pintar una ficha vacía', async () => {
        mockSupabase({ ...filasBase(), groups: [] });

        await expect(loadGroupPage('NOEXISTE', 'yo', { today: HOY })).rejects.toBeInstanceOf(GroupPageNotFoundError);
        await expect(loadGroupPage('NOEXISTE', 'yo', { today: HOY })).rejects.toThrow(
            'No se encontró el grupo solicitado.',
        );
    });

    it('si falla la lectura del grupo, rechaza con el error', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockSupabase(filasBase(), { groups: { message: 'database is down' } });

        await expect(loadGroupPage('K7P2QX', 'yo', { today: HOY })).rejects.toEqual({ message: 'database is down' });

        consola.mockRestore();
    });

    it('si fallan los miembros, rechaza: sin ellos no se sabe quiénes sois', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockSupabase(filasBase(), { group_members: { message: 'permission denied' } });

        await expect(loadGroupPage('K7P2QX', 'yo', { today: HOY })).rejects.toEqual({
            message: 'permission denied',
        });

        consola.mockRestore();
    });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import { loadAvisosPorGrupo } from '@/lib/avisos-por-grupo/load';
import { DEFAULT_REMINDER_LEAD_DAYS } from '@/lib/reminder-utils';
import { defaultGroupNotificationPreferences } from '@/lib/group-notification-preferences';

/**
 * La carga del índice «Avisos por grupo» (09 · P6 · T8b · S4, S7, S18).
 *
 * Lo que se ancla aquí es **lo que el tramo decide sobre los datos**:
 *
 * - **Una lectura por tabla, no una por grupo**: con tres grupos, cuatro consultas en total
 *   (pertenencias, grupos, preferencias y antelaciones). Nada de N+1: la fila de cada grupo necesita
 *   sus preferencias y su antelación, y pedirlas dentro de un bucle multiplicaría la pantalla por el
 *   número de grupos que tengas.
 * - **La ausencia de fila significa «activado»** y la antelación ausente, 15: exactamente lo que
 *   resuelven `getGroupNotificationPreferences` y `getGroupReminderLeadDays` para un grupo solo, con
 *   las mismas reglas y sin cambiar su comportamiento.
 * - **Un valor guardado fuera de la lista corta se conserva**: 20 días se devuelve tal cual (S18).
 * - **Nada de grupos vacíos ni filas inventadas**: un grupo que la base ya no devuelve desaparece; el
 *   icono ausente cae al de siempre («🎁»); los grupos van de la A a la Z.
 * - **Sin grupos no se pregunta nada más**: ni grupos, ni preferencias, ni antelaciones.
 * - **Lo imprescindible no degrada**: si fallan las pertenencias, los grupos o las preferencias, la
 *   carga rechaza — una fila sin sus preferencias diría «Todo activado» y sería mentira.
 */

interface TableRows {
    [table: string]: Record<string, unknown>[];
}

interface Failures {
    [table: string]: { message: string };
}

interface Call {
    table: string;
    select?: string;
    eq: [string, unknown][];
    in: [string, unknown[]][];
}

/** Un doble de PostgREST: devuelve las filas de cada tabla y apunta cómo se preguntó. */
function mockSupabase(rows: TableRows, failures: Failures = {}) {
    const calls: Call[] = [];

    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
        const call: Call = { table, eq: [], in: [] };
        calls.push(call);

        const filtros: ((fila: Record<string, unknown>) => boolean)[] = [];

        const resultantes = () =>
            (rows[table] ?? []).filter((fila) => filtros.every((filtro) => filtro(fila)));

        const respuesta = () =>
            failures[table]
                ? { data: null, error: failures[table] }
                : { data: resultantes(), error: null };

        const chain: Record<string, unknown> = {};

        chain.select = vi.fn((columns: string) => {
            call.select = columns;
            return chain;
        });
        chain.eq = vi.fn((column: string, value: unknown) => {
            call.eq.push([column, value]);
            filtros.push((fila) => fila[column] === value);
            return chain;
        });
        chain.in = vi.fn((column: string, values: unknown[]) => {
            call.in.push([column, values]);
            filtros.push((fila) => (values as unknown[]).includes(fila[column]));
            return chain;
        });
        chain.maybeSingle = vi.fn(() => Promise.resolve({ data: resultantes()[0] ?? null, error: failures[table] ?? null }));
        chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(respuesta()).then(resolve);

        return chain;
    });

    return { calls };
}

const HOY = { usuario: 'yo' };

/** Dos grupos con preferencias y antelaciones distintas, y uno sin fila guardada (todo por defecto). */
const FILAS: TableRows = {
    group_members: [
        { group_id: 'g-familia', user_id: 'yo' },
        { group_id: 'g-amigos', user_id: 'yo' },
        { group_id: 'g-sin-filas', user_id: 'yo' },
        { group_id: 'g-ajeno', user_id: 'otra' },
    ],
    groups: [
        { id: 'g-familia', name: 'Familia Martín', icon: '🎸' },
        { id: 'g-amigos', name: 'Amigos de la Uni', icon: null },
        { id: 'g-sin-filas', name: 'Cena de clase', icon: '🍕' },
        { id: 'g-ajeno', name: 'No soy miembro', icon: '🙈' },
    ],
    group_notification_preferences: [
        { group_id: 'g-familia', user_id: 'yo', notification_type: 'birthday', enabled: false },
        { group_id: 'g-familia', user_id: 'yo', notification_type: 'draw_performed', enabled: false },
        {
            group_id: 'g-amigos',
            user_id: 'yo',
            notification_type: 'wish_reserved',
            enabled: false,
        },
        {
            group_id: 'g-amigos',
            user_id: 'yo',
            notification_type: 'wish_added',
            enabled: false,
        },
        {
            group_id: 'g-amigos',
            user_id: 'yo',
            notification_type: 'wish_deleted_by_owner',
            enabled: false,
        },
        // Una fila de otro usuario no puede colarse en tus preferencias.
        { group_id: 'g-amigos', user_id: 'otra', notification_type: 'birthday', enabled: false },
    ],
    group_reminder_settings: [
        { group_id: 'g-familia', user_id: 'yo', lead_days: 7 },
        { group_id: 'g-amigos', user_id: 'yo', lead_days: 20 },
    ],
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe('Carga de «Avisos por grupo»', () => {
    it('pide cuatro cosas en total, una por tabla, aunque tengas tres grupos', async () => {
        const { calls } = mockSupabase(FILAS);

        const filas = await loadAvisosPorGrupo(HOY.usuario);

        expect(filas).toHaveLength(3);
        expect(calls.map((call) => call.table)).toEqual([
            'group_members',
            'groups',
            'group_notification_preferences',
            'group_reminder_settings',
        ]);

        const pertenencias = calls[0];
        expect(pertenencias.select).toBe('group_id');
        expect(pertenencias.eq).toEqual([['user_id', 'yo']]);

        // Las tres consultas de datos preguntan por los grupos de una vez (`in`), no una por grupo.
        for (const call of calls.slice(1)) {
            expect(call.in).toHaveLength(1);
            expect(call.in[0][1].sort()).toEqual(['g-amigos', 'g-familia', 'g-sin-filas']);
        }

        // y las dos de datos son tuyas: la RLS no basta para que las filas de otra persona no
        // cuenten si algún día cambia la política.
        expect(calls[2].eq).toEqual([['user_id', 'yo']]);
        expect(calls[3].eq).toEqual([['user_id', 'yo']]);
    });

    it('devuelve cada grupo con sus preferencias completas y su antelación', async () => {
        mockSupabase(FILAS);

        const filas = await loadAvisosPorGrupo(HOY.usuario);
        const porId = Object.fromEntries(filas.map((fila) => [fila.id, fila]));

        // De la A a la Z: Amigos de la Uni, Cena de clase y Familia Martín.
        expect(Object.keys(porId)).toEqual(['g-amigos', 'g-sin-filas', 'g-familia']);

        // Familia Martín: sólo el cumpleaños apagado (el sorteo guardado no se toca ni se pierde).
        expect(porId['g-familia'].name).toBe('Familia Martín');
        expect(porId['g-familia'].icon).toBe('🎸');
        expect(porId['g-familia'].leadDays).toBe(7);
        expect(porId['g-familia'].preferences).toEqual({
            ...defaultGroupNotificationPreferences(),
            birthday: false,
            draw_performed: false,
        });

        // Amigos de la Uni: los tres avisos de deseos apagados, 20 días guardados tal cual (S18).
        expect(porId['g-amigos'].leadDays).toBe(20);
        expect(porId['g-amigos'].preferences).toEqual({
            ...defaultGroupNotificationPreferences(),
            wish_reserved: false,
            wish_added: false,
            wish_deleted_by_owner: false,
        });
        // Sin icono en la base, el de siempre.
        expect(porId['g-amigos'].icon).toBe('🎁');

        // Sin filas guardadas: todo activado y la antelación por defecto.
        expect(porId['g-sin-filas'].preferences).toEqual(defaultGroupNotificationPreferences());
        expect(porId['g-sin-filas'].leadDays).toBe(DEFAULT_REMINDER_LEAD_DAYS);
    });

    it('ordena los grupos de la A a la Z', async () => {
        mockSupabase(FILAS);

        const filas = await loadAvisosPorGrupo(HOY.usuario);

        expect(filas.map((fila) => fila.name)).toEqual([
            'Amigos de la Uni',
            'Cena de clase',
            'Familia Martín',
        ]);
    });

    it('un grupo que la base ya no devuelve desaparece de la lista', async () => {
        mockSupabase({
            ...FILAS,
            groups: FILAS.groups.filter((grupo) => grupo.id !== 'g-familia'),
        });

        const filas = await loadAvisosPorGrupo(HOY.usuario);

        expect(filas.map((fila) => fila.id)).toEqual(['g-amigos', 'g-sin-filas']);
    });

    it('sin grupos no pregunta nada más y devuelve una lista vacía', async () => {
        const { calls } = mockSupabase({
            ...FILAS,
            group_members: [{ group_id: 'g-ajeno', user_id: 'otra' }],
        });

        const filas = await loadAvisosPorGrupo(HOY.usuario);

        expect(filas).toEqual([]);
        expect(calls.map((call) => call.table)).toEqual(['group_members']);
    });

    it('un tipo de aviso desconocido no rompe la carga', async () => {
        mockSupabase({
            ...FILAS,
            group_notification_preferences: [
                { group_id: 'g-familia', user_id: 'yo', notification_type: 'inventado', enabled: false },
            ],
        });

        const filas = await loadAvisosPorGrupo(HOY.usuario);
        const familia = filas.find((fila) => fila.id === 'g-familia');

        expect(familia?.preferences).toEqual(defaultGroupNotificationPreferences());
    });

    for (const tabla of ['group_members', 'groups', 'group_notification_preferences', 'group_reminder_settings']) {
        it(`rechaza si fallan las ${tabla}`, async () => {
            mockSupabase(FILAS, { [tabla]: { message: `sin conexión con ${tabla}` } });

            await expect(loadAvisosPorGrupo(HOY.usuario)).rejects.toBeTruthy();
        });
    }
});

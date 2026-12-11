import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import {
    defaultGroupNotificationPreferences,
    getGroupNotificationPreferences,
    getGroupNotificationPreferencesForGroups,
} from '@/lib/group-notification-preferences';
import {
    DEFAULT_REMINDER_LEAD_DAYS,
    getGroupReminderLeadDays,
    getGroupReminderLeadDaysForGroups,
} from '@/lib/reminder-utils';

/**
 * Las dos lecturas nuevas —las que T8b necesita para no hacer N+1— **no cambian** lo que ya hacían
 * las lecturas de un grupo (S7: sin regresiones).
 *
 * Este fichero es la prueba de conservación del tramo: la pantalla de avisos del grupo (T7f) sigue
 * leyendo con `getGroupNotificationPreferences` y `getGroupReminderLeadDays`, y el índice nuevo lee
 * las mismas filas con las variantes `…ForGroups`. Para cada caso se comparan **las dos**, con la
 * misma tabla simulada: si alguna vez se separan (un valor por defecto distinto, un tipo desconocido
 * tratado de otra forma, la antelación redondeada), esto se pone rojo.
 *
 * Se prueba por las funciones públicas, con el borde de `lib/supabase` simulado como en el resto de
 * la suite; no se mira ningún detalle de implementación.
 */

interface TableRows {
    [table: string]: Record<string, unknown>[];
}

/** Un doble de PostgREST que atiende tanto a `.eq(...)` como a `.in(...)`. */
function mockSupabase(rows: TableRows) {
    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockImplementation((table: string) => {
        const filtros: ((fila: Record<string, unknown>) => boolean)[] = [];

        const resultantes = () => (rows[table] ?? []).filter((fila) => filtros.every((filtro) => filtro(fila)));

        const chain: Record<string, unknown> = {};
        chain.select = vi.fn(() => chain);
        chain.eq = vi.fn((column: string, value: unknown) => {
            filtros.push((fila) => fila[column] === value);
            return chain;
        });
        chain.in = vi.fn((column: string, values: unknown[]) => {
            filtros.push((fila) => (values as unknown[]).includes(fila[column]));
            return chain;
        });
        chain.maybeSingle = vi.fn(() => Promise.resolve({ data: resultantes()[0] ?? null, error: null }));
        chain.then = (resolve: (value: unknown) => unknown) =>
            Promise.resolve({ data: resultantes(), error: null }).then(resolve);

        return chain;
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

const CASOS_DE_PREFERENCIAS: { nombre: string; filas: Record<string, unknown>[] }[] = [
    { nombre: 'sin filas guardadas (todo activado)', filas: [] },
    {
        nombre: 'una fila apagada',
        filas: [{ group_id: 'g-a', user_id: 'yo', notification_type: 'birthday', enabled: false }],
    },
    {
        nombre: 'varias filas, incluido el sorteo',
        filas: [
            { group_id: 'g-a', user_id: 'yo', notification_type: 'wish_added', enabled: false },
            { group_id: 'g-a', user_id: 'yo', notification_type: 'draw_performed', enabled: false },
        ],
    },
    {
        nombre: 'un tipo desconocido y una fila de otro grupo',
        filas: [
            { group_id: 'g-a', user_id: 'yo', notification_type: 'inventado', enabled: false },
            { group_id: 'g-b', user_id: 'yo', notification_type: 'birthday', enabled: false },
        ],
    },
];

describe('Lecturas por grupo · sin regresiones', () => {
    for (const { nombre, filas } of CASOS_DE_PREFERENCIAS) {
        it(`las preferencias de un grupo y las de la lista coinciden: ${nombre}`, async () => {
            mockSupabase({ group_notification_preferences: filas });

            const una = await getGroupNotificationPreferences('yo', 'g-a');
            const varias = await getGroupNotificationPreferencesForGroups('yo', ['g-a']);

            expect(varias['g-a']).toEqual(una);
            expect(una).toEqual({ ...defaultGroupNotificationPreferences(), ...una });
        });
    }

    it('sin grupos pedidos no se pregunta nada', async () => {
        const { from } = supabase as unknown as { from: ReturnType<typeof vi.fn> };
        mockSupabase({});

        expect(await getGroupNotificationPreferencesForGroups('yo', [])).toEqual({});
        expect(await getGroupReminderLeadDaysForGroups('yo', [])).toEqual({});
        expect(from).not.toHaveBeenCalled();
    });

    const CASOS_DE_ANTELACION: { nombre: string; filas: Record<string, unknown>[]; esperado: number }[] = [
        { nombre: 'sin fila, el defecto', filas: [], esperado: DEFAULT_REMINDER_LEAD_DAYS },
        { nombre: '3 días de la lista corta', filas: [{ group_id: 'g-a', user_id: 'yo', lead_days: 3 }], esperado: 3 },
        { nombre: '7 días de la lista corta', filas: [{ group_id: 'g-a', user_id: 'yo', lead_days: 7 }], esperado: 7 },
        { nombre: '14 días de la lista corta', filas: [{ group_id: 'g-a', user_id: 'yo', lead_days: 14 }], esperado: 14 },
        {
            nombre: '20 días, fuera de la lista, tal cual (S18)',
            filas: [{ group_id: 'g-a', user_id: 'yo', lead_days: 20 }],
            esperado: 20,
        },
        {
            nombre: 'una fila de otro grupo no cuenta',
            filas: [{ group_id: 'g-b', user_id: 'yo', lead_days: 3 }],
            esperado: DEFAULT_REMINDER_LEAD_DAYS,
        },
    ];

    for (const { nombre, filas, esperado } of CASOS_DE_ANTELACION) {
        it(`la antelación de un grupo y la de la lista coinciden: ${nombre}`, async () => {
            mockSupabase({ group_reminder_settings: filas });

            expect(await getGroupReminderLeadDays('yo', 'g-a')).toBe(esperado);
            expect((await getGroupReminderLeadDaysForGroups('yo', ['g-a']))['g-a']).toBe(esperado);
        });
    }
});

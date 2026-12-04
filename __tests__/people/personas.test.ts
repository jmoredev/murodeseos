import { describe, expect, it } from 'vitest';
import {
    buildPeople,
    celebrationLine,
    groupMetaLine,
    isUpcoming,
    nearestCelebration,
    searchGroups,
    searchPeople,
    peopleCountLine,
} from '@/lib/people/personas';
import { LAST_VIEW_STORAGE_KEY, parseLastView, readLastView, writeLastView, type LastViewStore } from '@/lib/people/last-view';

/**
 * El modelo de la vista «Personas» (07 · P1, D1 · T6a · S4, S17).
 *
 * Tres reglas del artboard que se comprueban aquí, sin render:
 *
 * 1. **Cada persona, una sola vez**: se junta a la misma persona de todos tus grupos y se dice en
 *    cuántos grupos está, no una fila por grupo.
 * 2. **Tú no sales**: la fila propia la decisión del propietario la deja fuera de esta vista (S17).
 * 3. **Las palabras son las del artboard**, literales: «3 deseos», «1 deseo», «La próxima: su santo,
 *    el 3 de diciembre · faltan 7 días», «Su cumpleaños, el 3 de febrero», «Sin fechas todavía»,
 *    «6 personas · administras tú».
 */

const HOY = new Date(2026, 10, 26); // 26 de noviembre de 2026, el «hoy» del artboard.

function persona(id: string, extra: Record<string, unknown> = {}) {
    return { id, display_name: id, avatar_url: '👵', name_day: null, birth_date: null, ...extra };
}

describe('nearestCelebration: la fecha que se acerca', () => {
    it('con la fecha cerca, lleva los días y el aviso de «La próxima»', () => {
        // Javier, 07 · P1: «La próxima: su santo, el 3 de diciembre · faltan 7 días».
        const fecha = nearestCelebration({ name_day: '2000-12-03' }, HOY);

        expect(fecha).toEqual({ label: 'Su santo, el 3 de diciembre', days: 7 });
        expect(celebrationLine(fecha)).toBe(
            'La próxima: su santo, el 3 de diciembre · faltan 7 días',
        );
        expect(isUpcoming(fecha)).toBe(true);
    });

    it('con la fecha lejos, se dice el día sin contarlo', () => {
        // Abuela Carmen, 07 · P1: «Su santo, el 16 de julio».
        const santo = nearestCelebration({ name_day: '2000-07-16' }, HOY);
        expect(celebrationLine(santo)).toBe('Su santo, el 16 de julio');
        expect(isUpcoming(santo)).toBe(false);

        // Marta, 07 · P1: «Su cumpleaños, el 3 de febrero».
        expect(celebrationLine(nearestCelebration({ birth_date: '1990-02-03' }, HOY))).toBe(
            'Su cumpleaños, el 3 de febrero',
        );

        // Lucía, 07 · P1: su santo (13 de diciembre, 17 días) sigue sin días.
        expect(celebrationLine(nearestCelebration({ name_day: '2000-12-13' }, HOY))).toBe(
            'Su santo, el 13 de diciembre',
        );
    });

    it('el aviso empieza justo en la antelación de los avisos de la app (15 días)', () => {
        // La antelación por defecto de `group_reminder_settings.lead_days` es 15: es el mismo
        // umbral con el que la app avisa, así que la lista no dice «la próxima» antes que el aviso.
        expect(isUpcoming(nearestCelebration({ name_day: '2000-12-11' }, HOY))).toBe(true);
        expect(isUpcoming(nearestCelebration({ name_day: '2000-12-12' }, HOY))).toBe(false);
    });

    it('con dos fechas manda la más cercana', () => {
        const fecha = nearestCelebration({ name_day: '2000-12-03', birth_date: '1990-02-03' }, HOY);

        expect(fecha?.label).toBe('Su santo, el 3 de diciembre');
        expect(fecha?.days).toBe(7);
    });

    it('sin fechas no hay línea: la pantalla dice «Sin fechas todavía»', () => {
        // Andrés, 07 · P1.
        expect(nearestCelebration({}, HOY)).toBeNull();
        expect(celebrationLine(null)).toBe('Sin fechas todavía');
        expect(isUpcoming(null)).toBe(false);
    });

    it('hoy es hoy y mañana falta uno', () => {
        expect(celebrationLine(nearestCelebration({ name_day: '2000-11-26' }, HOY))).toBe(
            'La próxima: su santo, el 26 de noviembre · es hoy',
        );
        expect(celebrationLine(nearestCelebration({ name_day: '2000-11-27' }, HOY))).toBe(
            'La próxima: su santo, el 27 de noviembre · falta 1 día',
        );
    });
});

describe('buildPeople: cada persona una vez, sin ti', () => {
    const memberships = [
        { group_id: 'g1', user_id: 'yo' },
        { group_id: 'g1', user_id: 'javier' },
        { group_id: 'g1', user_id: 'marta' },
        { group_id: 'g2', user_id: 'yo' },
        { group_id: 'g2', user_id: 'javier' },
        { group_id: 'g2', user_id: 'marta' },
        { group_id: 'g2', user_id: 'andres' },
    ];
    const profiles = [
        persona('yo', { display_name: 'Lucía' }),
        persona('javier', { display_name: 'Javier' }),
        persona('marta', { display_name: 'Marta' }),
        persona('andres', { display_name: 'Andrés' }),
    ];

    it('junta los grupos de cada persona y la deja una sola vez', () => {
        const gente = buildPeople({ userId: 'yo', memberships, profiles, aliases: {}, wishCounts: {} });

        expect(gente.map((p) => p.id).sort()).toEqual(['andres', 'javier', 'marta']);
        expect(gente.find((p) => p.id === 'javier')?.groupIds).toEqual(['g1', 'g2']);
        expect(gente.find((p) => p.id === 'marta')?.groupIds).toEqual(['g1', 'g2']);
    });

    it('tú no sales en la lista, aunque estés en todos los grupos', () => {
        const gente = buildPeople({ userId: 'yo', memberships, profiles, aliases: {}, wishCounts: {} });

        expect(gente.some((p) => p.id === 'yo')).toBe(false);
    });

    it('ordena de la A a la Z por el nombre que se ve', () => {
        const gente = buildPeople({ userId: 'yo', memberships, profiles, aliases: {}, wishCounts: {} });

        expect(gente.map((p) => p.name)).toEqual(['Andrés', 'Javier', 'Marta']);
    });

    it('con tu alias manda el alias y el nombre real se conserva detrás', () => {
        // Abuela Carmen, 07 · P1: «Abuela Carmen» y debajo «Carmen · solo la llamas así tú».
        const gente = buildPeople({
            userId: 'yo',
            memberships: [{ group_id: 'g1', user_id: 'carmen' }],
            profiles: [persona('carmen', { display_name: 'Carmen' })],
            aliases: { carmen: 'Abuela Carmen' },
            wishCounts: {},
        });

        expect(gente[0].name).toBe('Abuela Carmen');
        expect(gente[0].realName).toBe('Carmen');
    });

    it('los deseos son los que puedes ver, y se dicen con palabras', () => {
        const gente = buildPeople({
            userId: 'yo',
            memberships,
            profiles,
            aliases: {},
            wishCounts: { javier: 4, marta: 1 },
        });

        expect(gente.find((p) => p.id === 'javier')?.wishCount).toBe(4);
        expect(gente.find((p) => p.id === 'marta')?.wishCount).toBe(1);
        // Sin filas legibles, cero: nunca «Sin deseos todavía» encima de una lista sin leer.
        expect(gente.find((p) => p.id === 'andres')?.wishCount).toBe(0);
    });
});

describe('searchPeople: sólo en la vista abierta', () => {
    const gente = buildPeople({
        userId: 'yo',
        memberships: [
            { group_id: 'g1', user_id: 'carmen' },
            { group_id: 'g1', user_id: 'marta' },
        ],
        profiles: [persona('carmen', { display_name: 'Carmen' }), persona('marta', { display_name: 'Marta' })],
        aliases: { carmen: 'Abuela Carmen' },
        wishCounts: {},
    });

    it('busca por el nombre visible y no distingue mayúsculas ni acentos', () => {
        expect(searchPeople(gente, 'abuela').map((p) => p.id)).toEqual(['carmen']);
        expect(searchPeople(gente, 'MART').map((p) => p.id)).toEqual(['marta']);
        expect(searchPeople(gente, '  mar  ').map((p) => p.id)).toEqual(['marta']);
    });

    it('con la búsqueda vacía no filtra nada', () => {
        expect(searchPeople(gente, '').map((p) => p.id)).toEqual(['carmen', 'marta']);
        expect(searchPeople(gente, '   ').map((p) => p.id)).toEqual(['carmen', 'marta']);
    });

    it('los grupos se buscan igual: «mar» encuentra «Familia Martín»', () => {
        const grupos = [{ name: 'Familia Martín' }, { name: 'Amigos de la Uni' }];

        expect(searchGroups(grupos, 'mar')).toEqual([{ name: 'Familia Martín' }]);
        expect(searchGroups(grupos, 'MARTIN')).toEqual([{ name: 'Familia Martín' }]);
        expect(searchGroups(grupos, '')).toHaveLength(2);
    });
});

describe('las líneas de cuenta del artboard', () => {
    it('«11 personas en 3 grupos» / «Nadie todavía · 0 grupos»', () => {
        expect(peopleCountLine(11, 3)).toBe('11 personas en 3 grupos');
        expect(peopleCountLine(1, 1)).toBe('1 persona en 1 grupo');
        expect(peopleCountLine(0, 0)).toBe('Nadie todavía · 0 grupos');
    });

    it('«6 personas · administras tú» y «4 personas»', () => {
        expect(groupMetaLine(6, true)).toBe('6 personas · administras tú');
        expect(groupMetaLine(4, false)).toBe('4 personas');
        expect(groupMetaLine(1, false)).toBe('1 persona');
    });
});

describe('la última vista se recuerda en el dispositivo', () => {
    it('la clave es de la app y vale `people` o `groups`', () => {
        expect(LAST_VIEW_STORAGE_KEY).toBe('murodeseos.personas.lastView');
        expect(parseLastView('people')).toBe('people');
        expect(parseLastView('groups')).toBe('groups');
        expect(parseLastView('otra-cosa')).toBeNull();
        expect(parseLastView(null)).toBeNull();
    });

    it('sin nada guardado, abre en «Personas»', () => {
        const lookup: LastViewStore = { getItem: () => null };

        expect(readLastView(lookup)).toBe('people');
    });

    it('si dejaste «Grupos», al volver sigue en «Grupos»', () => {
        const store: Record<string, string> = {};
        const lookup: LastViewStore = {
            getItem: (key) => store[key] ?? null,
            setItem: (key, value) => {
                store[key] = value;
            },
        };

        writeLastView(lookup, 'groups');

        expect(store[LAST_VIEW_STORAGE_KEY]).toBe('groups');
        expect(readLastView(lookup)).toBe('groups');
    });

    it('si el almacenamiento falla, se sigue abriendo en «Personas» y no revienta', () => {
        const roto: LastViewStore = {
            getItem: () => {
                throw new Error('sin almacenamiento');
            },
            setItem: () => {
                throw new Error('sin almacenamiento');
            },
        };

        expect(readLastView(roto)).toBe('people');
        expect(() => writeLastView(roto, 'groups')).not.toThrow();
    });
});

import { describe, expect, it } from 'vitest';
import { DAY_SECTION_LABELS, daySectionFor, groupAvisosByDay } from '@/lib/avisos/grouping';

/**
 * Los días del hilo (09 · P1/P2 · T8a): «Hoy», «Ayer», «Esta semana» y el cajón de lo más viejo.
 *
 * Los bordes que se fijan aquí son los que un aviso cruza solo, sin que nadie toque nada:
 *
 * - **la medianoche**, que separa «Hoy» de «Ayer» aunque hayan pasado dos minutos;
 * - **el día anterior completo**, que es «Ayer» y no «hace 12 h»;
 * - **la ventana de siete días**, que es el tramo de «Esta semana»: los últimos siete días contando
 *   hoy, así que seis días atrás sigue dentro y siete ya no.
 *
 * El cajón de lo más viejo no lo dibuja el artboard: se dice «Hace más de una semana» para que el
 * lector sepa de qué tramo habla sin inventar un día concreto.
 */

const HOY = new Date(2026, 10, 26, 9, 41); // 26 de noviembre de 2026

/** La marca de tiempo de un aviso, con el calendario local del test (mes 1–12, como se escribe). */
function creado(...partes: [number, number, number, number?, number?]): string {
    return new Date(partes[0], partes[1] - 1, partes[2], partes[3] ?? 12, partes[4] ?? 0).toISOString();
}

/** El aviso mínimo que agrupa `groupAvisosByDay`: sólo necesita su fecha. */
function avisoDe(...partes: [number, number, number, number?, number?]): { created_at: string } {
    return { created_at: creado(...partes) };
}

describe('el tramo de cada aviso', () => {
    it('lo de hoy es «Hoy», desde el primer minuto', () => {
        expect(daySectionFor(creado(2026, 11, 26, 0, 0), HOY)).toBe('today');
        expect(daySectionFor(creado(2026, 11, 26, 9, 40), HOY)).toBe('today');
        expect(daySectionFor(creado(2026, 11, 26, 23, 59), HOY)).toBe('today');
    });

    it('cruzar la medianoche lo manda a «Ayer», aunque hayan pasado minutos', () => {
        const despues = new Date(2026, 10, 26, 0, 5);
        expect(daySectionFor(creado(2026, 11, 25, 23, 59), despues)).toBe('yesterday');
    });

    it('el día anterior entero es «Ayer»', () => {
        expect(daySectionFor(creado(2026, 11, 25, 0, 0), HOY)).toBe('yesterday');
        expect(daySectionFor(creado(2026, 11, 25, 23, 59), HOY)).toBe('yesterday');
    });

    it('seis días atrás sigue en «Esta semana»; siete, ya no', () => {
        expect(daySectionFor(creado(2026, 11, 24), HOY)).toBe('week');
        expect(daySectionFor(creado(2026, 11, 20, 23, 59), HOY)).toBe('week');
        expect(daySectionFor(creado(2026, 11, 19, 0, 0), HOY)).toBe('older');
    });

    it('lo que no es una fecha cae en el cajón de lo viejo, sin romper el hilo', () => {
        expect(daySectionFor('no es una fecha', HOY)).toBe('older');
    });
});

describe('las palabras de los tramos', () => {
    it('«Hoy», «Ayer», «Esta semana» y el cajón que el artboard no dibuja', () => {
        expect(DAY_SECTION_LABELS.today).toBe('Hoy');
        expect(DAY_SECTION_LABELS.yesterday).toBe('Ayer');
        expect(DAY_SECTION_LABELS.week).toBe('Esta semana');
        expect(DAY_SECTION_LABELS.older).toBe('Hace más de una semana');
    });
});

describe('las secciones del hilo', () => {
    const avisos = [
        avisoDe(2026, 11, 26, 9, 0),
        avisoDe(2026, 11, 26, 8, 0),
        avisoDe(2026, 11, 26, 7, 0),
        avisoDe(2026, 11, 25, 18, 40),
        avisoDe(2026, 11, 25, 12, 5),
        avisoDe(2026, 11, 23, 11, 0),
        avisoDe(2026, 11, 22, 11, 0),
        avisoDe(2026, 10, 1, 11, 0),
    ];

    it('agrupa por tramo, en el orden del artboard y sin secciones vacías', () => {
        const secciones = groupAvisosByDay(avisos.slice(0, 4), HOY);

        expect(secciones.map((s) => s.key)).toEqual(['today', 'yesterday']);
        expect(secciones.map((s) => s.label)).toEqual(['Hoy', 'Ayer']);
        expect(secciones.map((s) => s.count)).toEqual([3, 1]);
        expect(secciones.map((s) => s.countLabel)).toEqual(['3 avisos', '1 aviso']);
    });

    it('respeta el orden de llegada dentro de cada tramo', () => {
        const secciones = groupAvisosByDay(avisos, HOY);
        const hoy = secciones.find((s) => s.key === 'today');

        expect(hoy?.items).toEqual(avisos.slice(0, 3));
    });

    it('con los cuatro tramos, ninguna fila se pierde', () => {
        const secciones = groupAvisosByDay(avisos, HOY);

        expect(secciones.map((s) => s.key)).toEqual(['today', 'yesterday', 'week', 'older']);
        expect(secciones.map((s) => s.count)).toEqual([3, 2, 2, 1]);
        expect(secciones.reduce((total, s) => total + s.items.length, 0)).toBe(avisos.length);
    });

    it('sin avisos no hay secciones que pintar', () => {
        expect(groupAvisosByDay([], HOY)).toEqual([]);
    });
});

import { describe, expect, it } from 'vitest';
import {
    STORES_HEADING,
    celebrationLine,
    daysUntilNextOccurrence,
    detailContextLine,
    noLinkNoNoteLine,
    personSizeRows,
    siblingsHeading,
    storeRows,
    wishPriorityWords,
} from '@/lib/wishlist/detail';

/**
 * Los textos y las cuentas del detalle de un deseo ajeno (08 · T5a · S16).
 *
 * El contrato es el texto del artboard: se prueba sin render porque la tarjeta, la hoja del móvil
 * y el diálogo de escritorio dicen lo mismo con las mismas palabras.
 */

const HOY = new Date(2026, 10, 26); // 26 de noviembre de 2026, el «hoy» del artboard

describe('la fecha que se celebra (08 · D1)', () => {
    it('sólo santo: el día, su nombre y cuántos faltan', () => {
        expect(celebrationLine({ name_day: '2000-12-03' }, HOY)).toBe('Su santo, 3 de diciembre · faltan 7 días');
    });

    it('sólo cumpleaños: la etiqueta es «Cumpleaños»', () => {
        expect(celebrationLine({ birth_date: '1990-01-09' }, HOY)).toBe('Cumpleaños, 9 de enero · faltan 44 días');
    });

    it('las dos fechas: la más cercana lleva los días y la otra sólo el día', () => {
        expect(celebrationLine({ name_day: '2000-12-03', birth_date: '1990-12-12' }, HOY)).toBe(
            'Su santo, 3 de diciembre · faltan 7 días. Su cumpleaños, el 12.',
        );
    });

    it('la segunda fecha de otro mes sí dice el mes', () => {
        expect(celebrationLine({ name_day: '2000-12-03', birth_date: '1990-03-12' }, HOY)).toBe(
            'Su santo, 3 de diciembre · faltan 7 días. Su cumpleaños, el 12 de marzo.',
        );
    });

    it('hoy y mañana se dicen sin número de días', () => {
        expect(celebrationLine({ name_day: '2000-11-26' }, HOY)).toBe('Su santo, 26 de noviembre · es hoy');
        expect(celebrationLine({ name_day: '2000-11-27' }, HOY)).toBe('Su santo, 27 de noviembre · falta 1 día');
    });

    it('sin fechas no hay línea (no se deja un hueco con una etiqueta vacía)', () => {
        expect(celebrationLine({}, HOY)).toBeNull();
        expect(celebrationLine(null, HOY)).toBeNull();
    });

    it('una fecha pasada cuenta para el año que viene', () => {
        // El 3 de diciembre de 2026 ya pasó cuando hoy es el 26 de diciembre.
        expect(daysUntilNextOccurrence({ day: 3, month: 12, year: 2000 }, new Date(2026, 11, 26))).toBe(342);
    });
});

describe('la ilusión, dicha en primera o en tercera persona (08 · P1)', () => {
    it('en un deseo ajeno habla de la otra persona', () => {
        expect(wishPriorityWords('high', false)).toBe('Le hace mucha ilusión');
        expect(wishPriorityWords('medium', false)).toBe('Le gustaría');
        expect(wishPriorityWords('low', false)).toBe('Le haría ilusión');
    });

    it('en un deseo propio habla de ti', () => {
        expect(wishPriorityWords('high', true)).toBe('Me hace mucha ilusión');
    });
});

describe('«Para quién es» (08 · D1, sin parentesco)', () => {
    it('las tallas que existen, con su etiqueta, y ninguna vacía', () => {
        expect(personSizeRows({ shirt_size: 'L', pants_size: ' 42 ', shoe_size: '' })).toEqual([
            { label: 'Camiseta', value: 'L' },
            { label: 'Pantalón', value: '42' },
        ]);
    });

    it('sin tallas devuelve una lista vacía', () => {
        expect(personSizeRows(null)).toEqual([]);
    });
});

describe('lo que se dice alrededor de la ficha', () => {
    it('el contexto nombra la lista de la que viene el deseo', () => {
        expect(detailContextLine('Javier')).toBe('De la lista de Javier');
    });

    it('los otros deseos llevan el nombre de la persona', () => {
        expect(siblingsHeading('Pablo')).toBe('Otros deseos de Pablo');
    });

    it('sin enlace ni nota se dice, y se pregunta a la persona (08 · P6)', () => {
        expect(noLinkNoNoteLine('Pablo')).toBe(
            'Este deseo no tiene enlace ni nota: si te falta un dato, pregúntale a Pablo.',
        );
    });

    it('cada tienda lleva su dominio y su URL sin esquema', () => {
        expect(STORES_HEADING).toBe('Dónde comprarlo');
        expect(storeRows(['https://www.amazon.es/dp/B00E9N7R3U'])).toEqual([
            { url: 'https://www.amazon.es/dp/B00E9N7R3U', host: 'amazon.es', shown: 'amazon.es/dp/B00E9N7R3U' },
        ]);
    });

    it('un enlace sin esquema se normaliza igual', () => {
        expect(storeRows(['amazon.es/dp/B00E9N7R3U'])[0].url).toBe('https://amazon.es/dp/B00E9N7R3U');
    });
});

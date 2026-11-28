import { describe, expect, it } from 'vitest';
import { formatDatesSummary, formatSizesSummary } from '@/lib/profile/summary';

/**
 * Las dos filas del índice del perfil dicen **lo que hay** (10 · P3, nota 3 del artboard): si algo
 * está vacío, la fila lo dice («Sin fechas», «Sin tallas») y sigue llevando a su pantalla.
 *
 * Se prueban como funciones puras y no a través de la pantalla porque el contrato es el texto: la
 * pantalla sólo lo pinta.
 */

const PERFIL_COMPLETO = {
    display_name: 'Lucía',
    birth_date: '1990-03-14',
    name_day: '2000-12-13',
    shirt_size: 'L',
    pants_size: '42',
    shoe_size: '39',
};

describe('formatDatesSummary', () => {
    it('compone nombre, cumpleaños y santo como en el artboard', () => {
        expect(formatDatesSummary(PERFIL_COMPLETO)).toBe('Lucía · 14 de marzo · santo 13 dic');
    });

    it('omite el santo cuando no está', () => {
        expect(formatDatesSummary({ ...PERFIL_COMPLETO, name_day: null })).toBe('Lucía · 14 de marzo');
    });

    it('con nombre y sin ninguna fecha dice «Sin fechas»', () => {
        expect(
            formatDatesSummary({
                ...PERFIL_COMPLETO,
                birth_date: null,
                name_day: null,
            }),
        ).toBe('Sin fechas');
    });

    it('da por vacío lo que sólo tiene espacios', () => {
        expect(
            formatDatesSummary({
                ...PERFIL_COMPLETO,
                display_name: '   ',
                birth_date: null,
                name_day: null,
            }),
        ).toBe('Sin fechas');
    });

    it('sin nombre pero con fecha no inventa un separador', () => {
        expect(formatDatesSummary({ ...PERFIL_COMPLETO, display_name: null })).toBe(
            '14 de marzo · santo 13 dic',
        );
    });
});

describe('formatSizesSummary', () => {
    it('compone las tres tallas como en el artboard', () => {
        expect(formatSizesSummary(PERFIL_COMPLETO)).toBe('Camiseta L · Pantalón 42 · Calzado 39');
    });

    it('omite las tallas vacías y no deja separadores sueltos', () => {
        expect(
            formatSizesSummary({ ...PERFIL_COMPLETO, shirt_size: '', pants_size: '42' }),
        ).toBe('Pantalón 42 · Calzado 39');
    });

    it('sin ninguna talla dice «Sin tallas»', () => {
        expect(
            formatSizesSummary({ shirt_size: null, pants_size: '  ', shoe_size: null }),
        ).toBe('Sin tallas');
    });
});

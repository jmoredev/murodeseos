import { describe, expect, it } from 'vitest';
import {
    birthYearOptions,
    daysInMonth,
    formatBirthYear,
    formatDayMonth,
    formatDayMonthShort,
    formatProfileDate,
    MONTH_NAMES,
    parseProfileDate,
    SANTO_YEAR,
    YEARLESS_BIRTH_YEAR,
} from '@/lib/profile/dates';

/**
 * El formateador del perfil (10 · P3, S10/S11): «14 de marzo» y «13 dic», sin año.
 *
 * Dos reglas de la decisión del propietario (S10) que este módulo hace cumplir:
 *
 * 1. **El cumpleaños se ve con día y mes**, no con año, aunque la columna `birth_date` sea una fecha
 *    completa: el año se guarda porque la ficha lo pide para saber la edad en los avisos, pero el
 *    índice del perfil no lo enseña.
 * 2. **El santo se guarda con el año fijo `2000`** (bisiesto) para que el 29 de febrero sea un valor
 *    válido, y también se muestra solo con día y mes (S11).
 *
 * El parseo es de cadena y no con `new Date(...)`: una fecha `YYYY-MM-DD` interpretada como UTC se
 * desplaza un día al leerla en un huso con signo negativo, y el 14 de marzo pasaría a ser el 13.
 */

describe('parseProfileDate', () => {
    it('lee una fecha ISO de la base sin desplazarla de día', () => {
        expect(parseProfileDate('1990-03-14')).toEqual({ day: 14, month: 3, year: 1990 });
    });

    it('admite el 29 de febrero del año fijo del santo (bisiesto)', () => {
        expect(SANTO_YEAR % 4).toBe(0);
        expect(parseProfileDate('2000-02-29')).toEqual({ day: 29, month: 2, year: 2000 });
    });

    it('rechaza lo vacío, lo que no es una fecha y los días que no existen en su mes', () => {
        for (const valor of ['', '   ', 'no-es-fecha', '2000-13-01', '2000-04-31', '2000-00-10']) {
            expect(parseProfileDate(valor), valor).toBeNull();
        }

        expect(parseProfileDate(null)).toBeNull();
        expect(parseProfileDate(undefined)).toBeNull();
    });
});

describe('formatDayMonth', () => {
    it('escribe el día y el mes en palabras y sin cero delante', () => {
        expect(formatDayMonth('1990-03-14')).toBe('14 de marzo');
        expect(formatDayMonth('1990-01-05')).toBe('5 de enero');
    });

    it('formatea el 29 de febrero (el santo puede caer ahí)', () => {
        expect(formatDayMonth('2000-02-29')).toBe('29 de febrero');
    });

    it('sirve también para la fecha de una novedad (26 de octubre)', () => {
        expect(formatDayMonth('2026-10-26')).toBe('26 de octubre');
    });

    it('devuelve null cuando no hay fecha utilizable', () => {
        expect(formatDayMonth(null)).toBeNull();
        expect(formatDayMonth('')).toBeNull();
        expect(formatDayMonth('2000-02-30')).toBeNull();
    });
});

describe('formatDayMonthShort', () => {
    it('abrevia el mes para la fila del índice («santo 13 dic»)', () => {
        expect(formatDayMonthShort('2000-12-13')).toBe('13 dic');
        expect(formatDayMonthShort('2000-08-01')).toBe('1 ago');
    });

    it('devuelve null cuando no hay fecha utilizable', () => {
        expect(formatDayMonthShort(null)).toBeNull();
        expect(formatDayMonthShort('2000-99-01')).toBeNull();
    });
});

describe('las piezas que escribe y lee la pantalla de «Tus datos y fechas»', () => {
    it('escribe la fecha con ceros a la izquierda, como la columna de la base', () => {
        expect(formatProfileDate({ day: 5, month: 1, year: 1990 })).toBe('1990-01-05');
        expect(formatProfileDate({ day: 14, month: 3, year: 1990 })).toBe('1990-03-14');
        // El año del santo siempre es 2000, y el 29 de febrero es válido en él.
        expect(formatProfileDate({ day: 29, month: 2, year: SANTO_YEAR })).toBe('2000-02-29');
    });

    it('los días de un mes respetan el bisiesto', () => {
        expect(daysInMonth(2000, 2)).toBe(29);
        expect(daysInMonth(1990, 2)).toBe(28);
        expect(daysInMonth(1990, 4)).toBe(30);
        expect(daysInMonth(1990, 12)).toBe(31);
    });

    it('los años del cumpleaños van del actual hacia atrás, sin inventar futuro', () => {
        const anios = birthYearOptions(2026);

        expect(anios[0]).toBe(2026);
        expect(anios).toHaveLength(101);
        expect(anios.at(-1)).toBe(1926);
    });

    it('los meses de los selectores son los del artboard, en minúscula', () => {
        expect(MONTH_NAMES).toHaveLength(12);
        expect(MONTH_NAMES[0]).toBe('enero');
        expect(MONTH_NAMES[11]).toBe('diciembre');
    });

    it('el año marcador 1904 se muestra como «Sin año» (S27)', () => {
        expect(YEARLESS_BIRTH_YEAR).toBe(1904);
        expect(formatBirthYear(1904)).toBe('Sin año');
        expect(formatBirthYear(1990)).toBe('1990');
    });
});

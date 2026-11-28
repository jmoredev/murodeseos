/**
 * Las fechas del perfil, escritas como en el artboard (10 · P3): «14 de marzo» y «13 dic».
 *
 * Dos reglas de la decisión del propietario (S10) que este módulo hace cumplir:
 *
 * 1. **El cumpleaños se ve con día y mes**, no con año, aunque `profiles.birth_date` sea una fecha
 *    completa: el año se guarda porque la ficha lo pide para los avisos, pero el índice del perfil
 *    no lo enseña.
 * 2. **El santo se guarda con el año fijo `2000`** (bisiesto) y también se muestra solo con día y
 *    mes (S11). `SANTO_YEAR` es el valor que la pantalla de T3b escribirá en la columna; aquí sólo
 *    se documenta para que el 29 de febrero tenga un año válido.
 *
 * El parseo es de cadena y **no** con `new Date('1990-03-14')`: esa fecha se interpreta como UTC y,
 * leída en un huso con signo negativo, el 14 de marzo pasa a ser el 13. Se leen día, mes y año tal
 * como vienen, y la única validación de calendario es la de días por mes.
 */

/** El año con el que se guarda el santo: bisiesto, para que el 29 de febrero sea válido (S11). */
export const SANTO_YEAR = 2000;

const MESES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
] as const;

/** Abreviaturas de la fila del índice («santo 13 dic»). */
const MESES_CORTOS = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
] as const;

export interface ProfileDate {
    day: number;
    month: number;
    year: number;
}

/** Días de un mes, con el 29 de febrero incluido cuando el año es bisiesto. */
function daysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Lee una fecha `YYYY-MM-DD` de la base. Devuelve `null` para lo vacío, lo que no es una fecha y
 * los días que no existen en su mes (`2000-04-31`), en vez de inventar una fecha razonable.
 */
export function parseProfileDate(value: string | null | undefined): ProfileDate | null {
    if (typeof value !== 'string') return null;

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12) return null;
    if (day < 1 || day > daysInMonth(year, month)) return null;

    return { day, month, year };
}

/** «14 de marzo»: el cumpleaños de la tarjeta y del resumen del índice. */
export function formatDayMonth(value: string | null | undefined): string | null {
    const date = parseProfileDate(value);

    return date ? `${date.day} de ${MESES[date.month - 1]}` : null;
}

/** «13 dic»: el santo, abreviado dentro del resumen de la fila. */
export function formatDayMonthShort(value: string | null | undefined): string | null {
    const date = parseProfileDate(value);

    return date ? `${date.day} ${MESES_CORTOS[date.month - 1]}` : null;
}

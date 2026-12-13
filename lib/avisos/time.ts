import { MONTH_NAMES } from '@/lib/profile/dates';

/**
 * «Hace cuándo» de un aviso, en las palabras del artboard 09 (T8a · S4, S20).
 *
 * El artboard escribe la hora de tres maneras y cambia de una a otra según lo lejos que quede, no
 * según el tipo de aviso:
 *
 * | Cuándo                          | Se lee                |
 * | ------------------------------- | --------------------- |
 * | hace menos de un minuto         | «ahora mismo»         |
 * | hoy, hace menos de una hora     | «hace 20 min»         |
 * | hoy                             | «hace 2 h»            |
 * | el día anterior                 | «ayer, 18:40»         |
 * | de dos a seis días atrás        | «el domingo»          |
 * | una semana o más                | «el 19 de noviembre»  |
 *
 * Tres reglas que el módulo hace cumplir:
 *
 * 1. **El día del calendario manda sobre la resta de horas.** A las 00:05, un aviso de las 23:59 es
 *    «ayer, 23:59», no «hace 1 h»: el hilo está agrupado por días y la hora no puede decir lo
 *    contrario que su sección.
 * 2. **Se lee en hora local**, como el usuario mira el móvil (`getHours`), nunca en UTC.
 * 3. **No se inventan tiempos para lo ilegible**: una fecha que no se puede leer devuelve cadena
 *    vacía y la fila se queda sin hora, en vez de decir «hace NaN min».
 *
 * `now` se recibe siempre para poder fijar el reloj en los tests: la pantalla pasa el suyo.
 */

/** Los días de la semana de `getDay()`, en español y en minúscula, como el artboard («el domingo»). */
export const WEEKDAY_NAMES = [
    'domingo',
    'lunes',
    'martes',
    'miércoles',
    'jueves',
    'viernes',
    'sábado',
] as const;

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

/** La fecha, si es legible. `null` para vacío, `null`/`undefined` y lo que no es una fecha. */
export function parseAvisoDate(value: string | Date | null | undefined): Date | null {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value !== 'string' || !value.trim()) return null;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

/** El día del calendario local, sin horas: lo que comparten dos instantes del mismo día. */
export function localDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Días de calendario entre dos instantes (0 = el mismo día), en hora local. */
export function daysBetween(from: Date, to: Date): number {
    const dia = 24 * HORA;
    return Math.round((localDay(to).getTime() - localDay(from).getTime()) / dia);
}

/** `18:40` / `09:05`: la hora del día a dos dígitos. */
export function clockTime(date: Date): string {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function avisoTimeLabel(value: string | Date | null | undefined, now: Date): string {
    const date = parseAvisoDate(value);
    if (!date) return '';

    const diff = now.getTime() - date.getTime();
    if (diff < 0) return 'ahora mismo'; // Un desfase de reloj no se cuenta como futuro.

    const dias = daysBetween(date, now);

    if (dias === 0) {
        if (diff < MINUTO) return 'ahora mismo';
        if (diff < HORA) return `hace ${Math.floor(diff / MINUTO)} min`;
        return `hace ${Math.floor(diff / HORA)} h`;
    }

    if (dias === 1) return `ayer, ${clockTime(date)}`;
    if (dias <= 6) return `el ${WEEKDAY_NAMES[date.getDay()]}`;

    return `el ${date.getDate()} de ${MONTH_NAMES[date.getMonth()]}`;
}

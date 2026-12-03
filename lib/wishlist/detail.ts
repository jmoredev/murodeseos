/**
 * Los textos y las cuentas del detalle de un deseo **ajeno** (artboard
 * `design/rediseno-muro/08-detalle-deseo.html`, T5a · S16).
 *
 * Viven fuera de la pantalla porque el contrato es el texto: la hoja del móvil, el diálogo de
 * escritorio y su columna «Para quién es» dicen lo mismo con las mismas palabras, y así se prueban
 * sin render.
 *
 * Reglas del artboard que este módulo hace cumplir:
 *
 * - **La fecha se dice con los días que faltan**, no con el año: «Su santo, 3 de diciembre · faltan
 *   7 días» (08 · P1, D1).
 * - **El parentesco no se nombra** (decisión del propietario en S16): de la persona se dicen su
 *   nombre, sus grupos y sus tallas.
 * - **La ilusión habla de quien desea**: en un deseo ajeno es «Le gustaría», nunca «Me gustaría».
 * - **Cada tienda lleva su dominio y su URL** sin esquema (08 · P1): lo que se pulsa se lee.
 */

import { MONTH_NAMES, parseProfileDate, type ProfileDate } from '@/lib/profile/dates';
import { supabase } from '@/lib/supabase';
import { normalizeWishLink, truncateWishLink, wishLinkHost } from '@/lib/wish-link-utils';
import type { Priority } from '@/components/WishlistCard';
import { priorityWords } from './my-list';

/** Lo que el detalle necesita del perfil de la otra persona; nada más, para que valga a medias. */
export interface WishDetailPersonSource {
    display_name?: string | null;
    avatar_url?: string | null;
    birth_date?: string | null;
    name_day?: string | null;
    shirt_size?: string | null;
    pants_size?: string | null;
    shoe_size?: string | null;
}

/** Un grupo con nombre, para nombrar los de la otra persona. */
export interface WishDetailGroup {
    id: string;
    name: string;
}

/** Una fila de «Dónde comprarlo»: el dominio que se lee y la URL que se abre. */
export interface WishDetailStoreRow {
    url: string;
    host: string;
    shown: string;
}

export const PERSON_HEADING = 'Para quién es';
export const STORES_HEADING = 'Dónde comprarlo';
export const PERSON_SIZES_EMPTY = 'No ha puesto sus tallas.';

/** Lo máximo que se pinta de la URL de una tienda; el dominio va entero en la línea de arriba. */
const URL_MAXIMA = 56;

const MS_POR_DIA = 86_400_000;

/** «De la lista de Javier». */
export function detailContextLine(name: string): string {
    return `De la lista de ${name}`;
}

/** «Otros deseos de Pablo». */
export function siblingsHeading(name: string): string {
    return `Otros deseos de ${name}`;
}

/** «Este deseo no tiene enlace ni nota: si te falta un dato, pregúntale a Pablo.» (08 · P6). */
export function noLinkNoNoteLine(name: string): string {
    return `Este deseo no tiene enlace ni nota: si te falta un dato, pregúntale a ${name}.`;
}

const ILUSION_AJENA: Record<Priority, string> = {
    low: 'Le haría ilusión',
    medium: 'Le gustaría',
    high: 'Le hace mucha ilusión',
};

/**
 * La ilusión dicha por quien desea. En un deseo ajeno se habla de la otra persona (08 · P1); en uno
 * propio se reutiliza el texto de Mi lista, que ya es la voz del dueño.
 */
export function wishPriorityWords(priority: Priority | undefined, isOwner: boolean): string {
    if (isOwner) return priorityWords(priority);
    return ILUSION_AJENA[priority ?? 'medium'] ?? ILUSION_AJENA.medium;
}

/**
 * Los días que faltan para la próxima vez que llega `date`. Se cuenta en UTC a propósito: con
 * fecha local, un cambio de horario de verano mueve la diferencia una hora y `Math.round` la salva
 * sólo por casualidad.
 *
 * El 29 de febrero en un año no bisiesto cae en el 1 de marzo, que es lo que hace `Date.UTC` al
 * normalizar; es la misma regla que sigue el calendario para las onomásticas.
 */
export function daysUntilNextOccurrence(date: ProfileDate, today: Date): number {
    const hoy = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    let objetivo = Date.UTC(today.getFullYear(), date.month - 1, date.day);
    if (objetivo < hoy) objetivo = Date.UTC(today.getFullYear() + 1, date.month - 1, date.day);
    return Math.round((objetivo - hoy) / MS_POR_DIA);
}

/** «3 de diciembre»: el día y el mes de una fecha ya leída (`formatDayMonth` parte de la cadena). */
function diaYMes(fecha: ProfileDate): string {
    return `${fecha.day} de ${MONTH_NAMES[fecha.month - 1]}`;
}

function diasEnPalabras(dias: number): string {
    if (dias === 0) return 'es hoy';
    if (dias === 1) return 'falta 1 día';
    return `faltan ${dias} días`;
}

/** «Su cumpleaños» / «Su santo»: la etiqueta de la fecha dentro de una frase. */
function enSuVoz(etiqueta: string): string {
    return etiqueta === 'Su santo' ? 'Su santo' : 'Su cumpleaños';
}

/**
 * La línea de la celebración: la fecha **más cercana** lleva cuántos días faltan y, si hay dos, la
 * otra se nombra detrás con su día (08 · D1: «Su santo, 3 de diciembre · faltan 7 días. Su
 * cumpleaños, el 12.»). Sin fechas devuelve `null`: lo que no existe no deja un hueco.
 */
export function celebrationLine(person: WishDetailPersonSource | null | undefined, today: Date): string | null {
    if (!person) return null;

    const santo = parseProfileDate(person.name_day);
    const cumple = parseProfileDate(person.birth_date);

    const piezas = [
        santo ? { etiqueta: 'Su santo', fecha: santo, dias: daysUntilNextOccurrence(santo, today) } : null,
        cumple ? { etiqueta: 'Cumpleaños', fecha: cumple, dias: daysUntilNextOccurrence(cumple, today) } : null,
    ].filter((pieza) => pieza !== null);

    if (piezas.length === 0) return null;

    const [primera, ...resto] = piezas;
    const lineas = [`${primera.etiqueta}, ${diaYMes(primera.fecha)} · ${diasEnPalabras(primera.dias)}`];

    for (const pieza of resto) {
        // La segunda fecha, si cae en el mismo mes que la primera, se dice sólo con su día: repetir
        // el mes dos veces en la misma frase no añade nada.
        const dia = pieza.fecha.month === primera.fecha.month
            ? String(pieza.fecha.day)
            : diaYMes(pieza.fecha);
        lineas.push(`${enSuVoz(pieza.etiqueta)}, el ${dia}`);
    }

    return lineas.join('. ').concat(lineas.length > 1 ? '.' : '');
}

/** Las tallas de la otra persona, sólo las que existen (08 · D1). */
export function personSizeRows(
    person: WishDetailPersonSource | null | undefined,
): { label: string; value: string }[] {
    if (!person) return [];

    return ([
        ['Camiseta', person.shirt_size],
        ['Pantalón', person.pants_size],
        ['Calzado', person.shoe_size],
    ] as [string, string | null | undefined][])
        .map(([label, valor]) => ({ label, value: typeof valor === 'string' ? valor.trim() : '' }))
        .filter((fila) => fila.value !== '');
}

/** Cada enlace, con su dominio entero y la URL sin esquema que se ve en la fila (08 · P1). */
export function storeRows(links: readonly string[]): WishDetailStoreRow[] {
    return links.map((link) => {
        // El dominio va entero (es lo que dice a dónde se va) y la segunda línea es la URL sin
        // esquema, recortada por el final: la ruta de una tienda no cabe en una hoja.
        return {
            url: normalizeWishLink(link) ?? link,
            host: wishLinkHost(link, Number.POSITIVE_INFINITY),
            shown: truncateWishLink(link, URL_MAXIMA),
        };
    });
}

/**
 * Los grupos de **otra** persona que puedes ver: la política RLS de `group_members` sólo deja leer
 * las filas de tus propios grupos, así que esto devuelve exactamente «los grupos que tenéis en
 * común», que es lo que el detalle puede decir sin inventar.
 *
 * No lanza: si la consulta falla, el detalle sigue leyéndose sin la línea de grupos, en vez de
 * dejar sin abrir el deseo.
 */
export async function loadPersonGroups(userId: string): Promise<WishDetailGroup[]> {
    try {
        const { data, error } = await supabase
            .from('group_members')
            .select('groups(id, name)')
            .eq('user_id', userId);

        if (error) throw error;

        const filas = (data ?? []) as unknown as { groups: WishDetailGroup | WishDetailGroup[] | null }[];

        // PostgREST devuelve la relación incrustada como objeto (a-uno) o como lista según cómo la
        // declare el esquema: se aceptan las dos formas en vez de confiar en una sola.
        const grupos = filas
            .flatMap((fila) => (Array.isArray(fila.groups) ? fila.groups : [fila.groups]))
            .filter((grupo): grupo is WishDetailGroup => !!grupo?.id && !!grupo?.name);

        return grupos.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    } catch (error) {
        console.error('Error loading person groups:', error);
        return [];
    }
}

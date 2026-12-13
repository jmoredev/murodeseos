import { getLatestUpdate, shouldAnnounceUpdate, type AppUpdate } from '@/lib/updates';
import { avisoTimeLabel, parseAvisoDate } from './time';

/**
 * La fila sintética de Novedades (09 · P2 · T8e · S9, S20, S21).
 *
 * El artboard la mete **en el mismo hilo** que los avisos, con su versión y su día:
 *
 * ```
 * Novedades de la app: ya eliges qué avisos te llegan de cada grupo.
 * Nuevo · Versión 2026.11.26 · el lunes
 * ```
 *
 * No es una notificación de la base ni un aviso inventado: es la última entrada de
 * `lib/updates.ts` —la misma que anuncia la ventana de T2a— leída como una fila más. Por eso la
 * frase, la versión y el «visto» salen de allí y no se duplican aquí.
 *
 * Decisiones que el modelo hace y que no son obvias:
 *
 * 1. **La frase es la primera línea de la entrada**, sin el emoji delante, recortada a su primera
 *    cláusula y a `HEADLINE_MAX` caracteres. La entrada completa (ocho o nueve líneas) no cabe en
 *    un renglón, y la fila no es el sitio para leerla: al tocarla se abre la ventana con todo.
 * 2. **«Nuevo» sólo mientras no se haya visto** (`shouldAnnounceUpdate`, la misma regla que el
 *    modal), nunca por ser reciente: el estado es del dispositivo, no del calendario.
 * 3. **La hora es la de la fecha de la entrada**, con las palabras de `./time` («el lunes»), y se
 *    lee como día del calendario local. `AppUpdate.date` es ISO (`2026-10-26`) y `new Date(...)` lo
 *    interpretaría como medianoche UTC, que en husos negativos es el día anterior: se construye al
 *    mediodía local para que el día no se corra. Una fecha ilegible deja la fila **sin hora** en
 *    vez de inventar una.
 * 4. **Sin entrada no hay fila** (`null`): la pantalla no pinta una novedad que no existe.
 */

export const UPDATES_COPY = {
    /** El nombre de la fila, en negrita delante de los dos puntos (09 · P2). */
    title: 'Novedades de la app',
    /** La píldora que sólo existe mientras el dispositivo no haya visto esta entrada (S21). */
    newWord: 'Nuevo',
    /** El prefijo de la versión, como lo escribe el artboard: «Versión 2026.11.26». */
    versionPrefix: 'Versión',
    /** El enlace del pie de la ventana de T2a (12 · P12, T8e; esperaba a T8 por S9). */
    historyLink: 'Ver todo el historial en Avisos',
    /** A dónde lleva: la pestaña Avisos que monta T8c, con el `?tab=` de siempre (S7, S21). */
    avisosTabHref: '/?tab=avisos',
} as const;

/** Cuántos caracteres caben en un renglón de la fila antes de recortar por palabra. */
export const HEADLINE_MAX = 90;

/** La fila ya resuelta para pintar: frase partida, meta y estado. */
export interface NovedadesRowModel {
    id: string;
    /** «Novedades de la app», en negrita. */
    title: string;
    /** Lo que sigue, con los dos puntos y el punto final: «: ya eliges ….» o «.». */
    rest: string;
    /** La frase entera: es la etiqueta accesible, sin depender del color de la píldora. */
    sentence: string;
    /** «Nuevo» sólo mientras el dispositivo no haya visto esta entrada. */
    isNew: boolean;
    /** «Versión 2026.11.26». */
    versionLabel: string;
    /** «el lunes» / «hace 2 h» / «el 19 de noviembre»; vacío si la entrada no trae fecha legible. */
    timeLabel: string;
    /** La fecha de la entrada: es lo que coloca la fila en su tramo del hilo. */
    createdAt: string;
}

/** Símbolos y emoji delante del texto (el primero de cada línea de `lib/updates.ts`). */
const LEADING_MARKS = /^[^\p{L}\p{N}]+/u;

/** La primera línea con texto de la entrada, sin los símbolos del principio. */
function firstLine(changes: readonly string[]): string {
    const raw = changes.find((change) => change.trim()) ?? '';
    return raw.replace(LEADING_MARKS, '').trim();
}

/**
 * La primera letra en minúscula, como el artboard («Novedades de la app: **ya** eliges …»), sin
 * romper una sigla: «EUR» se queda como está.
 */
function lowercaseLead(text: string): string {
    const firstWord = text.match(/^\S+/)?.[0] ?? '';
    const isAcronym = firstWord.length > 1 && firstWord === firstWord.toUpperCase();
    if (isAcronym) return text;

    const first = text.charAt(0);
    const lower = first.toLocaleLowerCase('es');
    return first === lower ? text : `${lower}${text.slice(1)}`;
}

/**
 * La frase corta de la fila, o cadena vacía si la entrada no trae ninguna línea con texto.
 *
 * Se queda con la primera cláusula (lo que va antes de `:`, `;` o `.`), recorta por palabra si aún
 * es larga y avisa con puntos suspensivos: la fila no puede terminar a mitad de palabra.
 */
export function updateHeadline(update: AppUpdate): string {
    const line = firstLine(update.changes);
    if (!line) return '';

    const cut = line.search(/[:;.](\s|$)/);
    let headline = (cut === -1 ? line : line.slice(0, cut)).replace(/[,;:]+$/, '').trim();

    if (headline.length > HEADLINE_MAX) {
        const lastSpace = headline.lastIndexOf(' ', HEADLINE_MAX);
        const hasta = lastSpace > 0 ? lastSpace : HEADLINE_MAX;
        headline = `${headline.slice(0, hasta).trimEnd()}…`;
    }

    return lowercaseLead(headline);
}

/**
 * El día de la entrada, en el calendario local.
 *
 * `AppUpdate.date` es una fecha sin hora (`2026-10-26`), así que se construye al mediodía local: en
 * cualquier huso cae dentro del mismo día y «el lunes» no se convierte en «el domingo».
 */
export function releaseDate(value: string | null | undefined): Date | null {
    if (!value) return null;

    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!iso) return parseAvisoDate(value);

    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12, 0, 0, 0);
    return Number.isNaN(date.getTime()) ? null : date;
}

export interface BuildNovedadesRowOptions {
    /** El reloj de la pantalla: uno sólo para todo el hilo (S21). */
    now: Date;
    /** Lo que el dispositivo recuerda haber visto (`readLastSeenUpdateId`). */
    lastSeenId: string | null;
    /** La entrada a anunciar; por defecto, la última de `lib/updates.ts`. `null` = ninguna. */
    update?: AppUpdate | null;
}

/** La fila de Novedades, o `null` cuando no hay ninguna entrada que anunciar. */
export function buildNovedadesRow(options: BuildNovedadesRowOptions): NovedadesRowModel | null {
    const update = options.update === undefined ? getLatestUpdate() : options.update;
    if (!update) return null;

    const headline = updateHeadline(update);
    const title = UPDATES_COPY.title;
    const rest = headline ? `: ${headline}.` : '.';
    const date = releaseDate(update.date);

    return {
        id: update.id,
        title,
        rest,
        sentence: `${title}${rest}`,
        isNew: shouldAnnounceUpdate(update, options.lastSeenId),
        versionLabel: `${UPDATES_COPY.versionPrefix} ${update.release}`,
        timeLabel: date ? avisoTimeLabel(date, options.now) : '',
        createdAt: update.date,
    };
}

/**
 * La etiqueta accesible de la fila, con las palabras del artboard:
 * «Nuevo. Novedades de la app: …, versión 2026.11.26, el lunes.»
 *
 * «Nuevo» va **en palabras** y no sólo en la píldora: el estado se lee también con lector de
 * pantalla (09 · nota 4, la misma regla que «Sin leer»).
 */
export function novedadesRowLabel(row: NovedadesRowModel): string {
    const body = row.sentence.replace(/\.$/, '');
    const meta = [lowercaseLead(row.versionLabel), row.timeLabel].filter(Boolean).join(', ');
    const state = row.isNew ? `${UPDATES_COPY.newWord}. ` : '';

    return `${state}${body}${meta ? `, ${meta}` : ''}.`;
}

/**
 * Recibidos (T9a2 · artboard `design/rediseno-muro/05-mi-lista.html` · S23, S24).
 *
 * «Ya lo tengo» deja de borrar: el deseo se queda, marcado con `received_at`, y sale de Pendientes.
 * Este módulo reúne lo que eso necesita decir —el segmentado, el aviso con «Deshacer», la intro, la
 * fecha de la fila y los nombres accesibles de sus dos acciones— para que la pantalla, la tarjeta y
 * sus pruebas citen **los mismos literales**. Las palabras son de S24 y no se reformulan.
 *
 * El orden de Recibidos es su propia regla: **lo más reciente primero**, por la fecha de recepción.
 * No usa el selector de orden de Pendientes, porque lo recibido no se ordena por ilusión ni por
 * precio: se recuerda por cuándo llegó.
 */

import { MONTH_NAMES } from '@/lib/profile/dates';

/** Lo que `received_at` dice de un deseo: vacío = pendiente; con fecha = recibido. */
export interface ReceivedWish {
    id: string;
    title: string;
    receivedAt?: string | null;
}

export const RECEIVED_COPY = {
    /** El nombre accesible del segmentado (S24). */
    tablistLabel: 'Deseos pendientes o recibidos',
    /** La intro de la pestaña Recibidos (S24). */
    intro: 'Aquí guardamos lo que ya tienes. Tus grupos ya no lo ven.',
    /** El vacío de Recibidos: la frase sola, sin cuerpo y sin botón (S24). */
    empty: 'Todavía no has marcado nada como recibido.',
    /** La acción que devuelve el deseo a Pendientes (S24). */
    askAgain: 'Volver a pedirlo',
    /** La acción que borra para siempre, la del artboard (S24). */
    delete: 'Borrar',
    /** La acción del aviso de «Ya lo tengo» (S24). */
    undo: 'Deshacer',
} as const;

/** El nombre accesible del «Volver a pedirlo» de una fila (S24, literal). */
export const ASK_AGAIN_LABEL = 'Vuelve a Pendientes con su precio, su nota y su enlace.';

/** «Pendientes · 5» / «Recibidos · 2»: la cuenta de cada lado del segmentado (S24). */
export function receivedSegmentLabel(kind: 'pendientes' | 'recibidos', count: number): string {
    return `${kind === 'pendientes' ? 'Pendientes' : 'Recibidos'} · ${count}`;
}

/**
 * El nombre accesible de «Ya lo tengo» (S24): dice qué hace —mover a Recibidos—, no qué borra.
 * Lo comparten la tarjeta de Mi lista y el detalle del deseo propio, que son los dos sitios donde
 * se ofrece.
 */
export function alreadyHaveLabel(title: string): string {
    return `Ya lo tengo: mover a Recibidos ${title}`;
}

/** ««Auriculares» se ha movido a Recibidos.» (S24). */
export function receivedToast(title: string): string {
    return `«${title}» se ha movido a Recibidos.`;
}

/** El aviso de «Deshacer»: el deseo vuelve a Pendientes sin inventar nada más. */
export function backToPendingToast(title: string): string {
    return `«${title}» vuelve a Pendientes.`;
}

/** El nombre accesible del «Borrar» de una fila de Recibidos (S24). */
export function deleteForeverLabel(title: string): string {
    return `Borrar para siempre: ${title}`;
}

/**
 * Lo que se dice cuando la base no deja mover el deseo. El deseo **sigue donde estaba** y se dice
 * tal cual: ni se pinta recibido ni se calla el fallo (S23).
 */
export const RECEIVED_MOVE_ERROR = 'No se pudo mover el deseo a Recibidos. Sigue en Pendientes.';

/** Lo que se dice cuando «Deshacer» no llega a la base. */
export const RECEIVED_UNDO_ERROR = 'No se pudo deshacer. El deseo sigue en Recibidos.';

/** Lo que se dice cuando «Volver a pedirlo» no llega a la base. */
export const RECEIVED_ASK_AGAIN_ERROR = 'No se pudo volver a pedirlo. El deseo sigue en Recibidos.';

/** El día y el mes en español, con el año **sólo** cuando no es el año en curso (S24). */
function dayMonthYear(date: Date, today: Date): string {
    const dia = `${date.getDate()} de ${MONTH_NAMES[date.getMonth()]}`;
    return date.getFullYear() === today.getFullYear() ? dia : `${dia} de ${date.getFullYear()}`;
}

/**
 * «Recibido el 26 de noviembre» —y «de 2025» cuando no es este año—. Una fecha ilegible no inventa
 * una línea: devuelve `null` y la fila se queda sin ella.
 */
export function receivedDateLine(
    receivedAt: string | null | undefined,
    today: Date,
): string | null {
    if (!receivedAt) return null;
    const fecha = new Date(receivedAt);
    if (Number.isNaN(fecha.getTime())) return null;
    return `Recibido el ${dayMonthYear(fecha, today)}`;
}

function marcaDeRecepcion(item: ReceivedWish): number | null {
    if (!item.receivedAt) return null;
    const ms = Date.parse(item.receivedAt);
    return Number.isFinite(ms) ? ms : null;
}

/**
 * Una copia ordenada de lo recibido: de la recepción más nueva a la más vieja, desempatando por
 * título para que dos deseos marcados a la vez no bailen entre renders. No toca la lista que recibe.
 */
export function sortReceivedWishes<T extends ReceivedWish>(items: readonly T[]): T[] {
    return [...items].sort((a, b) => {
        const ta = marcaDeRecepcion(a);
        const tb = marcaDeRecepcion(b);
        if (ta === null && tb === null) return a.title.localeCompare(b.title, 'es');
        if (ta === null) return 1;
        if (tb === null) return -1;
        return tb - ta || a.title.localeCompare(b.title, 'es');
    });
}

/** Lo pendiente: `received_at` vacío. Es lo que cuenta, se ordena y se pinta en Pendientes. */
export function pendingWishes<T extends ReceivedWish>(items: readonly T[]): T[] {
    return items.filter((item) => !item.receivedAt);
}

/** Lo recibido: `received_at` con fecha. */
export function receivedWishes<T extends ReceivedWish>(items: readonly T[]): T[] {
    return items.filter((item) => !!item.receivedAt);
}

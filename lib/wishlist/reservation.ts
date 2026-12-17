/**
 * Las palabras del estado de reserva y la confirmación (artboard
 * `design/rediseno-muro/08-detalle-deseo.html` P1–P4, T5b · S4, S7, S16).
 *
 * Vive fuera de la pantalla porque el contrato es el texto: la hoja del móvil, el diálogo de
 * escritorio y la tarjeta de la lista dicen lo mismo con las mismas palabras, y así se prueban sin
 * render.
 *
 * Reglas del artboard que este módulo hace cumplir:
 *
 * - **El estado se dice con palabras** (08 · P3, P4): «Lo regalas tú» o «Ya lo regala otra persona».
 *   Un hueco gris que hay que interpretar no es un estado.
 * - **Nadie desvela quién reserva** (08 · P4): la frase del estado es fija y no tiene hueco para un
 *   nombre. La base sólo devuelve «es mía» o no, así que aquí no puede colarse una autoría.
 * - **Sin fecha de reserva** (decisión del propietario en S16): «Lo regalas tú» y nada más; no hay
 *   «Reservado el 26 de noviembre» ni migración que la traiga.
 * - **Reservar pide confirmación y dejarlo libre no** (S16): sólo reservar pasa por la hoja.
 */

import { formatPrice } from '@/lib/format-price';
import { categoryMeta } from '@/lib/wishlist/category';
import type { ReservationState } from '@/lib/wish-reservation';

/** La acción de la barra fija cuando el deseo está libre (08 · P1). */
export const RESERVE_ACTION_LABEL = 'Lo regalo yo';

/** Lo que se lee bajo la acción de reservar: el grupo sólo verá que está reservado. */
export const RESERVE_ACTION_HINT = 'Solo tú verás «Lo regalas tú». El grupo solo verá que está reservado.';

/** El aviso de que el regalo es tuyo (08 · P3). */
export const RESERVED_BY_ME_LABEL = 'Lo regalas tú';

/** La acción de la barra fija cuando el regalo es tuyo; se deshace sin confirmación (S16). */
export const CANCEL_RESERVE_LABEL = 'Dejar de reservarlo';

/** Lo que se lee bajo «Dejar de reservarlo» (08 · P3). */
export const CANCEL_RESERVE_HINT = 'Si lo dejas libre, el deseo vuelve a estar disponible para el grupo.';

/** El estado del regalo que ya es de otra persona (08 · P4): sin nombre, sin autoría. */
export const RESERVED_BY_OTHER_LABEL = 'Ya lo regala otra persona';

/** «Si esa persona cambia de idea…»: no promete aviso (eso es T8). */
export const RESERVED_BY_OTHER_NOTE = 'Si esa persona cambia de idea, volverá a quedar libre.';

/** Por qué no hay botón cuando el regalo ya es de otra persona (08 · P4). */
export const UNAVAILABLE_LABEL = 'No puedes reservarlo';
export const UNAVAILABLE_DETAIL = 'La app no dice quién lo ha reservado: así el regalo sigue siendo su sorpresa.';

/** Estado degradado: la lectura de reservas falló y no se puede afirmar nada. */
export const UNKNOWN_LABEL = 'No sabemos si está reservado';
export const UNKNOWN_DETAIL = 'No hemos podido comprobar las reservas. Recarga la página para verlo con certeza.';

/** La hoja de confirmación al reservar (08 · P2). */
export const RESERVE_SHEET_TITLE = '¿Lo regalas tú?';
export const RESERVE_SHEET_BODY =
    'El resto del grupo lo verá como reservado y nadie lo repetirá. Si cambias de idea, podrás dejarlo libre cuando quieras.';
export const RESERVE_SHEET_CONFIRM = 'Sí, lo regalo yo';
export const RESERVE_SHEET_CANCEL = 'Ahora no';

/** Avisos de la acción (los mismos de siempre, más el de la carrera). */
export const RESERVED_TOAST = 'Regalo reservado';
export const CANCELED_TOAST = 'Reserva cancelada';
/** La carrera de dos reservas: se dice lo que pasó de verdad, y no se invita a reintentar. */
export const ALREADY_RESERVED_TOAST = 'Ese regalo ya lo regala otra persona.';
/**
 * El `23505` que resulta ser la reserva **propia**: otra pestaña, otro dispositivo o una respuesta
 * que se perdió por el camino. No es un fallo y no se cuenta como «otra persona».
 */
export const ALREADY_RESERVED_BY_ME_TOAST = 'Ya lo tenías reservado.';

/** La decisión de la ficha, resuelta en palabras y en una sola acción. */
export interface ReservationPanel {
    /** El estado dicho con palabras, arriba de la ficha (08 · P3, P4). */
    banner: string | null;
    /** La línea que acompaña al estado cuando hay algo que contar. */
    note: string | null;
    /** Cuando no hay acción: por qué, dicho sin rodeos (08 · P4). */
    blocked: { title: string; detail: string } | null;
    /** La acción de la barra fija: reservar o dejarlo libre. */
    action: { kind: 'reserve' | 'cancel'; label: string } | null;
    /** La línea pequeña que explica qué pasa al pulsar. */
    hint: string | null;
}

/**
 * La ficha del deseo, según el estado de reserva que ve el viewer. El deseo **propio** no entra
 * aquí: el dueño no ve reservas en sus propios deseos (08 · P5, T5c).
 */
export function reservationPanel(state: ReservationState): ReservationPanel {
    switch (state) {
        case 'reserved_by_me':
            return {
                banner: RESERVED_BY_ME_LABEL,
                note: null,
                blocked: null,
                action: { kind: 'cancel', label: CANCEL_RESERVE_LABEL },
                hint: CANCEL_RESERVE_HINT,
            };
        case 'reserved_by_other':
            return {
                banner: RESERVED_BY_OTHER_LABEL,
                note: RESERVED_BY_OTHER_NOTE,
                blocked: { title: UNAVAILABLE_LABEL, detail: UNAVAILABLE_DETAIL },
                action: null,
                hint: null,
            };
        case 'unknown':
            return {
                banner: null,
                note: null,
                blocked: { title: UNKNOWN_LABEL, detail: UNKNOWN_DETAIL },
                action: null,
                hint: null,
            };
        case 'available':
        default:
            return {
                banner: null,
                note: null,
                blocked: null,
                action: { kind: 'reserve', label: RESERVE_ACTION_LABEL },
                hint: RESERVE_ACTION_HINT,
            };
    }
}

/** La línea del deseo dentro de la hoja: el título y, debajo, su precio (08 · P2). */
export interface ReserveSheetWish {
    title: string;
    detail: string;
}

/**
 * La línea del deseo dentro de la hoja: el título y, debajo, su precio y su categoría (08 · P2).
 *
 * El precio se pinta con la moneda real del deseo, y uno de `0` es un precio: `formatPrice` ya
 * resuelve las dos cosas. La categoría llegó con T9b2: el artboard escribe «34,95 € · Hogar y
 * cocina», y el nombre es lo que hace que el dato no dependa del dibujo ni del color (§9.2).
 */
export function reserveSheetWish(item: {
    title: string;
    price?: number | null;
    currency?: string | null;
    /** La clave de `wishlist_items.category`; vacía o rara se lee como «Otro regalo». */
    category?: string | null;
}): ReserveSheetWish {
    const precio = formatPrice(item.price, item.currency) ?? 'Sin precio';
    return {
        title: item.title,
        detail: `${precio} · ${categoryMeta(item.category).name}`,
    };
}

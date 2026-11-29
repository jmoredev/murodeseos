/**
 * Las reglas del formulario del deseo (artboard `design/rediseno-muro/06-formulario-deseo.html`)
 * que no son de pintado.
 *
 * Viven fuera de la pantalla por la misma razón que las de «Mi lista»: el contrato es el texto y
 * la regla, así que se prueban sin render y la pantalla, la vista previa y los e2e dicen lo
 * mismo con las mismas palabras.
 */

import { normalizeWishLinks, wishLinkHost } from '@/lib/wish-link-utils';
import { joinSpanish } from '@/lib/wishlist/my-list';

/** Lo que un deseo admite en `links` (L13): más de cinco deja de ser una lista de tiendas. */
export const MAX_WISH_LINKS = 5;

/**
 * Lo que se guarda en `links`: **normalizado** (con esquema), **sin repetidos** y como máximo
 * cinco. Las filas vacías del formulario se caen solas (`normalizeWishLink` devuelve `null`).
 *
 * El tope se aplica también aquí y no sólo en la UI: el formulario deshabilita «Añadir otra
 * tienda» a los cinco, pero una fila se puede llegar a tener por otra vía (un borrador, una
 * respuesta tardía de la extracción) y la columna no tiene por qué recibir seis.
 */
export function wishFormLinksForSave(links: readonly string[]): string[] {
    return normalizeWishLinks([...links]).slice(0, MAX_WISH_LINKS);
}

/**
 * ¿Cabe un enlace más en el formulario?
 *
 * Cuenta las **filas** del formulario, no las que tienen algo escrito: una fila vacía ya ocupa su
 * sitio (es lo que pasa al pulsar «Añadir otra tienda»), y si no contara, el botón se podría
 * pulsar sin límite y el formulario acabaría con veinte campos vacíos.
 */
export function wishFormCanAddLink(links: readonly string[]): boolean {
    return links.length < MAX_WISH_LINKS;
}

/** El error del precio: dice qué escribir, no que «no es válido». */
export const WISH_PRICE_ERROR = 'Escribe solo el número, por ejemplo 25,90.';

/** La pista del campo de precio (artboard: «Solo el número, con coma decimal…»). */
export const WISH_PRICE_HINT = 'Solo el número, con coma decimal: por ejemplo 25,90.';

/** La etiqueta del título, que es también su pista: el artboard no trae otro texto ahí. */
export const WISH_TITLE_LABEL = '¿Qué te gustaría?';

/** El nombre del enlace que se pinta sobre la URL (el dominio, nunca la URL entera). */
export function wishFormLinkHost(url: string): string {
    return wishLinkHost(url);
}

export interface WishFormGroup {
    id: string;
    name: string;
}

/** «Lo verá» / «No lo verá»: el estado de un grupo dentro de «Solo algunos grupos». */
export function groupVisibilityWord(visible: boolean): string {
    return visible ? 'Lo verá' : 'No lo verá';
}

/** El número escrito con letras hasta diez: el artboard dice «tus dos grupos». */
const NUMEROS = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];

function enPalabras(n: number): string {
    return NUMEROS[n] ?? String(n);
}

/**
 * El resumen de «Todos mis grupos»: «Lo verán Familia Martín y Amigos de la Uni: tus dos
 * grupos.». `null` cuando no hay ningún grupo: sin grupos no hay nada que resumir (y decir «lo
 * verán» de una lista vacía sería mentira).
 */
export function visibilityHint(groups: readonly WishFormGroup[]): string | null {
    if (groups.length === 0) return null;

    const verbo = groups.length === 1 ? 'Lo verá' : 'Lo verán';
    const posesivo = groups.length === 1 ? 'tu grupo' : `tus ${enPalabras(groups.length)} grupos`;

    return `${verbo} ${joinSpanish(groups.map((group) => group.name))}: ${posesivo}.`;
}

/**
 * El dominio del que se rellenó el deseo, para el aviso «Rellenado a partir de amazon.es».
 *
 * Se pinta sólo si hubo algo leído de verdad: un enlace escrito a mano no rellena nada, y
 * decir que la app lo leyó sería contarle al usuario algo que no pasó.
 */
export function prefilledDomain(links: readonly string[], wasRead: boolean): string | null {
    if (!wasRead) return null;
    const first = links.find((link) => link.trim() !== '');
    if (!first) return null;
    const host = wishLinkHost(first);
    return host === '' ? null : host;
}

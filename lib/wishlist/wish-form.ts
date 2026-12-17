/**
 * Las reglas del formulario del deseo (artboard `design/rediseno-muro/06-formulario-deseo.html`)
 * que no son de pintado.
 *
 * Viven fuera de la pantalla por la misma razón que las de «Mi lista»: el contrato es el texto y
 * la regla, así que se prueban sin render y la pantalla, la vista previa y los e2e dicen lo
 * mismo con las mismas palabras.
 */

import { normalizeWishLinks, wishLinkHost } from '@/lib/wish-link-utils';
import { DEFAULT_CATEGORY, guessCategory, type WishCategory } from '@/lib/wishlist/category';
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

/*
 * ── La categoría del deseo (T9b2 · S23, S24, S25) ──────────────────────────────────────────────
 *
 * El selector va **entre el título y el precio** (S25). Su regla no es de pintado y por eso vive
 * aquí: cuándo la manda el título, cuándo la guardada y cuándo el usuario, y qué dice la línea de
 * ayuda. Las tres decisiones son del propietario:
 *
 * - En un deseo **nuevo**, mientras no se toque el selector, el título la vuelve a adivinar en cada
 *   tecla (mismo patrón que `mergeUntouchedWishFields`: lo que el usuario no ha tocado es de la app).
 * - Al **editar**, la guardada se conserva; si el título cambia y el selector sigue sin tocarse en
 *   esta sesión, se vuelve a adivinar (decisión del agente en S25).
 * - La ayuda «Elegida a partir del título» sale cuando la categoría de ahora **es** la que adivina
 *   el título; ni cuando la eligió el usuario ni cuando es «Otro regalo».
 */

/** La etiqueta del campo, la del artboard 06. */
export const WISH_CATEGORY_LABEL = 'Categoría';

/** La acción que abre las doce categorías (S25). */
export const WISH_CATEGORY_CHANGE = 'Cambiar';

/** La ayuda del selector cuando la categoría la dijo el título (S25). */
export const WISH_CATEGORY_GUESSED_HELP = 'Elegida a partir del título';

/**
 * El nombre accesible del selector (T9b3 · R2-002).
 *
 * Anuncia **la acción y el sujeto**, como el resto de botones de la app («Editar: <título>»,
 * «Abrir en la tienda (host): <título>»): «Cambiar la categoría: Calzado». Decir sólo «Categoría:
 * Calzado» describía el campo y dejaba sin anunciar lo único que la fila hace. La ayuda de la
 * adivinanza se suma cuando existe, porque es lo que se lee en la fila.
 */
export function wishCategorySelectLabel({ name, help }: { name: string; help: string | null }): string {
    const accion = `${WISH_CATEGORY_CHANGE} la categoría: ${name}`;
    return help ? `${accion}. ${help}` : accion;
}

/**
 * La categoría que se pinta después de cambiar el título.
 *
 * - Con el selector tocado, manda lo elegido: adivinar encima de una decisión del usuario sería
 *   deshacerle el trabajo en cada tecla.
 * - Con el título igual al que abrió el formulario, manda la guardada: al editar, un deseo puede
 *   tener una categoría que su título no adivina —«Otro regalo» elegido a mano, por ejemplo— y
 *   abrirlo no puede cambiarla.
 * - En cualquier otro caso, la adivina el título (`guessCategory`, la misma regla de la base).
 */
export function categoryAfterTitleChange({
    title,
    initialTitle,
    initialCategory,
    picked,
    chosen,
}: {
    /** El título que hay ahora en el campo. */
    title: string;
    /** El título con el que se abrió el formulario: el guardado al editar, el del borrador al añadir. */
    initialTitle: string;
    /** La categoría con la que se abrió (la guardada al editar; la que adivinó el borrador al añadir). */
    initialCategory: WishCategory;
    /** El usuario tocó «Cambiar» en esta sesión del formulario. */
    picked: boolean;
    /** Lo que eligió entonces. */
    chosen: WishCategory;
}): WishCategory {
    if (picked) return chosen;
    if (title === initialTitle) return initialCategory;
    return guessCategory(title);
}

/**
 * La línea de ayuda del selector: «Elegida a partir del título» o nada (S25).
 *
 * Nada cuando la eligió el usuario —ya sabe de dónde salió— y nada cuando es «Otro regalo», que no
 * adivina nunca: decir «elegida a partir del título» de un cajón que no se deduce sería falso.
 */
export function wishCategoryHelp({
    title,
    category,
    picked,
}: {
    title: string;
    category: WishCategory;
    picked: boolean;
}): string | null {
    if (picked) return null;
    if (category === DEFAULT_CATEGORY) return null;
    return guessCategory(title) === category ? WISH_CATEGORY_GUESSED_HELP : null;
}

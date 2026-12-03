/**
 * Los textos y el orden de «Mi lista» (artboard `design/rediseno-muro/05-mi-lista.html`).
 *
 * Viven fuera de la pantalla porque el contrato es el texto: así se prueban sin render y la
 * tarjeta, la cabecera y la barra lateral dicen lo mismo con las mismas palabras.
 */

import type { GiftItem, Priority } from '@/components/WishlistCard';
import { comparePriceValues } from '@/lib/format-price';
import { wishLinkHost } from '@/lib/wish-link-utils';

/** Lo que la lista necesita de un grupo para nombrarlo. */
export interface MyListGroup {
    id: string;
    name: string;
}

const PALABRAS: Record<Priority, string> = {
    low: 'Un detalle',
    medium: 'Me gustaría',
    high: 'Me hace mucha ilusión',
};

const CORAZONES: Record<Priority, number> = { low: 1, medium: 2, high: 3 };

/** La prioridad guardada, dicha con las palabras del artboard. */
export function priorityWords(priority: Priority | undefined): string {
    return PALABRAS[priority ?? 'medium'] ?? PALABRAS.medium;
}

/** Cuántos corazones llenos lleva la prioridad (de tres). */
export function priorityHearts(priority: Priority | undefined): number {
    return CORAZONES[priority ?? 'medium'] ?? CORAZONES.medium;
}

export type MyListSort = 'ilusion' | 'recientes' | 'precio';

export const MY_LIST_SORT_OPTIONS: readonly { value: MyListSort; label: string }[] = [
    { value: 'ilusion', label: 'Ordenar: Más ilusión primero' },
    { value: 'recientes', label: 'Ordenar: Más recientes primero' },
    { value: 'precio', label: 'Ordenar: Precio, de menor a mayor' },
];

function porTitulo(a: GiftItem, b: GiftItem): number {
    return a.title.localeCompare(b.title, 'es');
}

function marcaDeTiempo(item: GiftItem): number | null {
    if (!item.createdAt) return null;
    const ms = Date.parse(item.createdAt);
    return Number.isFinite(ms) ? ms : null;
}

/**
 * Una copia ordenada; la lista que llega no se toca. Cada orden desempata por título para que
 * dos deseos iguales no bailen entre renders.
 */
export function sortMyWishes(items: readonly GiftItem[], sort: MyListSort): GiftItem[] {
    const copia = [...items];

    if (sort === 'ilusion') {
        return copia.sort((a, b) => priorityHearts(b.priority) - priorityHearts(a.priority) || porTitulo(a, b));
    }

    if (sort === 'recientes') {
        return copia.sort((a, b) => {
            const ta = marcaDeTiempo(a);
            const tb = marcaDeTiempo(b);
            if (ta === null && tb === null) return porTitulo(a, b);
            if (ta === null) return 1;
            if (tb === null) return -1;
            return tb - ta || porTitulo(a, b);
        });
    }

    return copia.sort((a, b) => comparePriceValues(a.price, b.price) || porTitulo(a, b));
}

/** «A», «A y B», «A, B y C». */
export function joinSpanish(names: readonly string[]): string {
    if (names.length <= 1) return names[0] ?? '';
    return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** «5 deseos · los ven Familia Martín y Amigos de la Uni». */
export function myListSubtitle(count: number, groups: readonly MyListGroup[]): string {
    if (count <= 0) return 'Aún no tienes deseos';

    const deseos = count === 1 ? '1 deseo' : `${count} deseos`;
    if (groups.length === 0) return `${deseos} · aún no estás en ningún grupo`;

    const pronombre = count === 1 ? 'lo' : 'los';
    const verbo = groups.length === 1 ? 've' : 'ven';
    return `${deseos} · ${pronombre} ${verbo} ${joinSpanish(groups.map((g) => g.name))}`;
}

/**
 * La línea del ojo: quién ve un deseo que no ven todos tus grupos. `null` cuando lo ven todos, que
 * es lo normal y no hace falta decirlo.
 */
export function visibilityLine(
    excludedGroupIds: readonly string[] | undefined,
    groups: readonly MyListGroup[],
): string | null {
    const excluidos = new Set(excludedGroupIds ?? []);
    const loVen = groups.filter((g) => !excluidos.has(g.id));

    if (loVen.length === groups.length) return null;
    if (loVen.length === 0) return 'No lo ve ningún grupo';

    const verbo = loVen.length === 1 ? 've' : 'ven';
    return `Solo lo ${verbo} ${joinSpanish(loVen.map((g) => g.name))}`;
}

/** Lo que dice «¿Quién puede verlo?» en el detalle de un deseo propio (08 · P5, D2). */
export interface OwnWishVisibility {
    /** Quién lo ve: «Solo lo ve Familia Martín», «Lo ven Familia Martín y Amigos de la Uni»… */
    line: string;
    /** Quién no lo ve, cuando lo ve alguien pero no todos: «Amigos de la Uni no lo ve.». */
    notSeen: string | null;
}

/**
 * «¿Quién puede verlo?» del detalle propio. A diferencia de la línea del ojo de la tarjeta
 * (`visibilityLine`), aquí siempre hay algo que decir —también cuando lo ven todos— y, si lo ven
 * sólo algunos, se nombra aparte a quién no lo ve. Un grupo excluido del que ya no eres miembro no
 * cuenta.
 */
export function ownWishVisibility(
    excludedGroupIds: readonly string[] | undefined,
    groups: readonly MyListGroup[],
): OwnWishVisibility {
    if (groups.length === 0) return { line: 'Aún no estás en ningún grupo', notSeen: null };

    const excluidos = new Set(excludedGroupIds ?? []);
    const loVen = groups.filter((g) => !excluidos.has(g.id));
    const noLoVen = groups.filter((g) => excluidos.has(g.id));
    const verbo = (n: number) => (n === 1 ? 've' : 'ven');

    if (loVen.length === 0) return { line: 'No lo ve ningún grupo', notSeen: null };
    if (noLoVen.length === 0) {
        return { line: `Lo ${verbo(loVen.length)} ${joinSpanish(loVen.map((g) => g.name))}`, notSeen: null };
    }

    return {
        line: `Solo lo ${verbo(loVen.length)} ${joinSpanish(loVen.map((g) => g.name))}`,
        notSeen: `${joinSpanish(noLoVen.map((g) => g.name))} no lo ${verbo(noLoVen.length)}.`,
    };
}

/**
 * Nombre accesible del botón de la tienda: el dominio **entero** y el deseo, nunca la URL entera.
 * El recorte por el medio de `wishLinkHost` es para el texto visible; quien escucha el botón tiene
 * que oir la tienda completa para saber a dónde va.
 */
export function storeLinkLabel(url: string, title: string): string {
    return `Abrir en la tienda (${wishLinkHost(url, Number.POSITIVE_INFINITY)}): ${title}`;
}

/**
 * Lo que la barra lateral necesita del perfil (10 · P2). Es un subconjunto de la fila para que la
 * barra no dependa de columnas que no pinta.
 */
export interface MyListTasteSource {
    shirt_size?: string | null;
    pants_size?: string | null;
    shoe_size?: string | null;
    favorite_color?: string | null;
}

/** Una fila de «Tus tallas y gustos» (05 · escritorio). */
export interface MyListTasteRow {
    label: string;
    value: string;
}

/** Lo que dice la tarjeta cuando no hay ninguna talla puesta. */
export const MY_LIST_TASTES_EMPTY = 'Aún no has puesto tus tallas';

/**
 * Las cuatro filas del artboard, **sólo las que tienen valor**: una talla vacía no pinta un guion
 * suelto. Con la fila a medias devuelve las que hay; sin ninguna, la lista vacía (y entonces la
 * barra dice «Aún no has puesto tus tallas»).
 */
export function tasteRows(profile: MyListTasteSource | null | undefined): MyListTasteRow[] {
    if (!profile) return [];

    const filas: [string, string | null | undefined][] = [
        ['Camiseta', profile.shirt_size],
        ['Pantalón', profile.pants_size],
        ['Calzado', profile.shoe_size],
        ['Color favorito', profile.favorite_color],
    ];

    return filas
        .map(([label, valor]) => ({
            label,
            value: typeof valor === 'string' ? valor.trim() : '',
        }))
        .filter((fila) => fila.value !== '');
}

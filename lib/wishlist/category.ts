/**
 * Categorías de deseo (T9b1 · S23, S24, S25 · `design/rediseno-muro/sistema-nuevo.md` §9.1).
 *
 * Cada deseo se enseña con el icono de su categoría, nunca con la foto (S3, S14). Las 12 categorías,
 * sus nombres, sus cuatro familias de color y su dibujo son los de §9.1 y no se inventan aquí: este
 * módulo reúne **el contrato** que comparten la tarjeta, el detalle, el formulario (T9b2) y la
 * migración `20261215120000_wish_category.sql`, para que la app y la base digan lo mismo.
 *
 * La clave que se guarda en `wishlist_items.category` es el inglés estable (`tech`, `music`…) con un
 * CHECK en la base y `other` por defecto: el nombre en castellano se pinta desde aquí y se puede
 * cambiar sin migrar datos (la decisión del agente en S25, igual que `priority`).
 *
 * ## Cómo se adivina la categoría (la misma regla en TS y en SQL)
 *
 * 1. El título se pasa a minúsculas y se le quitan los acentos (`translate()` en la base, que no
 *    tiene la extensión `unaccent`), y se parte en palabras por todo lo que no sea letra o número.
 * 2. Cada palabra vota a la categoría de la palabra clave **más larga** que la empieza (una raíz:
 *    «auricular» casa con «auriculares»). Si dos claves de la misma longitud la empiezan, gana la que
 *    va antes en §9.1. Así «cafetera» (Hogar y cocina) gana a «cafe» (Comida y bebida) en la misma
 *    palabra.
 * 3. Gana la categoría con más palabras a favor.
 * 4. Si sigue habiendo empate, gana la que va antes en el orden de §9.1 —**el orden de las 12, no el
 *    orden en que aparecen en el título**—. Consecuencia conocida: «Auriculares y zapatillas» cae en
 *    Tecnología y «Zapatillas deportivas» en Deporte. S23 deja siempre cambiarla a mano.
 * 5. Sin ninguna coincidencia el deseo es «Otro regalo» (`other`), que no adivina nunca.
 */

import type { ComponentProps } from 'react';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

/** Las claves estables que guarda `wishlist_items.category` (CHECK en la migración de T9b1). */
export type WishCategory =
    | 'tech'
    | 'music'
    | 'experiences'
    | 'home'
    | 'food'
    | 'sport'
    | 'books'
    | 'clothes'
    | 'shoes'
    | 'games'
    | 'beauty'
    | 'other';

/** Las cuatro familias de color de §9.1: A teja, B verde, C arena, N neutro. */
export type CategoryFamily = 'A' | 'B' | 'C' | 'N';

/** El nombre de icono que admite `MaterialCommunityIcons` (S25: esa es la fuente de iconos). */
export type CategoryGlyph = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface WishCategoryMeta {
    /** La clave guardada en la base. */
    key: WishCategory;
    /** El nombre en castellano de §9.1, literal (con tilde cuando la lleva). */
    name: string;
    /** La familia de color: decide fondo y trazo. */
    family: CategoryFamily;
    /** El icono de MaterialCommunityIcons que dibuja la categoría. */
    glyph: CategoryGlyph;
    /** La clase de fondo de la franja o del tile (`--primary-soft`, `--accent-soft`, …). */
    background: string;
    /** La clase del trazo del icono (`--primary-dark`, `--accent`, …). */
    stroke: string;
}

/**
 * Las 12 categorías en el orden de §9.1, que es también el orden del selector del formulario y el
 * que desempata la adivinanza.
 *
 * Los iconos son nombres reales de `MaterialCommunityIcons` (comprobados contra su `glyphmap`):
 * - «Hogar y cocina» usa la cafetera (`coffee-maker`), canónica en §9.1 (`moka`), aunque el artboard
 *   05 dibuje una taza (`mug`).
 * - «Experiencias y talleres» usa la paleta (`palette`): el artboard dibuja un jarrón (`vase`), que
 *   MaterialCommunityIcons no tiene (ni `vase`, ni `flower-vase`, ni `amphora`, ni `pottery`), y la
 *   paleta es su icono de taller; `flower` se leería como «flores» y `pot` repetiría la cocina.
 * - «Deporte y aire libre» usa el balón de voleibol (`volleyball`), que es el dibujo del artboard
 *   (`i-ball`: círculo con las costuras curvas), y «Libros» el libro abierto (`book-open-variant`),
 *   también el del artboard (`i-book`).
 */
export const WISH_CATEGORIES: readonly WishCategoryMeta[] = [
    {
        key: 'tech',
        name: 'Tecnología',
        family: 'A',
        glyph: 'headphones',
        background: 'bg-primary-soft',
        stroke: 'text-primary-dark',
    },
    {
        key: 'music',
        name: 'Música y entradas',
        family: 'A',
        glyph: 'ticket',
        background: 'bg-primary-soft',
        stroke: 'text-primary-dark',
    },
    {
        key: 'experiences',
        name: 'Experiencias y talleres',
        family: 'A',
        glyph: 'palette',
        background: 'bg-primary-soft',
        stroke: 'text-primary-dark',
    },
    {
        key: 'home',
        name: 'Hogar y cocina',
        family: 'B',
        glyph: 'coffee-maker',
        background: 'bg-accent-soft',
        stroke: 'text-accent',
    },
    {
        key: 'food',
        name: 'Comida y bebida',
        family: 'B',
        glyph: 'cake',
        background: 'bg-accent-soft',
        stroke: 'text-accent',
    },
    {
        key: 'sport',
        name: 'Deporte y aire libre',
        family: 'B',
        glyph: 'volleyball',
        background: 'bg-accent-soft',
        stroke: 'text-accent',
    },
    {
        key: 'books',
        name: 'Libros',
        family: 'C',
        glyph: 'book-open-variant',
        background: 'bg-sand',
        stroke: 'text-sand-ink',
    },
    {
        key: 'clothes',
        name: 'Ropa y accesorios',
        family: 'C',
        glyph: 'tshirt-crew',
        background: 'bg-sand',
        stroke: 'text-sand-ink',
    },
    {
        key: 'shoes',
        name: 'Calzado',
        family: 'C',
        glyph: 'shoe-sneaker',
        background: 'bg-sand',
        stroke: 'text-sand-ink',
    },
    {
        key: 'games',
        name: 'Juegos y juguetes',
        family: 'C',
        glyph: 'dice-5',
        background: 'bg-sand',
        stroke: 'text-sand-ink',
    },
    {
        key: 'beauty',
        name: 'Belleza y cuidado',
        family: 'C',
        glyph: 'water',
        background: 'bg-sand',
        stroke: 'text-sand-ink',
    },
    {
        key: 'other',
        name: 'Otro regalo',
        family: 'N',
        glyph: 'gift',
        background: 'bg-sand-2',
        stroke: 'text-ink-2',
    },
];

/** Lo que se guarda cuando nada encaja: «Otro regalo», nunca vacío ni nulo (S24). */
export const DEFAULT_CATEGORY: WishCategory = 'other';

/**
 * Las palabras que adivinan cada categoría, en minúsculas y **sin acentos** (la base las compara con
 * un título ya normalizado). Son las mismas filas que la lista `keywords` de
 * `private.guess_wish_category` en `supabase/migrations/20261215120000_wish_category.sql`, y
 * `__tests__/wishlist/category-sql-parity.test.ts` falla si las dos listas se separan.
 *
 * Son raíces, no palabras enteras: «auricular» casa con «auriculares» y «zapatilla» con «zapatillas».
 * `other` no tiene ninguna a propósito: es el cajón, no una categoría que se adivine.
 */
export const CATEGORY_KEYWORDS: Readonly<Record<WishCategory, readonly string[]>> = {
    tech: [
        'auricular',
        'movil',
        'telefono',
        'camara',
        'portatil',
        'ordenador',
        'tablet',
        'altavoz',
        'teclado',
        'monitor',
        'televisor',
        'cargador',
        'smartwatch',
        'impresora',
    ],
    music: [
        'concierto',
        'entrada',
        'teatro',
        'festival',
        'disco',
        'vinilo',
        'musica',
        'album',
        'gira',
        'espectaculo',
    ],
    experiences: [
        'experiencia',
        'taller',
        'clase',
        'curso',
        'escapada',
        'viaje',
        'masaje',
        'spa',
        'visita',
        'aventura',
        'crucero',
    ],
    home: [
        'cafetera',
        'menaje',
        'decoracion',
        'cocina',
        'sarten',
        'olla',
        'vajilla',
        'mantel',
        'lampara',
        'cojin',
        'taza',
        'sabana',
        'bandeja',
        'hogar',
    ],
    food: [
        'vino',
        'dulce',
        'cesta',
        'chocolate',
        'bombon',
        'turron',
        'cerveza',
        'cafe',
        'gourmet',
        'jamon',
        'aceite',
        'queso',
        'golosina',
        'tarta',
    ],
    sport: [
        'deporte',
        'deportiv',
        'bici',
        'balon',
        'raqueta',
        'pesas',
        'gimnasio',
        'senderismo',
        'camping',
        'esqui',
        'patinete',
        'natacion',
        'futbol',
        'padel',
        'yoga',
    ],
    books: [
        'libro',
        'novela',
        'comic',
        'cuento',
        'ensayo',
        'manga',
        'poesia',
        'biografia',
        'saga',
        'cuaderno',
    ],
    clothes: [
        'jersey',
        'jersei',
        'bolso',
        'reloj',
        'camisa',
        'camiseta',
        'pantalon',
        'abrigo',
        'bufanda',
        'gorro',
        'cinturon',
        'mochila',
        'calcetin',
        'sudadera',
        'falda',
        'vestido',
        'guante',
    ],
    shoes: ['zapatilla', 'zapato', 'bota', 'sandalia', 'zueco', 'chancla', 'alpargata'],
    games: [
        'juego',
        'juguete',
        'puzle',
        'puzzle',
        'lego',
        'consola',
        'videojuego',
        'muneca',
        'ajedrez',
        'parchis',
        'playmobil',
    ],
    beauty: [
        'perfume',
        'cosmetica',
        'crema',
        'maquillaje',
        'colonia',
        'champu',
        'jabon',
        'locion',
        'labial',
        'mascarilla',
    ],
    other: [],
};

const CATEGORY_BY_KEY = new Map<string, WishCategoryMeta>(WISH_CATEGORIES.map((c) => [c.key, c]));

const ORDER_BY_KEY = new Map<WishCategory, number>(WISH_CATEGORIES.map((c, i) => [c.key, i]));

/** ¿Es una de las 12 claves? Sirve para leer lo que llega de la base o de un borrador. */
export function isWishCategory(value: unknown): value is WishCategory {
    return typeof value === 'string' && CATEGORY_BY_KEY.has(value);
}

/**
 * La categoría de una clave, con su nombre, su familia y sus clases. Una clave desconocida —una fila
 * vieja, un borrador a medio escribir— se lee como «Otro regalo» en vez de romper la tarjeta.
 */
export function categoryMeta(key: string | null | undefined): WishCategoryMeta {
    const meta = isWishCategory(key) ? CATEGORY_BY_KEY.get(key) : undefined;
    return meta ?? CATEGORY_BY_KEY.get(DEFAULT_CATEGORY)!;
}

/**
 * El título en minúsculas, sin acentos y con la eñe como ene, igual que el `translate()` de la base.
 * Exportado para que las pruebas puedan contrastarlo con el SQL.
 */
export function normalizeForGuess(title: string): string {
    return title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/** Las palabras del título, sin nada que no sea letra o número (y sin repetir). */
function wordsOf(title: string): string[] {
    return [
        ...new Set(
            normalizeForGuess(title)
                .split(/[^a-z0-9]+/)
                .filter((word) => word.length > 0),
        ),
    ];
}

/**
 * La categoría que sugiere el título (S23, S24). El título se normaliza, cada palabra vota a la
 * categoría de la raíz más larga que la empieza, gana la que más votos tiene y los empates los
 * resuelve el orden de §9.1. Sin coincidencias devuelve `other`; nunca devuelve vacío.
 */
export function guessCategory(title: string): WishCategory {
    const votes = new Map<WishCategory, number>();

    for (const word of wordsOf(title)) {
        let winner: WishCategory | undefined;
        let winnerLength = 0;
        for (const category of WISH_CATEGORIES) {
            for (const keyword of CATEGORY_KEYWORDS[category.key]) {
                if (keyword.length > winnerLength && word.startsWith(keyword)) {
                    winner = category.key;
                    winnerLength = keyword.length;
                }
            }
        }
        if (winner) {
            votes.set(winner, (votes.get(winner) ?? 0) + 1);
        }
    }

    let best: WishCategory = DEFAULT_CATEGORY;
    let bestVotes = 0;
    let bestOrder = WISH_CATEGORIES.length;
    for (const [key, count] of votes) {
        const order = ORDER_BY_KEY.get(key) ?? WISH_CATEGORIES.length;
        if (count > bestVotes || (count === bestVotes && order < bestOrder)) {
            best = key;
            bestVotes = count;
            bestOrder = order;
        }
    }
    return best;
}

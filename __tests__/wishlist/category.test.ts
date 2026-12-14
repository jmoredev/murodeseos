import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    CATEGORY_KEYWORDS,
    DEFAULT_CATEGORY,
    WISH_CATEGORIES,
    categoryMeta,
    guessCategory,
    isWishCategory,
    normalizeForGuess,
    type WishCategory,
} from '@/lib/wishlist/category';

/**
 * Categorías de deseo (T9b1 · S23, S24, S25 · `design/rediseno-muro/sistema-nuevo.md` §9.1).
 *
 * Las 12 categorías, sus nombres literales, su familia de color, sus clases y su icono son los del
 * sistema nuevo; las palabras que adivinan la categoría salen de los ejemplos del artboard 02 y del
 * castellano corriente de una lista de regalos. Lo que se fija aquí es el contrato que comparten la
 * tarjeta, el formulario (T9b2) y la migración `20261215120000_wish_category.sql`.
 */

/** El orden y los nombres de §9.1, palabra por palabra. */
const S91: readonly (readonly [WishCategory, string, 'A' | 'B' | 'C' | 'N'])[] = [
    ['tech', 'Tecnología', 'A'],
    ['music', 'Música y entradas', 'A'],
    ['experiences', 'Experiencias y talleres', 'A'],
    ['home', 'Hogar y cocina', 'B'],
    ['food', 'Comida y bebida', 'B'],
    ['sport', 'Deporte y aire libre', 'B'],
    ['books', 'Libros', 'C'],
    ['clothes', 'Ropa y accesorios', 'C'],
    ['shoes', 'Calzado', 'C'],
    ['games', 'Juegos y juguetes', 'C'],
    ['beauty', 'Belleza y cuidado', 'C'],
    ['other', 'Otro regalo', 'N'],
];

/** Las familias de §9.1: fondo y trazo, con los tokens del sistema nuevo. */
const FAMILY_CLASSES = {
    A: { background: 'bg-primary-soft', stroke: 'text-primary-dark' },
    B: { background: 'bg-accent-soft', stroke: 'text-accent' },
    C: { background: 'bg-sand', stroke: 'text-sand-ink' },
    N: { background: 'bg-sand-2', stroke: 'text-ink-2' },
} as const;

const projectFile = (relative: string) => readFileSync(path.join(process.cwd(), relative), 'utf8');

const GLYPHMAP =
    'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json';

/** Los nombres de icono que publica MaterialCommunityIcons en el paquete instalado. */
function glyphNames(): Set<string> {
    return new Set(Object.keys(JSON.parse(projectFile(GLYPHMAP))));
}

describe('las 12 categorías de §9.1', () => {
    it('están en su orden, con su clave, su nombre exacto y su familia', () => {
        expect(WISH_CATEGORIES.map((c) => [c.key, c.name, c.family])).toEqual(
            S91.map(([key, name, family]) => [key, name, family]),
        );
        expect(WISH_CATEGORIES).toHaveLength(12);
        // Los nombres son literales de §9.1: ni minúsculas ni sinónimos.
        expect(WISH_CATEGORIES.map((c) => c.name)).toEqual([
            'Tecnología',
            'Música y entradas',
            'Experiencias y talleres',
            'Hogar y cocina',
            'Comida y bebida',
            'Deporte y aire libre',
            'Libros',
            'Ropa y accesorios',
            'Calzado',
            'Juegos y juguetes',
            'Belleza y cuidado',
            'Otro regalo',
        ]);
    });

    it('cada familia pinta las clases de §9.1 y sus tokens existen en tailwind.config.cjs', () => {
        const tailwind = projectFile('tailwind.config.cjs');
        for (const [key, , family] of S91) {
            const meta = categoryMeta(key);
            expect(meta.background, `${key} · fondo`).toBe(FAMILY_CLASSES[family].background);
            expect(meta.stroke, `${key} · trazo`).toBe(FAMILY_CLASSES[family].stroke);
        }
        // El token tiene que existir en el tema: una clase con un token inventado no pinta nada.
        const tokens = new Set(
            WISH_CATEGORIES.flatMap((c) => [c.background, c.stroke]).map((cls) =>
                cls.replace(/^(bg|text)-/, ''),
            ),
        );
        expect([...tokens].sort()).toEqual([
            'accent',
            'accent-soft',
            'ink-2',
            'primary-dark',
            'primary-soft',
            'sand',
            'sand-2',
            'sand-ink',
        ]);
        for (const token of tokens) {
            // En el tema el nombre puede ir entrecomillado o no (`accent:` y `'accent-soft':`).
            const declared = new RegExp(`^\\s*['"]?${token}['"]?:`, 'm');
            expect(declared.test(tailwind), `falta el token ${token} en tailwind.config.cjs`).toBe(
                true,
            );
        }
    });

    it('cada categoría lleva un icono de MaterialCommunityIcons que existe en el paquete (S25)', () => {
        const glyphs = glyphNames();
        for (const { key, glyph } of WISH_CATEGORIES) {
            expect(glyphs.has(glyph), `${key}: ${glyph} no está en MaterialCommunityIcons`).toBe(
                true,
            );
        }
        // Los 12 iconos son distintos: la categoría se reconoce por su dibujo.
        expect(new Set(WISH_CATEGORIES.map((c) => c.glyph)).size).toBe(12);
        // Los que son decisión de S25, fijados uno a uno (la cafetera para «Hogar y cocina»).
        expect(categoryMeta('home').glyph).toBe('coffee-maker');
        expect(categoryMeta('tech').glyph).toBe('headphones');
        expect(categoryMeta('music').glyph).toBe('ticket');
        expect(categoryMeta('food').glyph).toBe('cake');
        expect(categoryMeta('books').glyph).toBe('book-open-variant');
        expect(categoryMeta('clothes').glyph).toBe('tshirt-crew');
        expect(categoryMeta('shoes').glyph).toBe('shoe-sneaker');
        expect(categoryMeta('games').glyph).toBe('dice-5');
        expect(categoryMeta('beauty').glyph).toBe('water');
        expect(categoryMeta('other').glyph).toBe('gift');
    });
});

describe('la clave guardada y su defecto (S24)', () => {
    it('sin categoría siempre es «Otro regalo», nunca vacía', () => {
        expect(DEFAULT_CATEGORY).toBe('other');
        expect(categoryMeta(DEFAULT_CATEGORY).name).toBe('Otro regalo');
    });

    it('el guardia acepta las 12 claves y rechaza cualquier otra cosa', () => {
        for (const [key] of S91) {
            expect(isWishCategory(key), key).toBe(true);
        }
        for (const value of ['Tecnología', 'Tech', 'tech ', '', null, undefined, 7, {}, ['tech']]) {
            expect(isWishCategory(value), JSON.stringify(value)).toBe(false);
        }
    });

    it('una clave desconocida se lee como «Otro regalo» en vez de romper la tarjeta', () => {
        expect(categoryMeta(null).key).toBe('other');
        expect(categoryMeta(undefined).key).toBe('other');
        expect(categoryMeta('inventada').key).toBe('other');
        expect(categoryMeta('inventada').name).toBe('Otro regalo');
    });
});

describe('las palabras que adivinan la categoría', () => {
    it('son minúsculas, sin acentos y sin duplicados dentro de su lista (las mismas que el SQL)', () => {
        for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
            for (const keyword of keywords) {
                expect(keyword, `${category}: «${keyword}»`).toMatch(/^[a-z0-9]{3,}$/);
            }
            expect(new Set(keywords).size, `${category}: hay palabras repetidas`).toBe(
                keywords.length,
            );
        }
        // «Otro regalo» es el cajón: no adivina, se queda cuando nada encaja.
        expect(CATEGORY_KEYWORDS.other).toEqual([]);
        const total = Object.values(CATEGORY_KEYWORDS).flat().length;
        expect(total).toBeGreaterThan(60);
    });

    it('los ejemplos del artboard 02 caen en su categoría', () => {
        // «Auriculares, móviles, cámaras» · «Zapatillas, botas» · «entradas» (02:1795).
        expect(guessCategory('Auriculares')).toBe('tech');
        expect(guessCategory('Móvil nuevo')).toBe('tech');
        expect(guessCategory('Zapatillas')).toBe('shoes');
        expect(guessCategory('Entradas')).toBe('music');
        expect(guessCategory('Novela negra')).toBe('books');
        expect(guessCategory('Jerséis')).toBe('clothes');
        expect(guessCategory('Cafetera')).toBe('home');
        expect(guessCategory('Vino tinto')).toBe('food');
        expect(guessCategory('Concierto')).toBe('music');
        expect(guessCategory('Taller de cerámica')).toBe('experiences');
        expect(guessCategory('Juego de mesa')).toBe('games');
        expect(guessCategory('Bicicleta')).toBe('sport');
        expect(guessCategory('Perfume')).toBe('beauty');
    });

    it('no le importan las mayúsculas, los acentos ni la puntuación', () => {
        expect(guessCategory('AURICULARES')).toBe('tech');
        expect(guessCategory('Auriculares, móviles y cámaras')).toBe('tech');
        expect(guessCategory('CAMARA de fotos')).toBe('tech');
        expect(guessCategory('Cámara')).toBe('tech');
        expect(guessCategory('JERSÉIS de lana')).toBe('clothes');
        expect(guessCategory('Champú')).toBe('beauty');
    });

    it('normaliza igual que la base: NFD, sin marcas y minúsculas (R4-002, A3)', () => {
        // El título puede llegar descompuesto desde otra app o un teclado: 'mo' + U+0301 + 'vil'.
        expect(normalizeForGuess('mo\u0301vil')).toBe('movil');
        expect(guessCategory('mo\u0301vil')).toBe('tech');
        // La mayúscula acentuada baja a minúscula aunque la collation de la base sea «C».
        expect(normalizeForGuess('CÁMARA DE FOTOS')).toBe('camara de fotos');
        expect(guessCategory('CÁMARA DE FOTOS')).toBe('tech');
        // La eñe se lee como ene, aquí y en el NFD de la base.
        expect(normalizeForGuess('Muñeca')).toBe('muneca');
        expect(guessCategory('Muñeca')).toBe('games');
        // Son las mismas cadenas que fija el bloque F de `supabase/tests/rls/t9b1_wish_category.sql`.
    });

    it('devuelve «Otro regalo» cuando nada encaja, también con el título vacío', () => {
        expect(guessCategory('Un deseo raro')).toBe('other');
        expect(guessCategory('')).toBe('other');
        expect(guessCategory('   ')).toBe('other');
        expect(guessCategory('!!!')).toBe('other');
    });

    it('empatado, gana la categoría con más palabras y luego el orden de §9.1', () => {
        // Dos palabras de Música contra una de Tecnología: gana la que más veces aparece.
        expect(guessCategory('Auriculares, entradas y conciertos')).toBe('music');
        expect(guessCategory('Zapatillas y botas deportivas')).toBe('shoes');
        // Un empate a una palabra: gana la que va antes en §9.1, no la que se lee primero.
        expect(guessCategory('Auriculares y zapatillas')).toBe('tech');
        expect(guessCategory('Zapatillas y auriculares')).toBe('tech');
        expect(guessCategory('Botas y libros')).toBe('books');
        // El caso que enseña el límite de la regla: Calzado y Deporte empatan a una palabra y gana
        // Deporte porque va antes en §9.1. Se puede cambiar a mano (S23), y así lo dice el módulo.
        expect(guessCategory('Zapatillas deportivas')).toBe('sport');
    });

    it('una palabra se queda con la coincidencia más larga (la más específica)', () => {
        // «cafetera» (Hogar y cocina, 8 letras) gana a «cafe» (Comida y bebida, 4) en la misma palabra.
        expect(guessCategory('Cafetera')).toBe('home');
        expect(guessCategory('Cafetera Moka')).toBe('home');
        // «café» sin la terminación de cafetera sí es Comida y bebida.
        expect(guessCategory('Café de especialidad')).toBe('food');
        // «Material deportivo» cae en Deporte por la forma del adjetivo.
        expect(guessCategory('Material deportivo')).toBe('sport');
    });
});

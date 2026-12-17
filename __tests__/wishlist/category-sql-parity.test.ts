import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATEGORY_KEYWORDS, WISH_CATEGORIES, type WishCategory } from '@/lib/wishlist/category';

/**
 * Paridad entre la adivinanza de la app y la del relleno de la migración (T9b1 · S25).
 *
 * La categoría de los deseos que ya existían se adivina **en la base** (`private.guess_wish_category`,
 * migración `20261215120000_wish_category.sql`) con la misma lista de palabras que usa
 * `lib/wishlist/category.ts` en el cliente. Si una de las dos listas cambia sin la otra, un deseo
 * nuevo y uno viejo con el mismo título acabarían en categorías distintas: esta prueba lo impide
 * leyendo la migración tal cual está en el repositorio.
 *
 * También fija la forma de la columna que el código asume: `text not null default 'other'` con un
 * CHECK de las 12 claves, y que la función de la base es `immutable` y no la puede llamar nadie.
 */

const MIGRATION = 'supabase/migrations/20261215120000_wish_category.sql';

const migration = readFileSync(path.join(process.cwd(), MIGRATION), 'utf8');

/**
 * Las filas `('tech', 1, 'auricular'),` de la lista de palabras del SQL, **con el alfabeto estricto**
 * (`[a-z0-9]`, el que exige la adivinanza).
 */
function sqlKeywords(): { category: WishCategory; ord: number; keyword: string }[] {
    const rows = [
        ...migration.matchAll(/^\s*\('([a-z]+)',\s*(\d+),\s*'([a-z0-9]+)'\),?$/gm),
    ].map((match) => ({
        category: match[1] as WishCategory,
        ord: Number(match[2]),
        keyword: match[3],
    }));
    expect(rows.length, 'la migración no tiene la lista de palabras').toBeGreaterThan(60);
    return rows;
}

/**
 * Las mismas filas con un patrón **permisivo** (`[^']*`): cuenta todas las palabras del SQL aunque
 * alguna lleve un carácter que la adivinanza no sabe tratar (`usb-c`, `cámara`…). Es la sonda con la
 * que el verificador de T9b1 (L92, A1) demostró que la lectura estricta podía dejar filas escapar.
 */
function permissiveSqlKeywordCount(): number {
    return [...migration.matchAll(/^\s*\('([a-z]+)',\s*(\d+),\s*'([^']*)'\),?$/gm)].length;
}

describe('la lista de palabras del SQL y la del cliente son la misma', () => {
    it('cada categoría tiene exactamente las mismas palabras', () => {
        const rows = sqlKeywords();
        const byCategory = new Map<string, string[]>();
        for (const row of rows) {
            byCategory.set(row.category, [...(byCategory.get(row.category) ?? []), row.keyword]);
        }
        const expected = Object.entries(CATEGORY_KEYWORDS)
            .filter(([, keywords]) => keywords.length > 0)
            .map(([category, keywords]) => [category, [...keywords]]);
        expect([...byCategory.entries()].sort()).toEqual(expected.sort());
    });

    it('no deja escapar ninguna fila del SQL (sonda del verificador, A1)', () => {
        const strict = sqlKeywords().length;
        const permissive = permissiveSqlKeywordCount();
        const fromTs = Object.values(CATEGORY_KEYWORDS).flat().length;
        // Si una palabra del SQL lleva algo que no sea `[a-z0-9]`, la lectura estricta la pierde y los
        // dos recuentos se separan: la prueba falla en vez de dar por buena una lista recortada.
        expect(permissive, 'la lectura estricta del SQL pierde filas').toBe(strict);
        expect(strict, 'el SQL y el cliente no tienen las mismas palabras').toBe(fromTs);
    });

    it('la numeración del SQL es el orden de §9.1 de `WISH_CATEGORIES`', () => {
        const order = new Map<string, number>();
        for (const { category, ord } of sqlKeywords()) {
            const previous = order.get(category);
            expect(previous === undefined || previous === ord, category).toBe(true);
            order.set(category, ord);
        }
        // «Otro regalo» es el cajón y el último de §9.1: no tiene palabras, así que no aparece.
        expect([...order.entries()].sort((a, b) => a[1] - b[1]).map(([key]) => key)).toEqual(
            WISH_CATEGORIES.filter((c) => c.key !== 'other').map((c) => c.key),
        );
        expect(WISH_CATEGORIES[WISH_CATEGORIES.length - 1].key).toBe('other');
    });
});

describe('la columna `category` de la migración', () => {
    it('nace con las 12 claves del CHECK, no nula y con «other» por defecto', () => {
        expect(migration).toMatch(
            /alter table public\.wishlist_items\s+add column category text not null default 'other';/,
        );
        const check = migration.match(/check \(category in \(([^)]*)\)\)/);
        expect(check, 'la migración no tiene el CHECK de las 12 claves').not.toBeNull();
        const keys = [...check![1].matchAll(/'([a-z]+)'/g)].map((match) => match[1]);
        expect(keys).toEqual(WISH_CATEGORIES.map((c) => c.key));
    });

    it('el relleno adivina por el título y sólo escribe lo que no es ya «Otro regalo» (A2)', () => {
        expect(migration).toMatch(
            /update public\.wishlist_items\s+set category = private\.guess_wish_category\(title\)\s+where category = 'other'\s+and private\.guess_wish_category\(title\) <> 'other';/,
        );
        // Una sola `update`: no hay ninguna otra que pueda reescribir la columna.
        expect(migration.split('update public.wishlist_items')).toHaveLength(2);
    });

    it('el relleno sólo corre en la ejecución que crea la columna (R3-001, R4-001)', () => {
        // Todo —columna, CHECK, comentario y relleno— vive dentro del `if not exists` que mira si la
        // columna está: la segunda ejecución del fichero no entra en el bloque y no toca ninguna fila.
        const guard = migration.indexOf('if not exists');
        const addColumn = migration.indexOf(
            "add column category text not null default 'other';",
        );
        const backfill = migration.indexOf('set category = private.guess_wish_category(title)');
        const endIf = migration.indexOf('end if;');
        expect(guard, 'la migración no comprueba si la columna ya está').toBeGreaterThan(-1);
        expect(migration).toContain('information_schema.columns');
        expect(addColumn, 'la columna no se crea dentro del guardia').toBeGreaterThan(guard);
        expect(backfill, 'el relleno no está dentro del guardia').toBeGreaterThan(addColumn);
        expect(endIf, 'el relleno queda fuera del guardia').toBeGreaterThan(backfill);
    });

    it('normaliza como `normalizeForGuess`: NFD, sin marcas y minúsculas sin collation (R4-002, A3)', () => {
        // Las mismas tres operaciones que el cliente: descomponer, quitar U+0300–U+036F y bajar a
        // minúsculas. `lower()` a secas depende de `lc_ctype` (en «C» no baja `Á`), así que se pide
        // la collation «C» explícita después de quitar las marcas, cuando ya sólo quedan ASCII.
        expect(migration).toMatch(/normalize\([\s\S]{0,120}?,\s*NFD\)/);
        expect(migration).toContain("U&'[\\0300-\\036f]'");
        expect(migration).toMatch(/collate "C"/);
        // Ni se crea la extensión `unaccent` ni se llama a su función: no está habilitada.
        expect(migration).not.toMatch(/create extension[^;]*unaccent/i);
        expect(migration).not.toMatch(/\bunaccent\(/);
    });

    it('la idempotencia se comprueba sólo por nombre (A4)', () => {
        expect(migration).toMatch(/idempotencia[^\n]*sólo por nombre/i);
    });

    it('la función de la base es `immutable` y no la puede llamar nadie', () => {
        expect(migration).toMatch(
            /create or replace function private\.guess_wish_category\(p_title text\)[\s\S]*?language sql\s+immutable/,
        );
        expect(migration).toContain(
            'revoke all on function private.guess_wish_category(text) from public, anon, authenticated;',
        );
    });
});

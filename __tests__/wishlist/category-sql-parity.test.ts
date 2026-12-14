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

/** Las filas `('tech', 1, 'auricular'),` de la lista de palabras del SQL. */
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
            /alter table public\.wishlist_items\s+add column if not exists category text not null default 'other'/,
        );
        const check = migration.match(/check \(category in \(([^)]*)\)\)/);
        expect(check, 'la migración no tiene el CHECK de las 12 claves').not.toBeNull();
        const keys = [...check![1].matchAll(/'([a-z]+)'/g)].map((match) => match[1]);
        expect(keys).toEqual(WISH_CATEGORIES.map((c) => c.key));
    });

    it('rellena adivinando por el título, sólo lo que sigue en el defecto', () => {
        expect(migration).toMatch(
            /update public\.wishlist_items\s+set category = private\.guess_wish_category\(title\)\s+where category = 'other';/,
        );
    });

    it('normaliza sin `unaccent` (la extensión no está habilitada) y usa `translate`', () => {
        expect(migration).toContain('translate(');
        // Ni se crea la extensión ni se llama a su función: `translate()` basta para el castellano.
        expect(migration).not.toMatch(/create extension[^;]*unaccent/i);
        expect(migration).not.toMatch(/\bunaccent\(/);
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

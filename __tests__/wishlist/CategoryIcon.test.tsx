import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it } from 'vitest';
import { CategoryIcon, CategoryTile } from '@/components/wishlist/CategoryIcon';
import { WISH_CATEGORIES, categoryMeta } from '@/lib/wishlist/category';


/**
 * El icono de categoría (T9b2 · S23, S24, S25 · `sistema-nuevo.md` §9.1, §9.2).
 *
 * La app dibuja los deseos con el icono de su categoría y nunca con la foto (S3, S14), y ese
 * dibujo sale de **MaterialCommunityIcons** (S25), no de Feather: siete de los doce iconos no
 * existen en Feather. Este fichero fija lo que la tarjeta, la fila de Recibidos, el selector y el
 * detalle dan por hecho: un glifo por categoría de §9.1, el trazo de su familia, el tamaño que
 * pide §9.2 y —cuando la pieza lleva caja— el fondo de su familia.
 */

describe('el glifo de cada categoría (S25)', () => {
    it.each(WISH_CATEGORIES.map((meta) => [meta.key, meta.glyph] as const))(
        '%s pinta el icono %s de MaterialCommunityIcons',
        (key, glyph) => {
            render(<CategoryIcon category={key} />);

            // El mock del paquete pinta el **nombre** del glifo como texto: es lo que permite
            // afirmar qué icono se pidió sin cargar la fuente en node.
            expect(screen.getByText(glyph)).toBeInTheDocument();
        },
    );

    it('dibuja el trazo de su familia y el tamaño de la banda (36) por defecto', () => {
        render(<CategoryIcon category="books" testID="glifo" />);

        const glifo = screen.getByTestId('glifo');
        // §9.2: la banda de la tarjeta lleva el icono a 36 px.
        expect(glifo).toHaveStyle({ fontSize: '36px' });
        // El trazo de su familia (§9.1) lo pone el componente; su valor lo fija la lista.
        expect(categoryMeta('books').stroke).toBe('text-sand-ink');
    });

    it('acepta otro tamaño, que es lo que necesitan la fila (28) y el selector (23)', () => {
        render(<CategoryIcon category="tech" size={28} testID="glifo" />);
        expect(screen.getByTestId('glifo')).toHaveStyle({ fontSize: '28px' });
    });

    it('sin categoría, o con una que no es de las 12, se lee «Otro regalo»', () => {
        render(<CategoryIcon testID="sin-categoria" />);
        expect(screen.getByTestId('sin-categoria')).toHaveTextContent('gift');

        render(<CategoryIcon category="inventada" testID="categoria-rara" />);
        expect(screen.getByTestId('categoria-rara')).toHaveTextContent(
            categoryMeta('inventada').glyph,
        );
        expect(categoryMeta('inventada').name).toBe('Otro regalo');
    });

    it('el glifo se esconde al lector de pantalla: el nombre lo dice el texto de al lado (§9.2)', () => {
        render(<CategoryIcon category="home" testID="glifo" />);
        expect(screen.getByTestId('glifo')).toHaveAttribute('aria-hidden', 'true');
    });
});

describe('el tile de la categoría (§9.2)', () => {
    /**
     * Las clases del fichero, leídas del **AST**: NativeWind las compila, así que en el DOM no queda
     * `bg-sand` sino una clase atómica generada (el mismo motivo que en `__tests__/WishlistCard.test.tsx`).
     * El valor de cada familia lo fija `__tests__/wishlist/category.test.ts`; aquí se comprueba que
     * estas dos piezas lo **usan** en vez de inventarse un color.
     */
    function expresionesDeClase(): string[] {
        const fuente = readFileSync(
            path.resolve(process.cwd(), 'components/wishlist/CategoryIcon.tsx'),
            'utf8',
        );
        const file = ts.createSourceFile('CategoryIcon.tsx', fuente, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
        const encontradas: string[] = [];

        const visitar = (nodo: ts.Node): void => {
            if (ts.isJsxSelfClosingElement(nodo) || ts.isJsxOpeningElement(nodo)) {
                for (const atributo of nodo.attributes.properties) {
                    if (
                        ts.isJsxAttribute(atributo) &&
                        atributo.name.getText(file) === 'className' &&
                        atributo.initializer
                    ) {
                        encontradas.push(atributo.initializer.getText(file));
                    }
                }
            }
            ts.forEachChild(nodo, visitar);
        };

        visitar(file);
        return encontradas;
    }

    it('toma el fondo y el trazo de la familia de `categoryMeta`, no de un color suelto', () => {
        const clases = expresionesDeClase().join('\n');

        // El fondo del tile y el trazo del glifo salen de la única lista (T9b1).
        expect(clases).toContain('meta.background');
        expect(clases).toContain('meta.stroke');

        // Y su efecto: el tile de «Calzado» es de la familia C y el glifo lleva su trazo.
        render(<CategoryTile category="shoes" size={52} testID="tile" />);
        expect(categoryMeta('shoes').background).toBe('bg-sand');
        expect(categoryMeta('shoes').stroke).toBe('text-sand-ink');
        expect(screen.getByTestId('tile')).toBeInTheDocument();
        expect(screen.getByText('shoe-sneaker')).toBeInTheDocument();
    });

    it('los tamaños de §9.2: 56 del selector grande, 52 de la fila, 44 de «Otros deseos»', () => {
        const { rerender } = render(<CategoryTile category="tech" size={56} testID="tile" />);
        expect(screen.getByTestId('tile')).toHaveStyle({ width: '56px', height: '56px' });

        rerender(<CategoryTile category="tech" size={52} testID="tile" />);
        expect(screen.getByTestId('tile')).toHaveStyle({ width: '52px', height: '52px' });

        rerender(<CategoryTile category="tech" size={44} testID="tile" />);
        expect(screen.getByTestId('tile')).toHaveStyle({ width: '44px', height: '44px' });
    });

    it('el icono va dentro: su tamaño lo decide la pieza que lo pide', () => {
        render(<CategoryTile category="games" size={52} iconSize={28} testID="tile" />);
        expect(screen.getByText('dice-5')).toHaveStyle({ fontSize: '28px' });
    });
});

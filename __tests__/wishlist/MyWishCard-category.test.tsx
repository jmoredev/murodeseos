import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it } from 'vitest';
import { MyWishCard } from '@/components/wishlist/MyWishCard';
import { categoryMeta } from '@/lib/wishlist/category';
import type { GiftItem } from '@/components/WishlistCard';


/**
 * La banda de categoría de la tarjeta de Mi lista (T9b2 · S23, S24, S25 · `sistema-nuevo.md` §10.5).
 *
 * La franja de 64 px toma el **fondo de la familia** de la categoría y el icono de 36 px su
 * **trazo**; a la derecha, debajo del precio, va el **nombre** de la categoría. Sin el nombre, el
 * color y el dibujo serían el único portador del dato (§9.2). La foto sigue sin aparecer al listar
 * (S14): lo que cambia es el icono, no que haya imagen.
 */

function deseo(parcial: Partial<GiftItem> = {}): GiftItem {
    return {
        id: 'w1',
        title: 'Auriculares Sony WH-1000XM5',
        links: [],
        priority: 'medium',
        ...parcial,
    };
}

/** El `className` de la etiqueta cuyo `testID` contiene `testID`, leído del AST (NativeWind compila). */
function claseDeLaEtiqueta(fuente: string, testID: string): string {
    const file = ts.createSourceFile('MyWishCard.tsx', fuente, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const encontradas: string[] = [];

    const visitar = (nodo: ts.Node): void => {
        if (ts.isJsxSelfClosingElement(nodo) || ts.isJsxOpeningElement(nodo)) {
            const atributos = nodo.attributes.properties;
            const id = atributos.find(
                (a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(file) === 'testID',
            );
            const clase = atributos.find(
                (a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(file) === 'className',
            );

            if (id?.initializer && clase?.initializer && id.initializer.getText(file).includes(testID)) {
                encontradas.push(clase.initializer.getText(file));
            }
        }
        ts.forEachChild(nodo, visitar);
    };

    visitar(file);

    if (encontradas.length === 0) {
        throw new Error(`No hay ninguna etiqueta con un testID que contenga ${testID}`);
    }
    return encontradas.join(' ');
}

const FUENTE = () => readFileSync(path.resolve(process.cwd(), 'components/wishlist/MyWishCard.tsx'), 'utf8');

describe('la banda de la tarjeta dice la categoría (S24, S25)', () => {
    it('pinta el nombre de la categoría bajo el precio, con su testID', () => {
        render(<MyWishCard item={deseo({ category: 'tech', price: 349, currency: 'EUR' })} />);

        expect(screen.getByTestId('wish-card-category-w1')).toHaveTextContent('Tecnología');
        // El precio sigue donde estaba: la categoría va **debajo** (§10.5).
        expect(screen.getByTestId('wish-price-w1')).toHaveTextContent('349,00');
    });

    it('dibuja el icono de la categoría, no un regalo genérico', () => {
        render(<MyWishCard item={deseo({ category: 'shoes' })} />);

        // El testID de siempre (`wish-card-icon-<id>`) sigue ahí: lo fijan las pruebas de S14.
        expect(screen.getByTestId('wish-card-icon-w1')).toBeInTheDocument();
        expect(screen.getByText(categoryMeta('shoes').glyph)).toBeInTheDocument();
        expect(screen.queryByText('gift')).toBeNull();
    });

    it('sin categoría se lee «Otro regalo», con el regalo de siempre', () => {
        render(<MyWishCard item={deseo()} />);

        expect(screen.getByTestId('wish-card-category-w1')).toHaveTextContent('Otro regalo');
        expect(screen.getByText('gift')).toBeInTheDocument();
    });

    it('la franja toma el fondo de la familia de la categoría, no un color fijo', () => {
        // La clase se lee del AST porque NativeWind la compila: en el DOM queda una clase atómica.
        const clase = claseDeLaEtiqueta(FUENTE(), 'wish-card-band');

        // La franja es la caja de 64 px que contiene el icono: su fondo sale de `categoryMeta`.
        expect(clase).toContain('categoria.background');
        // Y `categoria` es la meta de la categoría del deseo, no un color elegido a mano.
        expect(FUENTE()).toContain('const categoria = categoryMeta(item.category);');
        // El icono de dentro, de la lista de siempre.
        render(<MyWishCard item={deseo({ category: 'tech' })} />);
        expect(screen.getByTestId('wish-card-icon-w1')).toBeInTheDocument();
    });

    it('la foto sigue sin pintarse al listar (S14), también con categoría', () => {
        const { container } = render(
            <MyWishCard item={deseo({ category: 'books', imageUrl: 'https://cdn.example/foto.jpg' })} />,
        );

        expect(container.querySelector('img')).toBeNull();
        expect(container.innerHTML).not.toContain('cdn.example/foto.jpg');
    });
});

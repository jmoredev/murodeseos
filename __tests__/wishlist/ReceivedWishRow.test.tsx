import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { ReceivedWishRow } from '@/components/wishlist/ReceivedWishRow';
import { categoryMeta } from '@/lib/wishlist/category';
import type { GiftItem } from '@/components/WishlistCard';


/**
 * La fila de Recibidos con su categoría (T9b2 · S24, S25 · artboard `05`, `.ml-rec`).
 *
 * El tile de 52 px deja de ser un regalo genérico: toma el **fondo de la familia** de la categoría y
 * su icono de 28 px, y el nombre de la categoría se escribe bajo el título (`.ml-rec-meta`). La
 * fecha y las dos acciones de T9a2 no cambian.
 */

function recibido(parcial: Partial<GiftItem> = {}): GiftItem {
    return {
        id: 'r1',
        title: 'Libro «El infinito en un junco»',
        links: [],
        priority: 'medium',
        receivedAt: '2026-11-26T09:41:00.000Z',
        ...parcial,
    };
}

function pintar(parcial: Partial<GiftItem> = {}) {
    const onAskAgain = vi.fn();
    const onDelete = vi.fn();
    render(
        <ReceivedWishRow
            item={recibido(parcial)}
            today={new Date(2026, 10, 26)}
            onAskAgain={onAskAgain}
            onDelete={onDelete}
        />,
    );
    return { onAskAgain, onDelete };
}

describe('la fila de Recibidos dice la categoría (S24, S25)', () => {
    it('pinta el nombre de la categoría bajo el título', () => {
        pintar({ category: 'books' });

        expect(screen.getByTestId('wish-received-category-r1')).toHaveTextContent('Libros');
    });

    it('el tile lleva el icono de la categoría, no el regalo genérico', () => {
        pintar({ category: 'music' });

        const tile = screen.getByTestId('wish-received-icon-r1');
        expect(tile).toBeInTheDocument();
        expect(screen.getByText(categoryMeta('music').glyph)).toBeInTheDocument();
        expect(screen.queryByText('gift')).toBeNull();
    });

    it('sin categoría se lee «Otro regalo», con el regalo de siempre', () => {
        pintar();

        expect(screen.getByTestId('wish-received-category-r1')).toHaveTextContent('Otro regalo');
        expect(screen.getByText('gift')).toBeInTheDocument();
    });

    it('conserva la fecha y las dos acciones de T9a2', () => {
        const { onAskAgain, onDelete } = pintar({ category: 'books' });

        expect(screen.getByTestId('wish-received-date-r1')).toHaveTextContent('Recibido el 26 de noviembre');

        fireEvent.click(screen.getByTestId('wish-ask-again-r1'));
        expect(onAskAgain).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }));

        fireEvent.click(screen.getByTestId('wish-delete-forever-r1'));
        expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }));
    });
});

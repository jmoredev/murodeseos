import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it } from 'vitest';
import { MyWishCard } from '@/components/wishlist/MyWishCard';

/**
 * S14 (L15): la foto del producto se sigue guardando, pero **no se pinta al listar**: la tarjeta
 * de Mi lista lleva siempre el icono (el de su categoría cuando llegue T9). La foto se ve dentro,
 * en el detalle y en el formulario.
 */
describe('MyWishCard · la foto no aparece en la lista (S14)', () => {
    it('con foto guardada pinta el icono y ninguna imagen', () => {
        const { container } = render(
            <MyWishCard
                item={{
                    id: 'w1',
                    title: 'Auriculares',
                    links: [],
                    priority: 'medium',
                    imageUrl: 'https://cdn.example/foto.jpg',
                }}
            />,
        );

        expect(screen.getByTestId('wish-card-icon-w1')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('cdn.example/foto.jpg');
        expect(container.querySelector('img')).toBeNull();
    });

    it('sin foto pinta el mismo icono', () => {
        render(<MyWishCard item={{ id: 'w2', title: 'Libro', links: [], priority: 'low' }} />);
        expect(screen.getByTestId('wish-card-icon-w2')).toBeInTheDocument();
    });
});

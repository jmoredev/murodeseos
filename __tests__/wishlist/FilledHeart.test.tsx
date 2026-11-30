import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { MyWishCard } from '@/components/wishlist/MyWishCard';
import type { Priority } from '@/components/WishlistCard';

/**
 * La ilusión se dice con corazones **rellenos** y vacíos (artboard 05, `.hearts`): Feather sólo trae
 * el contorno, así que los llenos se dibujan y los vacíos siguen siendo el contorno en gris.
 */
function pintar(priority: Priority) {
    render(<MyWishCard item={{ id: `w-${priority}`, title: 'Deseo', links: [], priority }} />);
    return {
        llenos: screen.queryAllByTestId('wish-heart-filled').length,
        vacios: screen.queryAllByTestId('wish-heart-empty').length,
    };
}

describe('corazones de ilusión rellenos', () => {
    it.each([
        ['low', 1, 2],
        ['medium', 2, 1],
        ['high', 3, 0],
    ] as const)('%s pinta %i rellenos y %i vacíos', (priority, llenos, vacios) => {
        expect(pintar(priority)).toEqual({ llenos, vacios });
    });

    it('el corazón relleno es una forma de tres piezas pintada con el color primario', () => {
        pintar('high');
        const corazon = screen.getAllByTestId('wish-heart-filled')[0];
        expect(corazon.querySelectorAll('[data-testid="wish-heart-part"]')).toHaveLength(3);
        // En jsdom NativeWind no lleva la clase al DOM: el color se fija en el fuente, como hacen
        // los guardianes del repo.
        const fuente = readFileSync(path.join(process.cwd(), 'components/wishlist/FilledHeart.tsx'), 'utf8');
        expect(fuente).toMatch(/className = 'bg-primary'/);
    });
});

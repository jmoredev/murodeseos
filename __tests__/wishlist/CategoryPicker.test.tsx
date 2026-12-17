import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { CategoryPicker } from '@/components/wishlist/CategoryPicker';
import { WISH_CATEGORIES } from '@/lib/wishlist/category';


/**
 * La hoja de las 12 categorías (T9b2 · S24, S25 · artboard `02`, «Al tocar «Cambiar» se abren las
 * 12 categorías como opciones grandes»).
 *
 * Lo que se fija: las doce, con su nombre escrito (el color y el dibujo no van solos, §9.2), en una
 * lista de radios de verdad —`role="radiogroup"` y cada opción `role="radio"` con su
 * `aria-checked`—, la de ahora marcada, y que elegir cierra y devuelve la clave, no el nombre.
 */

function abrir(parcial: Partial<React.ComponentProps<typeof CategoryPicker>> = {}) {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<CategoryPicker visible value="tech" onClose={onClose} onSelect={onSelect} {...parcial} />);
    return { onSelect, onClose };
}

describe('las 12 categorías como opciones grandes (S25)', () => {
    it('están todas, con su nombre y su clave en el testID', () => {
        abrir();

        for (const meta of WISH_CATEGORIES) {
            expect(screen.getByTestId(`wish-category-option-${meta.key}`)).toBeInTheDocument();
            expect(screen.getByTestId(`wish-category-option-${meta.key}`)).toHaveTextContent(meta.name);
        }
    });

    it('es una lista de radios: el grupo tiene nombre y cada opción dice si está elegida', () => {
        abrir();

        expect(screen.getByRole('radiogroup', { name: 'Categoría del deseo' })).toBeInTheDocument();

        // La de ahora (Tecnología) marcada; las demás, no.
        expect(screen.getByTestId('wish-category-option-tech')).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByTestId('wish-category-option-books')).toHaveAttribute('aria-checked', 'false');
        expect(screen.getAllByRole('radio')).toHaveLength(WISH_CATEGORIES.length);
    });

    it('elegir devuelve la clave guardada de la categoría y cierra', () => {
        const { onSelect, onClose } = abrir();

        fireEvent.click(screen.getByTestId('wish-category-option-home'));

        expect(onSelect).toHaveBeenCalledWith('home');
        expect(onClose).toHaveBeenCalled();
    });

    it('sin categoría elegida se marca «Otro regalo», que es lo que se guarda por defecto', () => {
        abrir({ value: null });

        expect(screen.getByTestId('wish-category-option-other')).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByTestId('wish-category-option-tech')).toHaveAttribute('aria-checked', 'false');
    });

    it('se cierra con su botón y con «Cerrar» sin elegir nada', () => {
        const { onSelect, onClose } = abrir();

        fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
        expect(onClose).toHaveBeenCalled();
        expect(onSelect).not.toHaveBeenCalled();

        // El título de la hoja: la hoja no es un misterio de opciones sueltas.
        expect(screen.getByText('Elige la categoría')).toBeInTheDocument();
    });
});

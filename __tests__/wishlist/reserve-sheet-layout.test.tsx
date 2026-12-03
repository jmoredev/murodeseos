import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { ReserveConfirmSheet, reserveSheetActionClassName } from '@/components/wishlist/ReserveConfirmSheet';

/**
 * R3-001: el ancho de los dos botones de la hoja «¿Lo regalas tú?» (08 · P2, T5b · S4, S7, S16).
 *
 * El fallo: en el **diálogo de escritorio** los dos botones comparten una fila y los dos seguían
 * pidiendo el ancho completo (`w-full`). Dentro de un `flex-row`, eso es pedir más que la fila, y en
 * React Native el `flexShrink` por defecto es `0`: «Ahora no» se salía de la caja y se montaba
 * sobre «Sí, lo regalo yo». En la hoja del móvil, en cambio, van uno debajo del otro y `w-full` es
 * exactamente lo que se quiere.
 *
 * jsdom **no calcula geometría** (no hay layout, así que `getBoundingClientRect` devuelve ceros),
 * de modo que aquí se fija la regla de estilo donde vive —la clase que se pinta en cada forma,
 * igual que hace `__tests__/WishlistCard.test.tsx`— y el tamaño real de las dos cajas se mide en el
 * navegador: `e2e/responsive-wishlist.spec.ts` a 1 280 px comprueba que las dos caben dentro del
 * diálogo y no se solapan.
 */
describe('ReserveConfirmSheet · ancho de los botones (R3-001)', () => {
    it('en el diálogo de escritorio no piden el ancho de la fila', () => {
        const clases = reserveSheetActionClassName(true);

        expect(clases).not.toContain('w-full');
        // Tampoco por la puerta de atrás: `flex-1` o `self-stretch` piden lo mismo que `w-full`.
        expect(clases).not.toContain('flex-1');
        expect(clases).not.toContain('self-stretch');
        // Se ajustan a su texto con su propio relleno, como los botones de `ConfirmModal`.
        expect(clases).toContain('px-5');
    });

    it('en la hoja del móvil siguen ocupando la fila entera, uno debajo del otro', () => {
        const clases = reserveSheetActionClassName(false);

        expect(clases).toContain('w-full');
    });

    it('las dos formas pintan los dos botones dentro de su caja', () => {
        for (const ancho of [1280, 390]) {
            Object.defineProperty(window, 'innerWidth', { configurable: true, value: ancho });
            const { unmount } = render(
                <ReserveConfirmSheet
                    visible
                    wish={{ title: 'Cafetera', detail: '34,95 €' }}
                    onClose={vi.fn()}
                    onConfirm={vi.fn()}
                />,
            );

            const caja = screen.getByTestId('reserve-sheet');
            expect(caja).toContainElement(screen.getByTestId('reserve-sheet-confirm'));
            expect(caja).toContainElement(screen.getByTestId('reserve-sheet-cancel'));

            unmount();
        }
    });
});

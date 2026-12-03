import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReserveConfirmSheet } from '@/components/wishlist/ReserveConfirmSheet';

/**
 * La hoja «¿Lo regalas tú?» (08 · P2, T5b · S4, S7, S16).
 *
 * Es la confirmación de reservar, y por eso es una pieza **aparte** de `ConfirmModal`: la forma se
 * parece (hoja en móvil, diálogo en escritorio) pero el contenido no —lleva la línea del deseo con
 * su precio— y tiene que cerrarse con el gesto de atrás, que `ConfirmModal` no atiende.
 *
 * Lo que se fija aquí: el texto del artboard, que **cancelar no reserva**, que el gesto de atrás
 * cierra la hoja, que no se puede confirmar dos veces mientras la reserva está en vuelo y que en
 * móvil es hoja y en escritorio diálogo.
 */

const WISH = { title: 'Cafetera italiana Bialetti 6 tazas', detail: '34,95 €' };

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function fijarAncho(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

function abrir(props: Partial<React.ComponentProps<typeof ReserveConfirmSheet>> = {}) {
    return render(
        <ReserveConfirmSheet
            visible
            wish={WISH}
            onClose={vi.fn()}
            onConfirm={vi.fn()}
            {...props}
        />,
    );
}

/** Lo que hace el navegador con un gesto de atrás: consume la entrada de la cima y avisa. */
function gestoDeAtras() {
    act(() => {
        window.history.replaceState(null, '');
        window.dispatchEvent(new PopStateEvent('popstate'));
    });
}

beforeEach(() => {
    fijarAncho(390);
    window.history.replaceState(null, '');
});

afterEach(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

describe('la hoja «¿Lo regalas tú?»', () => {
    it('dice el título, el deseo con su precio, por qué se confirma y sus dos botones', () => {
        abrir();

        expect(screen.getByTestId('reserve-sheet')).toBeInTheDocument();
        expect(screen.getByText('¿Lo regalas tú?')).toBeInTheDocument();
        expect(screen.getByText(WISH.title)).toBeInTheDocument();
        expect(screen.getByText('34,95 €')).toBeInTheDocument();
        expect(
            screen.getByText(
                'El resto del grupo lo verá como reservado y nadie lo repetirá. Si cambias de idea, podrás dejarlo libre cuando quieras.',
            ),
        ).toBeInTheDocument();
        expect(screen.getByTestId('reserve-sheet-confirm')).toHaveTextContent('Sí, lo regalo yo');
        expect(screen.getByTestId('reserve-sheet-cancel')).toHaveTextContent('Ahora no');
    });

    it('cerrada no pinta nada', () => {
        abrir({ visible: false });

        expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument();
    });

    it('confirmar reserva una sola vez', () => {
        const confirmar = vi.fn();
        abrir({ onConfirm: confirmar });

        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));

        expect(confirmar).toHaveBeenCalledTimes(1);
    });

    it('«Ahora no» cierra sin reservar', () => {
        const confirmar = vi.fn();
        const cerrar = vi.fn();
        abrir({ onConfirm: confirmar, onClose: cerrar });

        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));

        expect(cerrar).toHaveBeenCalledTimes(1);
        expect(confirmar).not.toHaveBeenCalled();
    });

    it('mientras la reserva está en vuelo no se puede confirmar otra vez', () => {
        const confirmar = vi.fn();
        const { rerender } = abrir({ onConfirm: confirmar });

        rerender(
            <ReserveConfirmSheet visible wish={WISH} busy onClose={vi.fn()} onConfirm={confirmar} />,
        );
        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));

        // Una carrera de dos reservas no se arregla reintentando: se pide una sola vez.
        expect(confirmar).not.toHaveBeenCalled();
    });

    it('el gesto de atrás la cierra', () => {
        const cerrar = vi.fn();
        abrir({ onClose: cerrar });

        gestoDeAtras();

        expect(cerrar).toHaveBeenCalledTimes(1);
    });

    it('Escape también la cierra', () => {
        const cerrar = vi.fn();
        abrir({ onClose: cerrar });

        fireEvent.keyDown(window, { key: 'Escape' });

        expect(cerrar).toHaveBeenCalledTimes(1);
    });

    it('en móvil es una hoja con asa; en escritorio, un diálogo sin asa', () => {
        const { unmount } = abrir();

        expect(screen.getByTestId('reserve-sheet-handle')).toBeInTheDocument();
        unmount();

        fijarAncho(1280);
        abrir();

        expect(screen.queryByTestId('reserve-sheet-handle')).not.toBeInTheDocument();
        expect(screen.getByTestId('reserve-sheet')).toBeInTheDocument();
        expect(screen.getByText('¿Lo regalas tú?')).toBeInTheDocument();
    });
});

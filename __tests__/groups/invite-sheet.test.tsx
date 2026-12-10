import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGroupInvite } from '@/components/groups/invite/useGroupInvite';

// El compartir es **el de verdad**: la hoja no inventa mensajes, reusa `shareGroup`
// (`lib/group-utils.ts`). Así lo que se mide es el texto y el enlace que salen de la app.
vi.unmock('@/lib/group-utils');

/**
 * La hoja «Invita a alguien» (04 · D y la pestaña, T7e · S4, S7, S18).
 *
 * Lo que se ancla aquí es lo que el tramo promete, a través de la interfaz: las palabras del
 * artboard —«Invita a alguien», «Comparte el enlace o el código. Quien no tenga cuenta entra
 * igual.», «Código de «Familia Martín»», «Copiar enlace», «Copiar código»—, que el enlace y el
 * código llegan de verdad al portapapeles con su confirmación, que un navegador que no deja copiar
 * se cuenta con palabras y no cierra la hoja, y que la hoja se cierra por donde se cierra siempre
 * (la ✕ del marco de T7d).
 *
 * Se prueba a través de `useGroupInvite`, que es **el mismo** código detrás de la ficha y de la
 * pestaña (S18: «hoja común con la pestaña»): quien lo monta sólo abre la hoja con el grupo que ya
 * sabe, sin preguntar nada (04 · nota 4).
 */

const GRUPO = { id: 'K7P2QX', name: 'Familia Martín', code: 'K7P2QX' };

/** El banco: un disparador y las hojas del gancho, como lo montan la ficha y la pestaña. */
function Banco({ grupo = GRUPO }: { grupo?: typeof GRUPO }) {
    const { open, sheets } = useGroupInvite();

    return (
        <>
            <button type="button" onClick={() => open(grupo)}>
                abrir
            </button>
            {sheets}
        </>
    );
}

function abrirLaHoja(grupo = GRUPO) {
    render(<Banco grupo={grupo} />);
    fireEvent.click(screen.getByText('abrir'));
}

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

/** Un navegador sin Web Share API (el de escritorio, y el de la mayoría de los Firefox). */
function sinCompartirDelSistema() {
    // Asignación y no `defineProperty`: `vitest.setup.ts` deja `share` escribible pero no
    // configurable, así que redefinirla lanzaría.
    (navigator as unknown as { share?: unknown }).share = undefined;
}

beforeEach(() => {
    vi.clearAllMocks();
    anchoDeVentana(390);
});

afterEach(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
    // `vitest.setup.ts` deja `navigator.share` como una función: se repone para no dejar el
    // navegador de una prueba en la siguiente.
    (navigator as unknown as { share?: unknown }).share = vi.fn();
});

describe('las palabras y la forma (04 · D)', () => {
    it('no pinta nada hasta que se abre', () => {
        render(<Banco />);

        expect(screen.queryByTestId('group-invite-sheet')).toBeNull();
    });

    it('lleva el título, la frase, el código del grupo y los dos botones', () => {
        abrirLaHoja();

        expect(screen.getByTestId('group-invite-sheet')).toHaveAttribute('aria-label', 'Invita a alguien');
        expect(screen.getByText('Invita a alguien')).toBeInTheDocument();
        expect(
            screen.getByText('Comparte el enlace o el código. Quien no tenga cuenta entra igual.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Código de «Familia Martín»')).toBeInTheDocument();
        expect(screen.getByLabelText('Código de «Familia Martín»')).toHaveValue('K7P2QX');
        expect(screen.getByLabelText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByLabelText('Copiar código')).toBeInTheDocument();
    });

    it('el código no se puede escribir: es el del grupo, no un campo de alta', () => {
        abrirLaHoja();

        const campo = screen.getByLabelText('Código de «Familia Martín»');

        expect(campo).toHaveAttribute('readonly');
    });

    it('«Cerrar» la cierra', () => {
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Cerrar'));

        expect(screen.queryByTestId('group-invite-sheet')).toBeNull();
    });
});

describe('copiar', () => {
    it('«Copiar enlace» copia el enlace de invitación del grupo y lo confirma', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Copiar enlace'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith(expect.stringContaining('/groups/join?code=K7P2QX'));
        });
        expect(await screen.findByText('Enlace copiado al portapapeles')).toBeInTheDocument();
        // La hoja sigue abierta: el código está a un toque, sin volver a abrirla.
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();
    });

    it('«Copiar código» copia el código del grupo y lo confirma', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Copiar código'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith('K7P2QX');
        });
        expect(await screen.findByText('Código copiado al portapapeles')).toBeInTheDocument();
    });

    it('si el navegador no deja copiar, lo dice y la hoja sigue ahí', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(navigator.clipboard.writeText).mockRejectedValue(new Error('permiso denegado'));
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Copiar código'));

        expect(await screen.findByText('No se ha podido copiar. Copia el código a mano.')).toBeInTheDocument();
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();

        error.mockRestore();
    });
});

describe('«Compartir…» con el sistema (L64)', () => {
    it('en el móvil y con compartir del sistema ofrece el tercer botón', () => {
        abrirLaHoja();

        expect(screen.getByLabelText('Compartir…')).toBeInTheDocument();
        // Las dos copias del artboard siguen ahí: el tercer botón se suma, no sustituye.
        expect(screen.getByLabelText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByLabelText('Copiar código')).toBeInTheDocument();
    });

    it('sin compartir del sistema no aparece, y las dos copias siguen estando', () => {
        sinCompartirDelSistema();
        abrirLaHoja();

        expect(screen.queryByLabelText('Compartir…')).toBeNull();
        expect(screen.getByLabelText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByLabelText('Copiar código')).toBeInTheDocument();
    });

    it('en escritorio no aparece, aunque el navegador sepa compartir (04 · D)', () => {
        anchoDeVentana(1280);
        abrirLaHoja();

        expect(screen.queryByLabelText('Compartir…')).toBeNull();
    });

    it('abre el compartir del sistema con el nombre y el código del grupo, y no cierra la hoja', async () => {
        const compartir = vi.mocked(navigator.share);
        compartir.mockResolvedValue(undefined);
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        await waitFor(() => {
            expect(compartir).toHaveBeenCalledWith({
                title: 'Únete a Familia Martín',
                text: expect.stringContaining('/groups/join?code=K7P2QX'),
            });
        });
        // La invitación que se comparte lleva también el código escrito, no sólo el enlace.
        expect(compartir.mock.calls[0]?.[0]).toMatchObject({ text: expect.stringContaining('K7P2QX') });
        // La hoja sigue abierta, como al copiar.
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();
    });

    it('si la persona cierra la hoja del sistema no se dice nada (AbortError)', async () => {
        const compartir = vi.mocked(navigator.share);
        compartir.mockRejectedValue(new DOMException('La persona ha cerrado la hoja', 'AbortError'));
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        await waitFor(() => {
            expect(compartir).toHaveBeenCalledTimes(1);
        });
        expect(screen.queryByText(/No se ha podido compartir/)).toBeNull();
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();
    });

    it('si el compartir falla de verdad, lo dice con palabras', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(navigator.share).mockRejectedValue(new Error('sin permiso'));
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        expect(
            await screen.findByText('No se ha podido compartir. Copia el enlace o el código.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();

        error.mockRestore();
    });
});

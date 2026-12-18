import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGroupInvite } from '@/components/groups/invite/useGroupInvite';
import { InviteSheet } from '@/components/groups/invite/InviteSheet';
import { supabase } from '@/lib/supabase';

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

    it('si el compartir falla de verdad, lo cuenta como fallo y no como copia (R2-001)', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const escribir = vi.mocked(navigator.clipboard.writeText);
        vi.mocked(navigator.share).mockRejectedValue(new Error('sin permiso'));
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        expect(
            await screen.findByText('No se ha podido compartir. Copia el enlace o el código.'),
        ).toBeInTheDocument();
        // Un fallo al compartir no es una copia: no se confirma nada en el portapapeles (R2-001).
        expect(screen.queryByText('Enlace copiado al portapapeles')).toBeNull();
        expect(escribir).not.toHaveBeenCalled();
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();

        error.mockRestore();
    });

    it('si cae al portapapeles, lo dice con «Enlace copiado» y no con el fallo (R2-002)', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);
        abrirLaHoja();
        // La ventana en la que el botón ya está pintado y el dispositivo deja de saber compartir
        // (el botón sólo se pinta donde `navigator.share` es una función, `canShareNatively`):
        // `shareGroup` vuelve a preguntarlo al pulsar y cae al portapapeles, y eso es una copia.
        sinCompartirDelSistema();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        expect(await screen.findByText('Enlace copiado al portapapeles')).toBeInTheDocument();
        expect(escribir).toHaveBeenCalledWith(expect.stringContaining('/groups/join?code=K7P2QX'));
        expect(screen.queryByText(/No se ha podido compartir/)).toBeNull();
        expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument();
    });
});

describe('una copia y un fallo no van por el mismo canal (R2-001)', () => {
    /**
     * La hoja montada a mano, con los dos avisos espiados: es la forma de ver **por dónde** sale
     * cada mensaje, que es justo lo que R2-001 separa. A los ojos de la persona los dos siguen
     * siendo brindis (`useGroupInvite` pasa el mismo `showToast` a los dos), pero un fallo al
     * compartir no puede llegar por el canal de la copia.
     */
    function hojaConDosAvisos() {
        const copiada = vi.fn();
        const fallo = vi.fn();
        render(
            <InviteSheet
                visible
                target={GRUPO}
                onClose={vi.fn()}
                onCopied={copiada}
                onShareFailed={fallo}
            />,
        );

        return { copiada, fallo };
    }

    it('un fallo al compartir avisa por el canal del fallo y no por el de la copia', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(navigator.share).mockRejectedValue(new Error('sin permiso'));
        const { copiada, fallo } = hojaConDosAvisos();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        await waitFor(() => {
            expect(fallo).toHaveBeenCalledWith('No se ha podido compartir. Copia el enlace o el código.');
        });
        expect(copiada).not.toHaveBeenCalled();

        error.mockRestore();
    });

    it('copiar el enlace avisa por el canal de la copia y no por el del fallo', async () => {
        vi.mocked(navigator.clipboard.writeText).mockResolvedValue(undefined);
        const { copiada, fallo } = hojaConDosAvisos();

        fireEvent.click(screen.getByLabelText('Copiar enlace'));

        await waitFor(() => {
            expect(copiada).toHaveBeenCalledWith('Enlace copiado al portapapeles');
        });
        expect(fallo).not.toHaveBeenCalled();
    });
});


describe('el enlace de la hoja lleva de=<invite_tag> (L117, T10b2)', () => {
    function conEtiqueta(tag: string | null) {
        if (!tag) {
            vi.mocked(supabase.auth.getUser).mockRejectedValue(new Error('sin sesión'));
            return;
        }

        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: { id: 'yo' } },
            error: null,
        } as never);
        const maybeSingle = vi.fn().mockResolvedValue({ data: { invite_tag: tag }, error: null });
        const segundoEq = vi.fn(() => ({ maybeSingle }));
        const primerEq = vi.fn(() => ({ eq: segundoEq }));
        const select = vi.fn(() => ({ eq: primerEq }));
        vi.mocked(supabase.from).mockImplementationOnce(() => ({ select }) as never);
    }

    it('«Copiar enlace» añade de cuando la etiqueta se lee y «Copiar código» sigue siendo sólo el código', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);
        conEtiqueta('etiqueta123');
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Copiar enlace'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith(
                expect.stringContaining('/groups/join?code=K7P2QX&de=etiqueta123'),
            );
        });

        escribir.mockClear();
        conEtiqueta('etiqueta123');
        fireEvent.click(screen.getByLabelText('Copiar código'));

        await waitFor(() => expect(escribir).toHaveBeenCalledWith('K7P2QX'));
    });

    it('«Compartir…» reparte el enlace con de cuando la etiqueta se lee', async () => {
        const compartir = vi.mocked(navigator.share);
        compartir.mockResolvedValue(undefined);
        conEtiqueta('etiqueta123');
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Compartir…'));

        await waitFor(() => {
            expect(compartir).toHaveBeenCalledWith({
                title: 'Únete a Familia Martín',
                text: expect.stringContaining('/groups/join?code=K7P2QX&de=etiqueta123'),
            });
        });
    });

    it('si la etiqueta no se puede leer comparte igual sin de y sin bloquear', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);
        conEtiqueta(null);
        abrirLaHoja();

        fireEvent.click(screen.getByLabelText('Copiar enlace'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith(expect.stringContaining('/groups/join?code=K7P2QX'));
        });
        expect(escribir.mock.calls[0]?.[0]).not.toContain('&de=');
        expect(await screen.findByText('Enlace copiado al portapapeles')).toBeInTheDocument();
    });
});

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InviteCard } from '@/components/groups/page/InviteCard';

/**
 * La tarjeta «Invita a alguien» de escritorio (T7b) reparte el mismo enlace que la hoja común:
 * con `de=<invite_tag>` de quien comparte cuando se conoce (T10b2 · S26, L117), y el de siempre
 * cuando no se pudo leer. «Copiar código» sigue copiando sólo el código.
 */

const readInviteTagMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/groups/invite-tag', () => ({ readInviteTag: readInviteTagMock }));

const writeText = vi.fn();

beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    readInviteTagMock.mockReset();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

afterEach(() => {
    vi.clearAllMocks();
});

describe('InviteCard · el enlace lleva la etiqueta de quien invita (T10b2)', () => {
    it('«Copiar enlace» copia el enlace con de=<invite_tag> de tu membresía', async () => {
        readInviteTagMock.mockResolvedValue('a1b2c3');
        render(<InviteCard groupName="Familia Martín" code="K7P2QX" onCopied={vi.fn()} />);

        await waitFor(() => expect(readInviteTagMock).toHaveBeenCalledWith('K7P2QX'));
        await waitFor(() => {
            fireEvent.click(screen.getByTestId('grupo-copiar-enlace'));
            expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/\/groups\/join\?code=K7P2QX&de=a1b2c3$/));
        });
    });

    it('sin etiqueta copia el enlace de siempre y «Copiar código» copia sólo el código', async () => {
        readInviteTagMock.mockResolvedValue(null);
        render(<InviteCard groupName="Familia Martín" code="K7P2QX" onCopied={vi.fn()} />);

        await waitFor(() => expect(readInviteTagMock).toHaveBeenCalled());
        fireEvent.click(screen.getByTestId('grupo-copiar-enlace'));
        await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/\/groups\/join\?code=K7P2QX$/)));

        fireEvent.click(screen.getByTestId('grupo-copiar-codigo'));
        await waitFor(() => expect(writeText).toHaveBeenLastCalledWith('K7P2QX'));
    });

    it('con el grupo de ejemplo del tour no lee la etiqueta ni copia nada', async () => {
        render(<InviteCard groupName="Grupo de ejemplo" code="DEMO01" onCopied={vi.fn()} demo />);

        fireEvent.click(screen.getByTestId('grupo-copiar-enlace'));
        await new Promise((r) => setTimeout(r, 20));
        expect(readInviteTagMock).not.toHaveBeenCalled();
        expect(writeText).not.toHaveBeenCalled();
    });
});

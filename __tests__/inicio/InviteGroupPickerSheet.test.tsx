import React, { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InviteGroupPickerSheet, type InviteGroupOption } from '@/components/groups/invite/InviteGroupPickerSheet';
import { supabase } from '@/lib/supabase';

/**
 * La hoja «Invitar a alguien» de Inicio (02 · pantalla 2b · T10a · S18, S26).
 *
 * Reusa las piezas de T7e: pregunta «¿A qué grupo quieres invitar?», deja elegir el grupo con su
 * marca «Elegido» (no sólo color) y «Compartir invitación» abre la hoja común con ese grupo, con su
 * código. Con un solo grupo viene ya marcado; con varios hay que elegir.
 */

const GRUPOS: InviteGroupOption[] = [
    { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸', memberCount: 6 },
    { id: 'UNI88A', name: 'Amigos de la Uni', icon: '📚', memberCount: 8 },
];

function Banco({ groups }: { groups: readonly InviteGroupOption[] }) {
    const [visible, setVisible] = useState(true);

    return <InviteGroupPickerSheet visible={visible} groups={groups} onClose={() => setVisible(false)} />;
}

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
});

afterEach(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

describe('Invitar a alguien desde Inicio · elegir grupo', () => {
    it('pregunta a qué grupo invitar y, con uno solo, viene ya elegido y listo para compartir', async () => {
        render(<Banco groups={[GRUPOS[0]]} />);

        const hoja = await screen.findByTestId('invite-group-picker');
        expect(within(hoja).getByText('Invitar a alguien')).toBeInTheDocument();
        expect(within(hoja).getByText('¿A qué grupo quieres invitar?')).toBeInTheDocument();

        const opcion = within(hoja).getByRole('radio', { name: /Familia Martín/ });
        expect(opcion).toHaveAttribute('aria-checked', 'true');
        expect(within(opcion).getByText('Elegido')).toBeInTheDocument();
        expect(within(hoja).getByRole('button', { name: 'Compartir invitación' })).not.toHaveAttribute('aria-disabled', 'true');

        fireEvent.click(within(hoja).getByRole('button', { name: 'Compartir invitación' }));

        // La hoja común de T7e se abre con el grupo elegido y su código.
        const comun = await screen.findByTestId('group-invite-sheet');
        expect(within(comun).getByLabelText('Código de «Familia Martín»')).toHaveValue('K7P2QX');
        expect(screen.queryByTestId('invite-group-picker')).toBeNull();
    });

    it('con varios grupos no preselecciona: hay que elegir, y «Copiar código» copia el del elegido', async () => {
        render(<Banco groups={GRUPOS} />);

        const hoja = await screen.findByTestId('invite-group-picker');
        const primera = within(hoja).getByRole('radio', { name: /Familia Martín/ });
        const segunda = within(hoja).getByRole('radio', { name: /Amigos de la Uni/ });

        expect(primera).toHaveAttribute('aria-checked', 'false');
        expect(segunda).toHaveAttribute('aria-checked', 'false');
        expect(within(hoja).getByRole('button', { name: 'Compartir invitación' })).toHaveAttribute('aria-disabled', 'true');
        expect(within(hoja).getByRole('button', { name: 'Copiar código' })).toHaveAttribute('aria-disabled', 'true');

        fireEvent.click(segunda);

        expect(segunda).toHaveAttribute('aria-checked', 'true');
        expect(within(segunda).getByText('Elegido')).toBeInTheDocument();
        expect(within(hoja).getByText(/UNI88A/)).toBeInTheDocument();

        fireEvent.click(within(hoja).getByRole('button', { name: 'Copiar código' }));

        await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('UNI88A'));
        expect(await screen.findByText('Código copiado al portapapeles')).toBeInTheDocument();
    });
});


describe('Invitar desde Inicio · el enlace compartido lleva de (T10b2)', () => {
    it('la hoja común lee la etiqueta del miembro para el enlace y «Copiar código» sigue siendo sólo el código', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: { id: 'yo' } },
            error: null,
        } as never);
        const maybeSingle = vi.fn().mockResolvedValue({ data: { invite_tag: 'etiqueta123' }, error: null });
        const segundoEq = vi.fn(() => ({ maybeSingle }));
        const primerEq = vi.fn(() => ({ eq: segundoEq }));
        const select = vi.fn(() => ({ eq: primerEq }));
        vi.mocked(supabase.from).mockImplementationOnce(() => ({ select }) as never);
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);

        render(<Banco groups={[GRUPOS[0]]} />);
        const hoja = await screen.findByTestId('invite-group-picker');
        fireEvent.click(within(hoja).getByRole('button', { name: 'Compartir invitación' }));

        const comun = await screen.findByTestId('group-invite-sheet');
        fireEvent.click(within(comun).getByLabelText('Copiar enlace'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith(
                expect.stringContaining('/groups/join?code=K7P2QX&de=etiqueta123'),
            );
        });
    });
});

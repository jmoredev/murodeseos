import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import LoginPage from '@/app/(auth)/login/index';
import SignupPage from '@/app/(auth)/signup/index';
import ResetPasswordPage from '@/app/(auth)/reset-password/index';
import { supabase } from '@/lib/supabase';
import { vi, describe, it, expect, beforeEach } from 'vitest';

const session = { access_token: 'token-de-recuperacion' } as any;

/**
 * Cada campo de contraseña de la app, con la pantalla que lo renderiza y la
 * forma del control que lo descubre: el «Mostrar» de texto en el acceso, el
 * alta y la contraseña nueva (`11-acceso.html · .ac-show`).
 */
const CAMPOS = [
    { pantalla: 'login', testID: 'password-input', control: 'text', pagina: () => <LoginPage /> },
    { pantalla: 'alta', testID: 'password-input', control: 'text', pagina: () => <SignupPage /> },
    {
        pantalla: 'recuperación',
        testID: 'new-password-input',
        control: 'text',
        pagina: () => <ResetPasswordPage />,
    },
];

describe('contraseñas: el control muestra lo que se escribe', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session }, error: null } as any);
    });

    for (const campo of CAMPOS) {
        it(`${campo.pantalla} · ${campo.testID}: oculta por defecto y alterna`, async () => {
            render(campo.pagina());

            const input = await screen.findByTestId(campo.testID);
            expect(input).toHaveAttribute('type', 'password');

            const control = screen.getByTestId(`${campo.testID}-toggle`);
            expect(control).toHaveAttribute('aria-label', 'Mostrar contraseña');

            // react-native-web quita el atributo `type` cuando el campo deja de
            // ser `password`: el navegador asume texto por defecto.
            fireEvent.click(control);
            expect(input).not.toHaveAttribute('type', 'password');
            expect(control).toHaveAttribute('aria-label', 'Ocultar contraseña');

            fireEvent.click(control);
            expect(input).toHaveAttribute('type', 'password');
            expect(control).toHaveAttribute('aria-label', 'Mostrar contraseña');
        });
    }

    it('el acceso, el alta y la contraseña nueva dicen «Mostrar» y «Ocultar» con texto', async () => {
        for (const campo of CAMPOS.filter((c) => c.control === 'text')) {
            const { unmount } = render(campo.pagina());

            const control = await screen.findByTestId(`${campo.testID}-toggle`);
            expect(control).toHaveTextContent('Mostrar');

            fireEvent.click(control);
            expect(control).toHaveTextContent('Ocultar');

            unmount();
        }
    });

    it('el alta pide la contraseña una sola vez: sin campo de repetición', async () => {
        render(<SignupPage />);

        expect(await screen.findByTestId('password-input')).toBeInTheDocument();
        expect(screen.queryByTestId('confirm-password-input')).not.toBeInTheDocument();
        expect(screen.queryByText('Confirmar contraseña')).not.toBeInTheDocument();
    });
});

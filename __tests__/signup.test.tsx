import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import SignupPage from '@/app/(auth)/signup/index';
import { supabase } from '@/lib/supabase';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// El mock global de expo-router crea un router nuevo en cada llamada; aquí se
// sustituye por uno cuyas llamadas se pueden observar.
const routerMocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const searchParams = vi.hoisted(() => ({ current: {} as Record<string, string> }));

vi.mock('expo-router', () => ({
    Link: ({ children }: any) => children,
    useRouter: () => ({
        push: routerMocks.push,
        replace: routerMocks.replace,
        back: vi.fn(),
        setParams: vi.fn(),
    }),
    useFocusEffect: vi.fn(),
    useSegments: () => [],
    usePathname: () => '/',
    useLocalSearchParams: () => searchParams.current,
    useGlobalSearchParams: () => searchParams.current,
}));

async function rellenarAlta() {
    render(<SignupPage />);

    fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'nueva@ejemplo.com' } });
    fireEvent.change(screen.getByTestId('password-input'), { target: { value: 'nueva1234' } });
    fireEvent.click(screen.getByTestId('signup-button'));

    await waitFor(() => expect(supabase.auth.signUp).toHaveBeenCalled());
}

describe('SignupPage — destino después del alta', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        searchParams.current = {};
        (supabase as any).rpc = vi.fn();
    });

    it('con la sesión ya abierta entra directo al alta de perfil, sin pedir la contraseña otra vez', async () => {
        // «Confirm email» apagado: Supabase devuelve la sesión en el propio alta.
        vi.mocked(supabase.auth.signUp).mockResolvedValue({
            data: { session: { access_token: 'token' }, user: { id: 'u1' } },
            error: null,
        } as any);

        await rellenarAlta();

        await waitFor(() => {
            expect(routerMocks.replace).toHaveBeenCalledWith('/profile/setup');
            expect(routerMocks.push).not.toHaveBeenCalled();
        });
    });

    it('sin sesión —el proyecto todavía exige confirmar el correo— vuelve al login con el aviso', async () => {
        vi.mocked(supabase.auth.signUp).mockResolvedValue({
            data: { session: null, user: { id: 'u1' } },
            error: null,
        } as any);

        await rellenarAlta();

        await waitFor(() => {
            expect(routerMocks.push).toHaveBeenCalledWith({
                pathname: '/login',
                params: { registered: 'true' },
            });
            expect(routerMocks.replace).not.toHaveBeenCalled();
        });
    });

    it('con un error del alta no navega a ninguna parte', async () => {
        vi.mocked(supabase.auth.signUp).mockResolvedValue({
            data: { session: null, user: null },
            error: { message: 'Email rate limit exceeded' },
        } as any);

        await rellenarAlta();

        await waitFor(() => {
            expect(screen.getByText(/Email rate limit exceeded/)).toBeInTheDocument();
        });
        expect(routerMocks.push).not.toHaveBeenCalled();
        expect(routerMocks.replace).not.toHaveBeenCalled();
    });
});


describe('SignupPage — una sola contraseña (02 · 1a, S26/S27)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        searchParams.current = {};
        (supabase as any).rpc = vi.fn();
    });

    it('muestra «Crea tu cuenta», un solo campo con «Mostrar»/«Ocultar» y la pista del artboard', async () => {
        render(<SignupPage />);

        expect(screen.getByText('Crea tu cuenta')).toBeInTheDocument();
        expect(screen.getByTestId('signup-button')).toHaveTextContent('Crear mi cuenta');
        expect(
            screen.getByText(
                'Elige una que recuerdes. Pulsa «Mostrar» para comprobar que está bien escrita.',
            ),
        ).toBeInTheDocument();
        expect(screen.queryByTestId('confirm-password-input')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Confirmar contraseña')).not.toBeInTheDocument();

        const input = screen.getByTestId('password-input');
        const toggle = screen.getByTestId('password-input-toggle');
        expect(input).toHaveAttribute('type', 'password');
        expect(toggle).toHaveTextContent('Mostrar');

        fireEvent.click(toggle);
        expect(input).not.toHaveAttribute('type', 'password');
        expect(toggle).toHaveTextContent('Ocultar');

        fireEvent.click(toggle);
        expect(input).toHaveAttribute('type', 'password');
        expect(toggle).toHaveTextContent('Mostrar');
    });

    it('mantiene el mínimo de 8 caracteres y no llama a signUp', async () => {
        render(<SignupPage />);

        fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'nueva@ejemplo.com' } });
        fireEvent.change(screen.getByTestId('password-input'), { target: { value: 'corta' } });
        fireEvent.click(screen.getByTestId('signup-button'));

        expect(
            await screen.findByText('La contraseña debe tener al menos 8 caracteres'),
        ).toBeInTheDocument();
        expect(supabase.auth.signUp).not.toHaveBeenCalled();
        expect(routerMocks.replace).not.toHaveBeenCalled();
        expect(routerMocks.push).not.toHaveBeenCalled();
    });
});

describe('SignupPage — invitación con next (11 · P6 / 02, T10b2)', () => {
    const NEXT = '/groups/join?code=K7P2QX&de=etiqueta123';

    function conVistaPrevia() {
        (supabase as any).rpc.mockResolvedValue({
            data: [{ group_name: 'Familia Martín', inviter_name: 'Lucía' }],
            error: null,
        });
    }

    beforeEach(() => {
        vi.clearAllMocks();
        searchParams.current = { next: NEXT };
        (supabase as any).rpc = vi.fn();
        conVistaPrevia();
    });

    it('muestra la franja y «Crear mi cuenta y unirme», y lleva el next al login de siempre', async () => {
        vi.mocked(supabase.auth.signUp).mockResolvedValue({
            data: { session: null, user: { id: 'u1' } },
            error: null,
        } as any);

        render(<SignupPage />);

        expect(await screen.findByText('Al entrar te unirás a «Familia Martín»')).toBeInTheDocument();
        expect(screen.getByTestId('signup-button')).toHaveTextContent('Crear mi cuenta y unirme');

        fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'nueva@ejemplo.com' } });
        fireEvent.change(screen.getByTestId('password-input'), { target: { value: 'nueva1234' } });
        fireEvent.click(screen.getByTestId('signup-button'));

        await waitFor(() => expect(supabase.auth.signUp).toHaveBeenCalled());
        expect(vi.mocked(supabase.auth.signUp).mock.calls[0]?.[0]).toMatchObject({
            options: {
                emailRedirectTo: expect.stringContaining(`/login?next=${encodeURIComponent(NEXT)}`),
            },
        });
        await waitFor(() => {
            expect(routerMocks.push).toHaveBeenCalledWith({
                pathname: '/login',
                params: { registered: 'true', next: NEXT },
            });
        });
    });

    it('con la sesión abierta lleva el next al alta de perfil', async () => {
        vi.mocked(supabase.auth.signUp).mockResolvedValue({
            data: { session: { access_token: 'token' }, user: { id: 'u1' } },
            error: null,
        } as any);

        render(<SignupPage />);
        await screen.findByText('Al entrar te unirás a «Familia Martín»');

        fireEvent.change(screen.getByTestId('email-input'), { target: { value: 'nueva@ejemplo.com' } });
        fireEvent.change(screen.getByTestId('password-input'), { target: { value: 'nueva1234' } });
        fireEvent.click(screen.getByTestId('signup-button'));

        await waitFor(() =>
            expect(routerMocks.replace).toHaveBeenCalledWith({
                pathname: '/profile/setup',
                params: { next: NEXT },
            }),
        );
    });
});

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import JoinGroupPage from '@/app/groups/join/index';
import { joinGroup } from '@/lib/group-utils';
import { supabase } from '@/lib/supabase';
import {
    PENDING_INVITE_JOIN_KEY,
    markPendingInviteJoin,
    readPendingInviteJoin,
} from '@/lib/auth/pending-invite';

/**
 * La ruta de invitación (`/groups/join`, T10b2 · S7, S9, S26).
 *
 * - Con sesión, el enlace une por `joinGroup` una sola vez y aterriza en el grupo; ya miembro
 *   también; código inexistente dice «Ese código no existe» con «Ir a Inicio»; un fallo de red
 *   ofrece «Volver a intentarlo» sin perder el código.
 * - Sin sesión no lanza: enseña la bienvenida con la vista previa (o el texto genérico si no se
 *   conoce al invitador) y lleva a acceso o alta con un `next` interno que vuelve a la invitación.
 * - El formulario manual y el objetivo `unirse-form` del tour siguen (S7).
 */

const params = vi.hoisted(() => ({ actual: {} as Record<string, string> }));

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    navigate: vi.fn(),
    dismissTo: vi.fn(),
}));

vi.mock('expo-router', () => ({
    useRouter: () => router,
    useFocusEffect: (callback: () => void) => {
        React.useEffect(callback, [callback]);
    },
    useNavigation: () => ({ canGoBack: () => false }),
    useLocalSearchParams: () => params.actual,
    useSegments: () => [],
    usePathname: () => '/groups/join',
    Link: ({ children }: { children: React.ReactNode }) => children,
}));

const signOutMock = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@/lib/sign-out', () => ({ signOut: signOutMock }));

const joinGroupMock = vi.mocked(joinGroup);
const rpc = vi.fn();

function conSesion(id = 'u1', email: string | null = 'lucia@example.com') {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id, email } },
        error: null,
    } as never);
}

/** El nombre público de la cuenta, leído de `profiles` como hace el acceso. */
function perfil(nombre: string | null) {
    vi.mocked(supabase.from).mockImplementation((() => ({
        select: () => ({
            eq: () => ({
                maybeSingle: async () => ({
                    data: nombre ? { display_name: nombre } : null,
                    error: null,
                }),
            }),
        }),
    })) as never);
}

function sinSesion() {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null,
    } as never);
}

function vistaPrevia(groupName: string, inviterName: string | null) {
    rpc.mockResolvedValue({
        data: [{ group_name: groupName, inviter_name: inviterName }],
        error: null,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    params.actual = {};
    rpc.mockReset();
    rpc.mockResolvedValue({ data: [], error: null });
    (supabase as any).rpc = rpc;
    sessionStorage.clear();
    perfil(null);
    sinSesion();
});

describe('/groups/join · «Volver»', () => {
    it('pide el índice de la pestaña sin depender del historial', () => {
        render(<JoinGroupPage />);

        fireEvent.click(screen.getByLabelText('Volver'));

        expect(router.dismissTo).toHaveBeenCalledWith('/?tab=groups');
        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).not.toHaveBeenCalled();
    });
});

describe('/groups/join · sin sesión', () => {
    it('enseña la bienvenida con los nombres y lleva a alta y acceso con el next interno', async () => {
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        vistaPrevia('Familia Martín', 'Lucía');

        render(<JoinGroupPage />);

        expect(await screen.findByText('Lucía te ha invitado a «Familia Martín»')).toBeInTheDocument();
        expect(
            screen.getByText('Crea tu cuenta o inicia sesión y entrarás directamente al grupo.'),
        ).toBeInTheDocument();
        expect(rpc).toHaveBeenCalledWith('get_group_invite_preview', {
            p_code: 'K7P2QX',
            p_tag: 'etiqueta123',
        });

        fireEvent.click(screen.getByLabelText('Crear mi cuenta y unirme'));
        expect(router.push).toHaveBeenCalledWith({
            pathname: '/signup',
            params: { next: '/groups/join?code=K7P2QX&de=etiqueta123' },
        });

        fireEvent.click(screen.getByLabelText('Ya tengo cuenta · Iniciar sesión'));
        expect(router.push).toHaveBeenCalledWith({
            pathname: '/login',
            params: { next: '/groups/join?code=K7P2QX&de=etiqueta123' },
        });
        expect(joinGroupMock).not.toHaveBeenCalled();
    });

    it('al pulsar alta o acceso guarda la marca de esta invitación en sessionStorage (T10b3)', async () => {
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        vistaPrevia('Familia Martín', 'Lucía');

        render(<JoinGroupPage />);
        await screen.findByText('Lucía te ha invitado a «Familia Martín»');

        fireEvent.click(screen.getByLabelText('Crear mi cuenta y unirme'));
        expect(readPendingInviteJoin()).toBe('K7P2QX');

        sessionStorage.clear();
        fireEvent.click(screen.getByLabelText('Ya tengo cuenta · Iniciar sesión'));
        expect(readPendingInviteJoin()).toBe('K7P2QX');
    });

    it('la bienvenida de invitado borra la marca de un acceso abandonado y el acceso escribe una nueva (R1)', async () => {
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        vistaPrevia('Familia Martín', 'Lucía');
        markPendingInviteJoin('K7P2QX');
        render(<JoinGroupPage />);
        await screen.findByText('Lucía te ha invitado a «Familia Martín»');
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        fireEvent.click(screen.getByLabelText('Ya tengo cuenta · Iniciar sesión'));
        expect(readPendingInviteJoin()).toBe('K7P2QX');
        expect(JSON.parse(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY) as string)).toEqual({ code: 'K7P2QX', at: expect.any(Number) });
    });

    it('cuando no conoce al invitador dice «Te han invitado a «<grupo>»» sin nombre', async () => {
        params.actual = { code: 'K7P2QX' };
        vistaPrevia('Familia Martín', null);

        render(<JoinGroupPage />);

        expect(await screen.findByText('Te han invitado a «Familia Martín»')).toBeInTheDocument();
        expect(screen.queryByText(/Lucía/)).toBeNull();
    });

    it('con un código que no existe dice «Ese código no existe» y «Ir a Inicio»', async () => {
        params.actual = { code: 'NOEXIS' };
        rpc.mockResolvedValue({ data: [], error: null });

        render(<JoinGroupPage />);

        expect(await screen.findByText('Ese código no existe')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Ir a Inicio'));
        expect(router.replace).toHaveBeenCalledWith('/');
    });

    it('un fallo de red al leer la vista previa ofrece «Volver a intentarlo» y conserva el código', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        vistaPrevia('Familia Martín', 'Lucía');

        render(<JoinGroupPage />);

        expect(
            await screen.findByText('No se ha podido cargar la invitación. Inténtalo de nuevo.'),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Volver a intentarlo'));

        expect(await screen.findByText('Lucía te ha invitado a «Familia Martín»')).toBeInTheDocument();
        expect(rpc).toHaveBeenCalledTimes(2);
        expect(rpc).toHaveBeenLastCalledWith('get_group_invite_preview', {
            p_code: 'K7P2QX',
            p_tag: 'etiqueta123',
        });
        error.mockRestore();
    });
});

describe('/groups/join · con sesión', () => {
    it('se une una sola vez (también en StrictMode) y aterriza en el grupo con la marca del acceso', async () => {
        conSesion('u1');
        markPendingInviteJoin('K7P2QX');
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        joinGroupMock.mockResolvedValue({
            group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: false,
        } as never);

        render(
            <React.StrictMode>
                <JoinGroupPage />
            </React.StrictMode>,
        );

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(joinGroupMock).toHaveBeenCalledTimes(1);
        expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'u1' });
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        expect(screen.queryByLabelText('Unirme')).toBeNull();
    });

    it('con sesión al montar pregunta antes de unir y sólo une al pulsar «Unirme» (T10b3)', async () => {
        conSesion('u1', 'lucia@example.com');
        perfil('Lucía');
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        vistaPrevia('Familia Martín', 'Marta');
        joinGroupMock.mockResolvedValue({
            group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: false,
        } as never);

        render(<JoinGroupPage />);

        expect(
            await screen.findByText('Vas a unirte a «Familia Martín» como Lucía'),
        ).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();

        fireEvent.click(screen.getByLabelText('Unirme'));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(joinGroupMock).toHaveBeenCalledTimes(1);
        expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'u1' });
    });

    it('sin nombre de perfil usa el correo y, si falta el grupo, el texto genérico (T10b3)', async () => {
        conSesion('u1', 'lucia@example.com');
        params.actual = { code: 'K7P2QX' };
        rpc.mockResolvedValue({ data: [], error: null });

        render(<JoinGroupPage />);

        expect(
            await screen.findByText('Vas a unirte a este grupo como lucia@example.com'),
        ).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();
    });

    it('una marca de otro código no salta la pregunta (T10b3)', async () => {
        conSesion('u1');
        perfil('Lucía');
        markPendingInviteJoin('OTRO12');
        params.actual = { code: 'K7P2QX' };
        vistaPrevia('Familia Martín', 'Marta');

        render(<JoinGroupPage />);

        expect(
            await screen.findByText('Vas a unirte a «Familia Martín» como Lucía'),
        ).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();
        expect(readPendingInviteJoin()).toBe('OTRO12');
    });

    it('una marca de hace más de diez minutos no une: pregunta y la borra (R1)', async () => {
        conSesion('u1');
        perfil('Lucía');
        params.actual = { code: 'K7P2QX' };
        vistaPrevia('Familia Martín', 'Marta');
        vi.useFakeTimers();
        try {
            vi.setSystemTime(Date.now() - 11 * 60 * 1000);
            markPendingInviteJoin('K7P2QX');
        } finally {
            vi.useRealTimers();
        }
        render(<JoinGroupPage />);
        expect(await screen.findByText('Vas a unirte a «Familia Martín» como Lucía')).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
    });

    it('una marca del formato viejo (texto plano) no une: pregunta y la borra (R1)', async () => {
        conSesion('u1');
        perfil('Lucía');
        params.actual = { code: 'K7P2QX' };
        vistaPrevia('Familia Martín', 'Marta');
        sessionStorage.setItem(PENDING_INVITE_JOIN_KEY, 'K7P2QX');
        render(<JoinGroupPage />);
        expect(await screen.findByText('Vas a unirte a «Familia Martín» como Lucía')).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
    });

    it('si sessionStorage lanza al leer, pregunta en vez de unir (T10b3)', async () => {
        const original = (globalThis as any).sessionStorage;
        (globalThis as any).sessionStorage = {
            getItem: () => {
                throw new Error('SecurityError');
            },
            setItem: () => {
                throw new Error('SecurityError');
            },
            removeItem: () => {
                throw new Error('SecurityError');
            },
        };
        try {
            conSesion('u1');
            perfil('Lucía');
            params.actual = { code: 'K7P2QX' };
            vistaPrevia('Familia Martín', 'Marta');

            render(<JoinGroupPage />);

            expect(
                await screen.findByText('Vas a unirte a «Familia Martín» como Lucía'),
            ).toBeInTheDocument();
            expect(joinGroupMock).not.toHaveBeenCalled();
        } finally {
            (globalThis as any).sessionStorage = original;
        }
    });

    it('«No soy yo · Cerrar sesión» cierra la sesión y enseña la bienvenida de invitado con next (T10b3)', async () => {
        conSesion('u1');
        perfil('Lucía');
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        vistaPrevia('Familia Martín', 'Marta');

        render(<JoinGroupPage />);
        await screen.findByText('Vas a unirte a «Familia Martín» como Lucía');

        fireEvent.click(screen.getByLabelText('No soy yo · Cerrar sesión'));

        await waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(1));
        expect(await screen.findByText('Marta te ha invitado a «Familia Martín»')).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();

        fireEvent.click(screen.getByLabelText('Ya tengo cuenta · Iniciar sesión'));
        expect(router.push).toHaveBeenCalledWith({
            pathname: '/login',
            params: { next: '/groups/join?code=K7P2QX&de=etiqueta123' },
        });
    });

    it('si cerrar sesión falla lo dice, no une y el botón se puede volver a pulsar (R3-002)', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        conSesion('u1');
        perfil('Lucía');
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        vistaPrevia('Familia Martín', 'Marta');
        signOutMock.mockRejectedValueOnce(new Error('Failed to fetch'));
        render(<JoinGroupPage />);
        await screen.findByText('Vas a unirte a «Familia Martín» como Lucía');
        fireEvent.click(screen.getByLabelText('No soy yo · Cerrar sesión'));
        expect(await screen.findByText('No se pudo cerrar la sesión. Inténtalo de nuevo.')).toBeInTheDocument();
        expect(screen.getByTestId('join-confirm')).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();
        fireEvent.click(screen.getByLabelText('No soy yo · Cerrar sesión'));
        await waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(2));
        expect(await screen.findByText('Marta te ha invitado a «Familia Martín»')).toBeInTheDocument();
        expect(joinGroupMock).not.toHaveBeenCalled();
        log.mockRestore();
    });

    it('si ya es miembro aterriza en el grupo igual tras pulsar «Unirme»', async () => {
        conSesion('u1');
        params.actual = { code: 'K7P2QX' };
        joinGroupMock.mockResolvedValue({
            group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: true,
        } as never);

        render(<JoinGroupPage />);
        fireEvent.click(await screen.findByLabelText('Unirme'));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(joinGroupMock).toHaveBeenCalledTimes(1);
    });

    it('un código inexistente dice «Ese código no existe» con «Ir a Inicio»', async () => {
        conSesion('u1');
        params.actual = { code: 'NOEXIS' };
        joinGroupMock.mockRejectedValue(new Error('Código incorrecto o grupo no encontrado'));

        render(<JoinGroupPage />);
        fireEvent.click(await screen.findByLabelText('Unirme'));

        expect(await screen.findByText('Ese código no existe')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Ir a Inicio'));
        expect(router.replace).toHaveBeenCalledWith('/');
    });

    it('un fallo de red ofrece «Volver a intentarlo» con el mismo código', async () => {
        conSesion('u1');
        params.actual = { code: 'K7P2QX' };
        joinGroupMock
            .mockRejectedValueOnce(new Error('Failed to fetch'))
            .mockResolvedValueOnce({
                group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
                alreadyMember: false,
            } as never);

        render(<JoinGroupPage />);
        fireEvent.click(await screen.findByLabelText('Unirme'));

        expect(await screen.findByText('Failed to fetch')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Volver a intentarlo'));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(joinGroupMock).toHaveBeenCalledTimes(2);
        expect(joinGroupMock).toHaveBeenLastCalledWith({ groupCode: 'K7P2QX', userId: 'u1' });
    });
});

describe('/groups/join · formulario manual (S7)', () => {
    it('con sesión une con el código escrito y aterriza en el grupo', async () => {
        conSesion('u1');
        joinGroupMock.mockResolvedValue({
            group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: false,
        } as never);

        render(<JoinGroupPage />);

        fireEvent.change(screen.getByPlaceholderText(/Ej/), { target: { value: 'k7p2qx' } });
        fireEvent.click(screen.getByLabelText('Unirse al grupo'));

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'u1' });
    });

    it('con sesión y sin código en la URL enseña el formulario manual, nunca la confirmación (R3-001)', async () => {
        conSesion('u1');

        render(<JoinGroupPage />);

        expect(await screen.findByPlaceholderText(/Ej/)).toBeInTheDocument();
        expect(screen.getByLabelText('Unirse al grupo')).toBeInTheDocument();
        expect(screen.queryByTestId('join-confirm')).toBeNull();
        expect(screen.queryByTestId('join-confirm-signout')).toBeNull();
        expect(joinGroupMock).not.toHaveBeenCalled();
    });

    it('sin sesión manda al acceso con next de vuelta a la invitación', async () => {
        render(<JoinGroupPage />);

        fireEvent.change(screen.getByPlaceholderText(/Ej/), { target: { value: 'K7P2QX' } });
        fireEvent.click(screen.getByLabelText('Unirse al grupo'));

        await waitFor(() =>
            expect(router.push).toHaveBeenCalledWith({
                pathname: '/login',
                params: { next: '/groups/join?code=K7P2QX' },
            }),
        );
        expect(joinGroupMock).not.toHaveBeenCalled();
        expect(readPendingInviteJoin()).toBe('K7P2QX');
    });
});

describe('/groups/join · sesión ilegible', () => {
    it('si getUser falla, «Volver a intentarlo» reintenta y une una sola vez', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(supabase.auth.getUser).mockRejectedValueOnce(new TypeError('Failed to fetch'));
        conSesion('u1');
        markPendingInviteJoin('K7P2QX');
        params.actual = { code: 'K7P2QX', de: 'etiqueta123' };
        joinGroupMock.mockResolvedValue({ group: { id: 'K7P2QX' } } as never);
        render(<JoinGroupPage />);
        expect(await screen.findByText('No se ha podido cargar la invitación. Inténtalo de nuevo.')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText('Volver a intentarlo'));
        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(joinGroupMock).toHaveBeenCalledTimes(1);
        expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'u1' });
        log.mockRestore();
    });
    it('si getUser devuelve un error de red no enseña la bienvenida de invitado', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: null }, error: new Error('Failed to fetch') } as never);
        params.actual = { code: 'K7P2QX' };
        vistaPrevia('Familia Martín', 'Lucía');
        render(<JoinGroupPage />);
        expect(await screen.findByText('No se ha podido cargar la invitación. Inténtalo de nuevo.')).toBeInTheDocument();
        expect(screen.queryByText(/te ha invitado/)).toBeNull();
    });
    it('si getUser no devuelve usuario ni error enseña la bienvenida de invitado', async () => {
        params.actual = { code: 'K7P2QX' };
        vistaPrevia('Familia Martín', 'Lucía');
        render(<JoinGroupPage />);
        expect(await screen.findByText('Lucía te ha invitado a «Familia Martín»')).toBeInTheDocument();
    });
    it('el formulario manual tras un fallo de sesión vuelve a comprobarla antes de decidir', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.mocked(supabase.auth.getUser).mockRejectedValueOnce(new TypeError('Failed to fetch'));
        conSesion('u1');
        joinGroupMock.mockResolvedValue({ group: { id: 'K7P2QX' } } as never);
        render(<JoinGroupPage />);
        await waitFor(() => expect(supabase.auth.getUser).toHaveBeenCalledTimes(1));
        fireEvent.change(screen.getByPlaceholderText(/Ej/), { target: { value: 'K7P2QX' } });
        fireEvent.click(screen.getByLabelText('Unirse al grupo'));
        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/groups/K7P2QX'));
        expect(supabase.auth.getUser).toHaveBeenCalledTimes(2);
        expect(router.push).not.toHaveBeenCalled();
        log.mockRestore();
    });
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import JoinGroupPage from '@/app/groups/join/index';

/**
 * La vuelta de la ruta de invitación (`/groups/join`) a la pestaña (S7, T6b).
 *
 * Desde T6b el botón de la pestaña ya no lleva aquí —abre la hoja `JoinGroupSheet`—, así que a esta
 * pantalla se llega por su dirección, que es la de los enlaces de invitación. Y ahí «Volver» tenía
 * un agujero: cuando la pantalla es la **primera** del historial (un enlace abierto en una pestaña
 * nueva, un `page.goto`), `router.back()` no tiene a dónde volver, React Navigation avisa de un
 * `GO_BACK` sin atender y el botón no hace nada.
 *
 * La salida es la del índice del perfil (`components/profile/useProfileRoute.ts`): `dismissTo` al
 * índice de la pestaña. Descarta pantallas hasta ella si está en el historial —el caso de haber
 * llegado desde la app— y, si no está, la pone en su lugar. El invitado nunca se queda encerrado.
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
    useNavigation: () => ({ canGoBack: () => false }),
    useLocalSearchParams: () => params.actual,
    useSegments: () => [],
    usePathname: () => '/groups/join',
    Link: ({ children }: { children: React.ReactNode }) => children,
}));

beforeEach(() => {
    vi.clearAllMocks();
    params.actual = {};
});

it('prerellena el código que trae el enlace de invitación (sonda del verificador de T6b)', () => {
    params.actual = { code: 'K7P2QX' };
    render(<JoinGroupPage />);
    expect(screen.getByPlaceholderText(/Ej/)).toHaveValue('K7P2QX');
});

describe('/groups/join · «Volver»', () => {
    it('pide el índice de la pestaña sin depender del historial', () => {
        render(<JoinGroupPage />);

        fireEvent.click(screen.getByLabelText('Volver'));

        // Misma salida que «‹ Perfil» (T3b): un `dismissTo` que aterriza en la pestaña aunque no
        // haya nada detrás, en vez de un `back()` que se queda en el sitio.
        expect(router.dismissTo).toHaveBeenCalledWith('/?tab=groups');
        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).not.toHaveBeenCalled();
    });
});

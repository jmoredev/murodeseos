import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LandingPage from '@/app/index';

/**
 * `?tab=avisos`, la cuarta pestaña (09 · T8c · S7, S20, S21).
 *
 * La portada elige qué pestaña pinta a partir del parámetro de la URL (`parseTabParam`) y del toque
 * del usuario. Aquí se comprueba lo único que este tramo añade a ese reparto: **`avisos` es la
 * cuarta pestaña y pinta `AvisosScreen` con la persona de la sesión**, y los `?tab=` de siempre
 * siguen abriendo lo suyo (S7: no se retiran hasta T10/T11).
 *
 * El armazón, las pestañas y el modal de novedades no son lo que se mide aquí: se sustituyen por
 * dobles para que la prueba hable sólo del reparto de pestañas.
 */

const { params, routerReplace } = vi.hoisted(() => ({
    params: {} as Record<string, string>,
    routerReplace: vi.fn(),
}));

const routerMock = { push: vi.fn(), replace: routerReplace, back: vi.fn(), setParams: vi.fn() };

vi.mock('expo-router', () => ({
    Link: ({ children }: any) => children,
    useRouter: () => routerMock,
    useFocusEffect: (callback: any) => {
        React.useEffect(callback, [callback]);
    },
    useSegments: () => [],
    usePathname: () => '/',
    useLocalSearchParams: () => params,
    useGlobalSearchParams: () => params,
}));

vi.mock('@/components/ResponsiveLayout', () => ({
    ResponsiveLayout: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('@/components/WhatsNewModal', () => ({ default: () => null }));

vi.mock('@/components/WishListTab', () => ({
    WishListTab: ({ userId }: { userId: string }) => <div>Mi lista de {userId}</div>,
}));

vi.mock('@/components/GroupsTab', () => ({
    GroupsTab: ({ userId }: { userId: string }) => <div>Personas de {userId}</div>,
}));

vi.mock('@/components/ProfileTab', () => ({
    ProfileTab: ({ userId }: { userId: string }) => <div>Perfil de {userId}</div>,
}));

vi.mock('@/components/inicio/InicioScreen', () => ({
    InicioScreen: ({ userId }: { userId: string }) => <div>Inicio de {userId}</div>,
}));

vi.mock('@/components/avisos/AvisosScreen', () => ({
    AvisosScreen: ({ userId }: { userId: string }) => <div>Avisos de {userId}</div>,
}));

const { supabase } = await import('@/lib/supabase');

beforeEach(() => {
    vi.clearAllMocks();
    params.tab = 'avisos';
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: { user: { id: 'u-1' } } },
        error: null,
    } as never);
});

describe('la portada: `?tab=avisos` (S20, S21)', () => {
    it('pinta la pantalla de Avisos con la persona de la sesión', async () => {
        render(<LandingPage />);

        expect(await screen.findByText('Avisos de u-1')).toBeInTheDocument();
        expect(screen.queryByText(/Mi lista de/)).toBeNull();
        expect(screen.queryByText(/Personas de/)).toBeNull();
        expect(screen.queryByText(/Perfil de/)).toBeNull();
        expect(screen.queryByText(/Inicio de/)).toBeNull();
    });

    it.each([
        ['inicio', 'Inicio de u-1'],
        ['wishlist', 'Mi lista de u-1'],
        ['groups', 'Personas de u-1'],
        ['profile', 'Perfil de u-1'],
    ])('cada `?tab=` abre lo suyo: %s (S7, S26)', async (tab, texto) => {
        params.tab = tab;

        render(<LandingPage />);

        expect(await screen.findByText(texto)).toBeInTheDocument();
        expect(screen.queryByText(/Avisos de/)).toBeNull();
    });

    it('sin parámetro (o con uno desconocido) aterriza en Inicio (S26)', async () => {
        params.tab = 'basura';

        render(<LandingPage />);

        expect(await screen.findByText('Inicio de u-1')).toBeInTheDocument();
        expect(screen.queryByText(/Mi lista de/)).toBeNull();
    });

    it('`?tab=profile` sigue mostrando la pantalla de Perfil (S7)', async () => {
        params.tab = 'profile';

        render(<LandingPage />);

        expect(await screen.findByText('Perfil de u-1')).toBeInTheDocument();
    });
});

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GroupPageRoute from '@/app/groups/[id]/index';
import { supabase } from '@/lib/supabase';

/**
 * «Invitar a alguien» desde la ficha de grupo (04 · P1 y D, T7e · S4, S7, S18).
 *
 * El botón de la cabecera ya sabe el grupo, así que no pregunta nada (04 · nota 4): abre la hoja
 * común —la misma que el «Compartir grupo» de la pestaña y la de «Invitar a alguien» del vacío— con
 * el nombre y el código de **este** grupo.
 *
 * Lo que se ancla aquí es lo que la ruta monta, no la hoja en sí (esa tiene su prueba en
 * `invite-sheet.test.tsx`): que el disparador de la ficha abre la hoja con el grupo cargado y que en
 * escritorio la tarjeta «Invita a alguien» del artboard sigue siendo la de siempre y copia por su
 * cuenta, sin abrir ninguna hoja.
 */

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    dismissTo: vi.fn(),
    setParams: vi.fn(),
}));

vi.mock('expo-router', () => ({
    Link: ({ children }: { children: React.ReactNode }) => children,
    useRouter: () => router,
    useFocusEffect: (callback: () => void) => {
        React.useEffect(callback, [callback]);
    },
    useSegments: () => [],
    usePathname: () => '/groups/K7P2QX',
    useLocalSearchParams: () => ({ id: 'K7P2QX' }),
    useGlobalSearchParams: () => ({ id: 'K7P2QX' }),
}));

// El chrome de la app no es lo que se mide aquí y consulta sus propias tablas.
vi.mock('@/components/ResponsiveLayout', () => ({
    ResponsiveLayout: ({ children }: { children: React.ReactNode }) => children,
}));

// Sin tour: la ficha carga el grupo de verdad (el suyo), no el de ejemplo.
vi.mock('@/components/tour/TourState', () => ({ useTourActive: () => false }));

// La ficha cargada, compuesta con el modelo de verdad: así las palabras y el código son los de la
// pantalla y no un objeto escrito a mano que se puede quedar viejo.
vi.mock('@/lib/groups/load', async () => {
    const { buildGroupPage } = await import('@/lib/groups/group-page');

    return {
        loadGroupPage: vi.fn(async () =>
            buildGroupPage({
                group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
                viewer: { id: 'yo', display_name: 'Lucía', avatar_url: '🌻' },
                members: [
                    {
                        user_id: 'yo',
                        role: 'admin',
                        profiles: { display_name: 'Lucía', avatar_url: '🌻', name_day: null, birth_date: null },
                    },
                    {
                        user_id: 'javier',
                        role: 'member',
                        profiles: {
                            display_name: 'Javier',
                            avatar_url: '🎸',
                            name_day: '2000-12-03',
                            birth_date: '1990-12-12',
                        },
                    },
                ],
                aliases: {},
                wishCounts: { yo: 5, javier: 4 },
                today: new Date(2026, 10, 26),
            }),
        ),
        GroupPageNotFoundError: class GroupPageNotFoundError extends Error {},
    };
});

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
    vi.clearAllMocks();
    anchoDeVentana(390);
    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'yo' } }, error: null } as never);
});

afterEach(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

describe('móvil: la ficha abre la hoja común (04 · P1, nota 4)', () => {
    it('«Invitar a alguien» abre la hoja con el grupo que ya sabe, sin preguntar nada', async () => {
        render(<GroupPageRoute />);

        fireEvent.click(await screen.findByTestId('grupo-invitar'));

        expect(await screen.findByTestId('group-invite-sheet')).toBeInTheDocument();
        // Ni pregunta por el grupo (ya lo sabe) ni enseña la tarjeta de escritorio en el móvil.
        expect(screen.queryByText('¿A qué grupo quieres invitar?')).toBeNull();
        expect(screen.queryByTestId('grupo-invita')).toBeNull();

        expect(screen.getByText('Código de «Familia Martín»')).toBeInTheDocument();
        expect(screen.getByLabelText('Código de «Familia Martín»')).toHaveValue('K7P2QX');
        expect(screen.getByLabelText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByLabelText('Copiar código')).toBeInTheDocument();
        // El tercer botón del móvil (L64): el compartir del sistema, con la misma hoja.
        expect(screen.getByLabelText('Compartir…')).toBeInTheDocument();
    });

    it('el enlace que reparte es el de siempre, con el código de este grupo', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);

        render(<GroupPageRoute />);

        fireEvent.click(await screen.findByTestId('grupo-invitar'));
        fireEvent.click(await screen.findByLabelText('Copiar enlace'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith(expect.stringContaining('/groups/join?code=K7P2QX'));
        });
    });
});

describe('escritorio: la tarjeta «Invita a alguien» sigue siendo la del artboard (04 · D)', () => {
    it('pinta la tarjeta con sus palabras y copia sin abrir ninguna hoja', async () => {
        anchoDeVentana(1280);
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);

        render(<GroupPageRoute />);

        await screen.findByTestId('grupo-invita');

        expect(
            screen.getByText('Comparte el enlace o el código. Quien no tenga cuenta entra igual.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Código de «Familia Martín»')).toBeInTheDocument();
        expect(screen.queryByTestId('group-invite-sheet')).toBeNull();

        fireEvent.click(screen.getByLabelText('Copiar código'));

        await waitFor(() => {
            expect(escribir).toHaveBeenCalledWith('K7P2QX');
        });
        expect(await screen.findByText('Código copiado al portapapeles')).toBeInTheDocument();
        expect(screen.queryByTestId('group-invite-sheet')).toBeNull();
    });
});

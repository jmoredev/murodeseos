import React, { useReducer } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGroupPageRoute } from '@/components/groups/page/useGroupPageRoute';
import { loadGroupPage } from '@/lib/groups/load';
import { supabase } from '@/lib/supabase';

/**
 * La carga de la ficha de grupo y el enrutador (04 · T7b · S7; aviso de L59).
 *
 * El aviso era: «`router` en las dependencias de la carga». Si la identidad del objeto que
 * devuelve `useRouter()` cambia entre dos pintados, el efecto de carga se vuelve a ejecutar sin que
 * nada de lo que lee haya cambiado: esqueleto otra vez y una ronda de consultas duplicada. Hoy
 * `useRouter()` devuelve el enrutador imperativo de expo-router —un objeto único del módulo
 * (`build/imperative-api.js`) o el de avisos del modo previo (`build/hooks.js`)—, pero eso es un
 * detalle del enrutador, no una garantía de la pantalla: lo que la carga lee son el grupo, el modo
 * de ejemplo del tour y el botón «Reintentar».
 *
 * Se prueba por la interfaz del gancho: una sonda que lo usa como lo usa la ruta y que sabe
 * volver a pintarse con **otro** objeto de enrutador.
 */

const enrutador = vi.hoisted(() => {
    const crear = () => ({
        push: vi.fn(),
        replace: vi.fn(),
        back: vi.fn(),
        dismissTo: vi.fn(),
        navigate: vi.fn(),
        setParams: vi.fn(),
    });

    const primero = crear();
    let actual = primero;

    return {
        get router() {
            return actual;
        },
        /** Un objeto de enrutador nuevo, como si el enrutador cambiara de identidad. */
        renovar() {
            actual = crear();
        },
        reiniciar() {
            actual = primero;
        },
    };
});

vi.mock('expo-router', () => ({
    useRouter: () => enrutador.router,
}));

// Sin tour: el grupo se carga de verdad (el suyo), no el de ejemplo.
vi.mock('@/components/tour/TourState', () => ({ useTourActive: () => false }));

/** El grupo cargado, con el modelo de verdad y no con un objeto escrito a mano. */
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

/**
 * Una sonda: usa el gancho como lo usa la ruta y sabe volver a pintarse sin tocar sus entradas
 * (el grupo es el mismo), que es justo lo que hace un re-pintado cualquiera de React.
 */
function Sonda() {
    const { view } = useGroupPageRoute('K7P2QX');
    const [, volverAPintar] = useReducer((n: number) => n + 1, 0);

    return (
        <div>
            <span data-testid="estado">{view.status}</span>
            <button type="button" onClick={() => volverAPintar()}>
                Pintar otra vez
            </button>
        </div>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    enrutador.reiniciar();
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'yo' } },
        error: null,
    } as never);
});

describe('la carga de la ficha y el enrutador (T7b, aviso de L59)', () => {
    it('un enrutador nuevo no vuelve a cargar la ficha', async () => {
        render(<Sonda />);

        await waitFor(() => expect(screen.getByTestId('estado')).toHaveTextContent('ready'));
        expect(loadGroupPage).toHaveBeenCalledTimes(1);

        // Re-pintado con OTRO objeto de enrutador: si la carga lo lleva en sus dependencias, vuelve
        // a pedir la ficha entera (esqueleto y consultas) sin que haya cambiado nada de lo que lee.
        enrutador.renovar();
        fireEvent.click(screen.getByRole('button', { name: 'Pintar otra vez' }));

        await waitFor(() => expect(screen.getByTestId('estado')).toHaveTextContent('ready'));
        expect(
            loadGroupPage,
            'la ficha se volvió a cargar sólo porque el enrutador era otro objeto',
        ).toHaveBeenCalledTimes(1);
    });

    it('sin sesión sigue mandando a /login, una sola vez', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: null }, error: null } as never);

        render(<Sonda />);

        await waitFor(() => expect(enrutador.router.replace).toHaveBeenCalledWith('/login'));
        expect(enrutador.router.replace).toHaveBeenCalledTimes(1);
        expect(loadGroupPage).not.toHaveBeenCalled();
    });

    it('«Reintentar» sí vuelve a pedir la ficha', async () => {
        function SondaConReintento() {
            const { view, retry } = useGroupPageRoute('K7P2QX');

            return (
                <div>
                    <span data-testid="estado">{view.status}</span>
                    <button type="button" onClick={retry}>
                        Reintentar
                    </button>
                </div>
            );
        }

        render(<SondaConReintento />);

        await waitFor(() => expect(screen.getByTestId('estado')).toHaveTextContent('ready'));
        expect(loadGroupPage).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

        await waitFor(() => expect(loadGroupPage).toHaveBeenCalledTimes(2));
    });
});

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import AvisosPorGrupoPage from '@/app/avisos/grupos';
import { supabase } from '@/lib/supabase';
import { loadAvisosPorGrupo } from '@/lib/avisos-por-grupo/load';
import {
    defaultGroupNotificationPreferences,
    type GroupNotificationType,
} from '@/lib/group-notification-preferences';

/**
 * «Avisos por grupo», `/avisos/grupos` (09 · P6 y la tarjeta de D1 · T8b · S4, S7, S20, S21) desde
 * su interfaz.
 *
 * Lo que se ancla aquí:
 *
 * - Las palabras del artboard: la vuelta «‹ Avisos», el título «Avisos por grupo», el subtítulo «Cada
 *   grupo se ajusta por separado y solo cambia lo que te llega a ti.» y el pie «Toca un grupo para
 *   elegir qué avisos te llegan y con cuánta antelación.».
 * - **Una fila por grupo tuyo**, con su nombre y **el resumen de tus ajustes** en ese grupo («Todo
 *   activado · avisa 7 días antes» / «Sin avisos de deseos · 15 días antes»), sin N+1 y sin el
 *   interruptor del dispositivo (S20/S21: «Avisos en este móvil» no entra en T8).
 * - Cada fila abre `/groups/[id]/avisos` (T7f), que es donde se cambia.
 * - La vuelta: al historial si lo hay y, si no, a `/?tab=avisos` (la pestaña llega en T8c, pero la
 *   dirección ya es la suya).
 * - Los estados de T7f/T6a: el esqueleto de T2a mientras carga, el aviso con «Reintentar» si falla,
 *   y el vacío sin grupos con la salida a `/?tab=groups`.
 */

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => true),
    dismissTo: vi.fn(),
}));

vi.mock('expo-router', () => ({
    useRouter: () => router,
    useLocalSearchParams: () => ({}),
    useFocusEffect: () => {},
}));

vi.mock('@/lib/avisos-por-grupo/load', () => ({ loadAvisosPorGrupo: vi.fn() }));

const cargar = loadAvisosPorGrupo as unknown as ReturnType<typeof vi.fn>;

/** Las preferencias con esos tipos apagados. */
function prefs(apagados: readonly GroupNotificationType[] = []) {
    const preferences = defaultGroupNotificationPreferences();
    for (const tipo of apagados) preferences[tipo] = false;
    return preferences;
}

/** Los dos grupos del artboard, con los ajustes que dibuja P6. */
const FILAS = [
    {
        id: 'g-familia',
        name: 'Familia Martín',
        icon: '🎸',
        preferences: prefs(),
        leadDays: 7,
    },
    {
        id: 'g-amigos',
        name: 'Amigos de la Uni',
        icon: '📚',
        preferences: prefs(['wish_reserved', 'wish_added', 'wish_deleted_by_owner']),
        leadDays: 15,
    },
];

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function ponerAncho(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
    vi.clearAllMocks();
    ponerAncho(375);
    router.canGoBack.mockReturnValue(true);
    (supabase.auth.getUser as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: { user: { id: 'yo' } },
        error: null,
    });
    cargar.mockResolvedValue(FILAS);
});

afterAll(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

async function montarYEsperar() {
    render(<AvisosPorGrupoPage />);
    await waitFor(() => expect(screen.getByTestId('avisos-grupo-g-familia')).toBeInTheDocument());
}

describe('Avisos por grupo · las palabras del artboard', () => {
    it('dibuja la vuelta, el título, el subtítulo y el pie', async () => {
        await montarYEsperar();

        expect(screen.getByLabelText('Avisos')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Avisos por grupo' })).toBeInTheDocument();
        expect(
            screen.getByText('Cada grupo se ajusta por separado y solo cambia lo que te llega a ti.'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('Toca un grupo para elegir qué avisos te llegan y con cuánta antelación.'),
        ).toBeInTheDocument();
    });

    it('no dibuja el interruptor del dispositivo (S20/S21)', async () => {
        await montarYEsperar();

        expect(screen.queryByText('Avisos en este móvil')).toBeNull();
        expect(screen.queryByRole('switch')).toBeNull();
    });
});

describe('Avisos por grupo · una fila por grupo con tus ajustes', () => {
    it('pinta cada grupo con su nombre y el resumen de tus preferencias', async () => {
        await montarYEsperar();

        expect(screen.getAllByTestId(/^avisos-grupo-g-/)).toHaveLength(2);

        expect(screen.getByText('Familia Martín')).toBeInTheDocument();
        expect(screen.getByText('Todo activado · avisa 7 días antes')).toBeInTheDocument();

        expect(screen.getByText('Amigos de la Uni')).toBeInTheDocument();
        expect(screen.getByText('Sin avisos de deseos · avisa 15 días antes')).toBeInTheDocument();
    });

    it('en escritorio el resumen pierde el «avisa», como en D1', async () => {
        ponerAncho(1200);

        await montarYEsperar();

        expect(screen.getByText('Todo activado · 7 días antes')).toBeInTheDocument();
        expect(screen.getByText('Sin avisos de deseos · 15 días antes')).toBeInTheDocument();
    });

    it('cada fila abre los avisos de ese grupo (T7f)', async () => {
        await montarYEsperar();

        fireEvent.click(screen.getByTestId('avisos-grupo-g-amigos'));

        expect(router.push).toHaveBeenCalledTimes(1);
        expect(router.push).toHaveBeenCalledWith('/groups/g-amigos/avisos');
    });

    it('la fila se anuncia con el grupo y lo que te llega de él', async () => {
        await montarYEsperar();

        expect(
            screen.getByRole('button', { name: 'Familia Martín, Todo activado · avisa 7 días antes' }),
        ).toBeInTheDocument();
    });
});

describe('Avisos por grupo · la vuelta', () => {
    it('vuelve al historial cuando lo hay', async () => {
        await montarYEsperar();

        fireEvent.click(screen.getByLabelText('Avisos'));

        expect(router.back).toHaveBeenCalledTimes(1);
        expect(router.replace).not.toHaveBeenCalled();
    });

    it('sin historial va a la pestaña de Avisos', async () => {
        router.canGoBack.mockReturnValue(false);

        await montarYEsperar();
        fireEvent.click(screen.getByLabelText('Avisos'));

        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).toHaveBeenCalledWith('/?tab=avisos');
    });
});

describe('Avisos por grupo · los estados', () => {
    it('mientras carga enseña el esqueleto de T2a y lo anuncia una vez', async () => {
        let resolver: ((filas: typeof FILAS) => void) | null = null;
        cargar.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolver = resolve as (filas: typeof FILAS) => void;
                }),
        );

        render(<AvisosPorGrupoPage />);

        // El esqueleto se vuelve a montar cuando llega la sesión, así que se consulta en cada
        // aserción en vez de guardar el nodo: el de la primera espera queda desmontado.
        await waitFor(() => expect(screen.getByTestId('avisos-grupos-loading')).toBeInTheDocument());
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Cargando tus grupos'));

        await waitFor(() => expect(resolver).not.toBeNull());
        resolver!(FILAS);

        await waitFor(() => expect(screen.getByTestId('avisos-grupo-g-familia')).toBeInTheDocument());
        expect(screen.queryByTestId('avisos-grupos-loading')).toBeNull();
    });

    it('sin grupos dice que no estás en ninguno y lleva a /?tab=groups', async () => {
        cargar.mockResolvedValue([]);

        render(<AvisosPorGrupoPage />);

        await waitFor(() => expect(screen.getByTestId('avisos-grupos-empty')).toBeInTheDocument());
        expect(screen.getByText('Todavía no estás en ningún grupo.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Ver tus grupos' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Ver tus grupos' }));

        expect(router.replace).toHaveBeenCalledWith('/?tab=groups');
    });

    it('si falla la carga lo dice con las palabras de T7f y deja reintentar', async () => {
        cargar.mockRejectedValueOnce(new Error('sin conexión'));

        render(<AvisosPorGrupoPage />);

        await waitFor(() => expect(screen.getByTestId('avisos-error')).toBeInTheDocument());
        expect(
            screen.getByText('No se han podido cargar tus avisos. Inténtalo de nuevo.'),
        ).toBeInTheDocument();

        // El reintento vuelve a pedir los datos y esta vez llegan.
        cargar.mockResolvedValueOnce(FILAS);
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

        await waitFor(() => expect(screen.getByTestId('avisos-grupo-g-familia')).toBeInTheDocument());
        expect(cargar).toHaveBeenCalledTimes(2);
    });

    it('si no hay sesión se va al acceso en vez de pintar una lista vacía', async () => {
        (supabase.auth.getUser as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
            data: { user: null },
            error: null,
        });

        render(<AvisosPorGrupoPage />);

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
        expect(screen.queryByTestId('avisos-grupos-empty')).toBeNull();
    });
});

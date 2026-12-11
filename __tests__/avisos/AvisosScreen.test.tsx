import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisosScreen } from '@/components/avisos/AvisosScreen';
import type { Notification } from '@/lib/notification-utils';

/**
 * La pantalla «Avisos» desde su interfaz (09 · T8a · S4, S7, S20, S21).
 *
 * Lo que se ancla aquí es lo que el artboard no deja interpretar y lo que el propietario decidió:
 *
 * - la cabecera cuenta con las dos cuentas exactas («2 sin leer · de 7 en total», «Nada sin leer»),
 *   no con las 20 filas cargadas;
 * - «Marcar todo como leído» **no existe** si no hay nada sin leer (09 · P3, nota 1);
 * - «Sin leer» se dice en palabras y la etiqueta accesible de la fila es su frase entera más
 *   «Sin leer» (09 · nota 4);
 * - un deseo añadido abre la lista de quien lo publicó **y ese deseo exacto** (`?wish=`), como hoy
 *   (S16); el deseo eliminado es la única fila que no navega (S21);
 * - el vacío explica qué llegará y ofrece sus dos salidas, con el `?tab=groups` de siempre (S7) y la
 *   ruta nueva `/avisos/grupos` (S21);
 * - un fallo de carga no se lee como una pantalla vacía: dice qué pasó y ofrece «Reintentar»;
 * - el pie es el de S20 y en escritorio (D1) la pantalla es de dos columnas, con la nota de la
 *   tarjeta de ajustes.
 */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

vi.mock('expo-router', () => ({ useRouter: () => router }));

vi.mock('@/lib/supabase', () => ({
    supabase: {
        channel: vi.fn(() => {
            const canal: Record<string, unknown> = {};
            canal.on = vi.fn(() => canal);
            canal.subscribe = vi.fn(() => canal);
            return canal;
        }),
        removeChannel: vi.fn(),
    },
}));

vi.mock('@/lib/notification-utils', () => ({
    getNotifications: vi.fn(),
    getNotificationCounts: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
}));

vi.mock('@/lib/reminder-utils', () => ({
    ensureBirthdayReminders: vi.fn(async () => undefined),
}));

const { getNotifications, getNotificationCounts, markAsRead, markAllAsRead } = await import(
    '@/lib/notification-utils'
);

const AHORA = Date.now();
const hace = (minutos: number) => new Date(AHORA - minutos * 60_000).toISOString();
const ayer = (hora: number, minuto: number) => {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - 1);
    fecha.setHours(hora, minuto, 0, 0);
    return fecha.toISOString();
};

function aviso(extra: Partial<Notification> & { type: string }): Notification {
    return {
        id: `n-${Math.random().toString(36).slice(2, 8)}`,
        user_id: 'yo',
        actor_id: 'actor-javier',
        is_read: false,
        created_at: hace(20),
        metadata: {},
        actor: { display_name: 'Javier', avatar_url: '🎸' },
        group: { name: 'Familia Martín' },
        ...extra,
    } as unknown as Notification;
}

const LISTA = [
    aviso({
        id: 'n-1',
        type: 'wish_added',
        wish_id: 'wish-9',
        wish: { title: 'El infinito en un junco' },
        created_at: hace(20),
    }),
    aviso({
        id: 'n-2',
        type: 'wish_reserved',
        actor: { display_name: 'La abuela Carmen', avatar_url: '👵' },
        wish: { title: 'Cafetera italiana de 6 tazas' },
        created_at: hace(120),
    }),
    aviso({
        id: 'n-3',
        type: 'wish_added',
        is_read: true,
        actor: { display_name: 'Marta', avatar_url: '📚' },
        wish: { title: 'Set de rotuladores de punta pincel' },
        created_at: hace(300),
    }),
    aviso({
        id: 'n-4',
        type: 'wish_reserved',
        is_read: true,
        wish: { title: 'Auriculares inalámbricos' },
        created_at: ayer(18, 40),
    }),
];

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function ancho(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

function pintar(props: Partial<React.ComponentProps<typeof AvisosScreen>> = {}) {
    return render(<AvisosScreen userId="yo" {...props} />);
}

beforeEach(() => {
    vi.clearAllMocks();
    ancho(390);
    vi.mocked(getNotifications).mockResolvedValue(LISTA);
    vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 2, total: 7 });
    vi.mocked(markAsRead).mockResolvedValue(undefined as never);
    vi.mocked(markAllAsRead).mockResolvedValue(undefined as never);
});

afterEach(() => {
    if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
});

describe('la cabecera y el hilo (09 · P1)', () => {
    it('cuenta con las dos cuentas exactas y pide sólo 20 filas', async () => {
        pintar();

        await screen.findByTestId('avisos-summary');
        expect(screen.getByTestId('avisos-summary')).toHaveTextContent('2 sin leer · de 7 en total');
        expect(getNotifications).toHaveBeenCalledWith('yo', 20);
        expect(getNotificationCounts).toHaveBeenCalledWith('yo');
    });

    it('agrupa por días con su cuenta y pinta el pie de S20', async () => {
        pintar();

        expect(await screen.findByText('Hoy')).toBeInTheDocument();
        expect(screen.getByText('3 avisos')).toBeInTheDocument();
        expect(screen.getByText('Ayer')).toBeInTheDocument();
        expect(screen.getByText('1 aviso')).toBeInTheDocument();
        expect(screen.getByText('Se muestran los últimos 20 avisos.')).toBeInTheDocument();
    });

    it('cada fila es su frase, con el grupo y la hora aparte', async () => {
        pintar();

        expect(
            await screen.findByLabelText('Javier ha añadido «El infinito en un junco». Sin leer'),
        ).toBeInTheDocument();
        expect(screen.getByText('hace 20 min')).toBeInTheDocument();
        expect(screen.getByText('ayer, 18:40')).toBeInTheDocument();
        expect(screen.getAllByText('Familia Martín').length).toBeGreaterThan(0);
    });

    it('«Sin leer» se dice en palabras y la etiqueta de la fila lo incluye (09 · nota 4)', async () => {
        pintar();

        await screen.findByTestId('avisos-summary');
        // Dos filas sin leer, dos píldoras.
        expect(screen.getAllByText('Sin leer')).toHaveLength(2);
        expect(
            screen.getByRole('link', {
                name: 'Javier ha añadido «El infinito en un junco». Sin leer',
            }),
        ).toBeInTheDocument();
        // La fila leída no lleva la palabra.
        expect(
            screen.getByLabelText('Marta ha añadido «Set de rotuladores de punta pincel».'),
        ).toBeInTheDocument();
    });

    it('la entrada a «Avisos por grupo» lleva a la ruta nueva (S21)', async () => {
        pintar();

        await screen.findByText('Avisos por grupo');
        fireEvent.click(screen.getByText('Avisos por grupo'));

        expect(router.push).toHaveBeenCalledWith('/avisos/grupos');
    });
});

describe('lo que navega y lo que no (S16, S21)', () => {
    it('un deseo añadido se marca leído y abre ese deseo exacto', async () => {
        pintar();

        fireEvent.click(
            await screen.findByRole('link', {
                name: 'Javier ha añadido «El infinito en un junco». Sin leer',
            }),
        );

        await waitFor(() => {
            expect(markAsRead).toHaveBeenCalledWith('n-1');
            expect(router.push).toHaveBeenCalledWith({
                pathname: '/wishlist/[id]',
                params: { id: 'actor-javier', name: 'Javier', wish: 'wish-9' },
            });
        });
    });

    it('un deseo reservado se marca leído pero no navega', async () => {
        pintar();

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'La abuela Carmen ha reservado «Cafetera italiana de 6 tazas». Sin leer',
            }),
        );

        await waitFor(() => expect(markAsRead).toHaveBeenCalledWith('n-2'));
        expect(router.push).not.toHaveBeenCalled();
    });

    it('el deseo eliminado no es un enlace y lo dice con el grupo fuera', async () => {
        vi.mocked(getNotifications).mockResolvedValue([
            aviso({
                id: 'n-5',
                type: 'wish_deleted_by_owner',
                is_read: true,
                actor: { display_name: 'Marta', avatar_url: '📚' },
                wish: { title: 'Lámpara de mesa de madera' },
                created_at: hace(30),
            }),
        ]);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 1 });

        pintar();

        const fila = await screen.findByLabelText(
            'Marta ha eliminado «Lámpara de mesa de madera», que tenías reservada.',
        );
        expect(fila).toBeInTheDocument();
        expect(screen.getByText('No hace falta que la compres')).toBeInTheDocument();
        // No es un control: ni enlace ni botón, aunque la pantalla tenga la entrada a los ajustes.
        expect(
            screen.queryByRole('link', {
                name: 'Marta ha eliminado «Lámpara de mesa de madera», que tenías reservada.',
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: 'Marta ha eliminado «Lámpara de mesa de madera», que tenías reservada.',
            }),
        ).not.toBeInTheDocument();

        fireEvent.click(fila);
        expect(markAsRead).not.toHaveBeenCalled();
        expect(router.push).not.toHaveBeenCalled();
    });
});

describe('marcar todo como leído (09 · P1 y P3)', () => {
    it('con algo sin leer, marca todo y la cabecera pasa a «Nada sin leer»', async () => {
        pintar();

        const boton = await screen.findByRole('button', { name: 'Marcar todo como leído' });
        fireEvent.click(boton);

        await waitFor(() => expect(markAllAsRead).toHaveBeenCalledWith('yo'));
        expect(await screen.findByText('Nada sin leer')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).not.toBeInTheDocument();
        expect(screen.queryByText('Sin leer')).not.toBeInTheDocument();
    });

    it('sin nada sin leer, el botón no se pinta (09 · P3, nota 1)', async () => {
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 4 });

        pintar();

        expect(await screen.findByText('Nada sin leer')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).not.toBeInTheDocument();
    });
});

describe('el vacío (09 · P3)', () => {
    beforeEach(() => {
        vi.mocked(getNotifications).mockResolvedValue([]);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 0 });
    });

    it('explica qué llegará, sin «Marcar todo como leído» ni pie', async () => {
        pintar();

        expect(await screen.findByText('Todavía no hay avisos')).toBeInTheDocument();
        expect(
            screen.getByText(
                'Aquí verás cuando alguien añada un deseo, cuando reserven uno y cuando se acerque un cumpleaños. De momento no ha pasado nada.',
            ),
        ).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).not.toBeInTheDocument();
        expect(screen.queryByText('Se muestran los últimos 20 avisos.')).not.toBeInTheDocument();
    });

    it('«Ver mis grupos» usa el `?tab=groups` de siempre (S7)', async () => {
        pintar();

        fireEvent.click(await screen.findByRole('button', { name: 'Ver mis grupos' }));

        expect(router.push).toHaveBeenCalledWith('/?tab=groups');
    });

    it('«Ajustes de avisos» lleva a la ruta nueva (S21)', async () => {
        pintar();

        fireEvent.click(await screen.findByRole('button', { name: 'Ajustes de avisos' }));

        expect(router.push).toHaveBeenCalledWith('/avisos/grupos');
    });
});

describe('la carga y el fallo', () => {
    it('mientras carga anuncia «Cargando avisos» y no pinta la lista', () => {
        vi.mocked(getNotifications).mockReturnValue(new Promise(() => {}));

        pintar();

        expect(screen.getByTestId('avisos-loading')).toBeInTheDocument();
        expect(screen.getByText('Cargando avisos')).toBeInTheDocument();
        expect(screen.queryByText('Hoy')).not.toBeInTheDocument();
    });

    it('si falla, lo dice y «Reintentar» vuelve a pedir los datos', async () => {
        vi.mocked(getNotifications).mockRejectedValueOnce(new Error('sin red'));

        pintar();

        expect(
            await screen.findByText('No se han podido cargar los avisos. Inténtalo de nuevo.'),
        ).toBeInTheDocument();
        // Un fallo no es una pantalla vacía.
        expect(screen.queryByText('Todavía no hay avisos')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

        expect(await screen.findByText('Hoy')).toBeInTheDocument();
        expect(getNotifications).toHaveBeenCalledTimes(2);
    });
});

describe('escritorio (09 · D1)', () => {
    beforeEach(() => ancho(1280));

    it('es de dos columnas y la tarjeta de ajustes lleva la nota de D1', async () => {
        pintar();

        expect(await screen.findByText('Lo que cambies aquí solo te afecta a ti.')).toBeInTheDocument();
        // La entrada del móvil no se pinta en escritorio: su sitio es la tarjeta.
        expect(screen.queryByText('Elige qué te avisamos de cada grupo')).not.toBeInTheDocument();
        expect(screen.getByText('Se muestran los últimos 20 avisos.')).toBeInTheDocument();
    });

    it('la tarjeta «Avisos por grupo» lleva a la ruta nueva', async () => {
        pintar();

        fireEvent.click(await screen.findByText('Lo que cambies aquí solo te afecta a ti.'));

        expect(router.push).toHaveBeenCalledWith('/avisos/grupos');
    });
});

describe('los huecos de T8d y T8e', () => {
    // Revisión `review-8ae60a484079e136` · R2-001: sin el hueco de celebraciones, los cumpleaños no
    // se pierden: siguen en el hilo.
    it('sin el hueco de celebraciones, el cumpleaños sigue en la lista por días', async () => {
        vi.mocked(getNotifications).mockResolvedValue([
            aviso({ type: 'birthday', metadata: { event_date: '2099-01-09', honoree_id: 'pablo' } }),
        ]);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 1, total: 1 });

        pintar();

        expect(await screen.findByText(/cumple años pronto/)).toBeInTheDocument();
        expect(screen.queryByTestId('avisos-empty')).toBeNull();
    });

    it('pinta «Próximas celebraciones» encima del hilo, en el móvil', async () => {
        pintar({ celebrations: () => <div>Próximas celebraciones (T8d)</div> });

        expect(await screen.findByText('Próximas celebraciones (T8d)')).toBeInTheDocument();
    });

    it('coloca la fila de Novedades en el tramo que le toca por fecha', async () => {
        pintar({
            updatesRow: {
                createdAt: ayer(9, 0),
                node: <div>Novedades de la app (T8e)</div>,
            },
        });

        await screen.findByText('Ayer');
        // El nodo de T8e se pinta dentro de «Ayer», no colgando del final del hilo.
        expect(screen.getByTestId('aviso-dia-yesterday')).toHaveTextContent(
            'Novedades de la app (T8e)',
        );
        expect(screen.getByTestId('aviso-dia-today')).not.toHaveTextContent(
            'Novedades de la app (T8e)',
        );
    });

    it('sin avisos manda el vacío de P3: ni hilo ni fila de Novedades', async () => {
        // S20 («… y el vacío») y 09 · P3: el vacío explica qué llegará y ofrece sus dos salidas, y P3
        // **no dibuja la fila de Novedades**. Antes esta prueba fijaba lo contrario —un tramo del día
        // con la novedad y sin vacío—: `AvisosTab` siempre pasa `updatesRow` (hay entradas en
        // `lib/updates.ts`), así que esa regla dejaba a una cuenta sin avisos sin su pantalla de P3 y
        // con un hilo de una sola fila sintética. La novedad sigue pintándose cuando hay avisos
        // reales (la prueba de arriba, «coloca la fila de Novedades en el tramo que le toca»).
        vi.mocked(getNotifications).mockResolvedValue([]);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 0 });

        pintar({
            updatesRow: {
                createdAt: ayer(9, 0),
                node: <div>Novedades de la app (T8e)</div>,
            },
        });

        expect(await screen.findByTestId('avisos-empty')).toBeInTheDocument();
        expect(screen.queryByText('Novedades de la app (T8e)')).not.toBeInTheDocument();
        expect(screen.queryByTestId('aviso-dia-yesterday')).not.toBeInTheDocument();
    });
});

describe('la suscripción en tiempo real', () => {
    it('se abre con el filtro de la persona y se cierra al desmontar', async () => {
        const { supabase } = await import('@/lib/supabase');

        const { unmount } = pintar();
        await screen.findByText('Hoy');

        expect(supabase.channel).toHaveBeenCalledTimes(1);
        const canal = vi.mocked(supabase.channel).mock.results[0].value as {
            on: ReturnType<typeof vi.fn>;
            subscribe: ReturnType<typeof vi.fn>;
        };
        expect(canal.on).toHaveBeenCalledWith(
            'postgres_changes',
            expect.objectContaining({
                schema: 'public',
                table: 'notifications',
                filter: 'user_id=eq.yo',
            }),
            expect.any(Function),
        );
        expect(canal.subscribe).toHaveBeenCalled();

        unmount();
        await act(async () => undefined);
        expect(supabase.removeChannel).toHaveBeenCalledWith(canal);
    });
});

import React, { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResponsiveLayout, useAvisosUnreadRefresh } from '@/components/ResponsiveLayout';
import {
    TourTargetProvider,
    useTourTarget,
    useTourTargetRegistry,
} from '@/components/tour/TourTargetProvider';
import type { TargetRegistry } from '@/lib/tour/targets';
import { getNotificationCounts } from '@/lib/notification-utils';
import { ensureBirthdayReminders } from '@/lib/reminder-utils';

/**
 * La cuarta pestaña «Avisos» y lo que la campana se llevó consigo (09 · P1/P3/D1 · T8c · S7, S20,
 * S21).
 *
 * Lo que se ancla aquí, y por qué cada cosa:
 *
 * 1. **El número de sin leer va en palabras en el nombre accesible** («Avisos, 2 sin leer»): la
 *    píldora es un número pintado y no puede ser la única señal (09 · nota 4). Sin nada sin leer
 *    **no hay píldora**, pero la pestaña sigue estando y se llama «Avisos» (09 · P3).
 * 2. **El orden es Mi lista · Personas · Avisos · Perfil** (S20), en la tablist de escritorio y en
 *    el dock del móvil, con **las mismas palabras en las dos formas** (L77): «Mi lista» y «Perfil»
 *    en lugar de «Mis deseos»/«Deseos» y «Mi perfil», y la etiqueta visible siempre igual que el
 *    nombre accesible. Los ids internos (`wishlist`, `profile`), los `?tab=` y los objetivos del
 *    tour no cambian (S7).
 * 3. **La campana ya no está**: su «Ver notificaciones» no existe en ninguna de las dos formas.
 * 4. **La generación de avisos de cumpleaños/onomástico no se fue con ella**: es la misma llamada
 *    best-effort, una por montaje del armazón, que hacía `NotificationMenu` — y el armazón es lo que
 *    monta toda pantalla con sesión, así que la ficha de grupo sigue disparándola (su e2e espera la
 *    respuesta del RPC al cargar la página).
 * 5. **El objetivo del tour `notificaciones` vive ahora en la pestaña** y se mide igual en las dos
 *    formas (S7/S21: los ids del tour se conservan hasta T11).
 * 6. **El número se puede refrescar desde dentro de la pantalla**: el armazón comparte el `refresh`
 *    de `useUnreadAvisos` para que «Marcar todo como leído» no dependa de que llegue el eco de tiempo
 *    real.
 */

const routerReplace = vi.fn();

vi.mock('expo-router', () => ({
    useRouter: () => ({ push: vi.fn(), replace: routerReplace, back: vi.fn() }),
}));

// El canal de tiempo real y las cuentas exactas son lo único que el armazón pregunta a Supabase.
vi.mock('@/lib/supabase', () => ({
    supabase: {
        channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn() })),
        removeChannel: vi.fn(),
    },
}));

vi.mock('@/lib/notification-utils', () => ({
    getNotificationCounts: vi.fn(async () => ({ unread: 0, total: 0 })),
}));

vi.mock('@/lib/reminder-utils', () => ({
    ensureBirthdayReminders: vi.fn(async () => undefined),
}));

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 0 });
});

afterEach(() => {
    if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
    } else {
        delete (window as unknown as Record<string, unknown>).innerWidth;
    }
});

/** El armazón con un `refresh` de avisos a mano, como lo monta la portada. */
function Arnes({
    onRefresh,
    onCambiarPestana = vi.fn(),
    account,
}: {
    onRefresh?: (refresh: () => void) => void;
    onCambiarPestana?: (tab: 'inicio' | 'wishlist' | 'groups' | 'avisos' | 'profile') => void;
    account?: { name: string; avatar: string };
}) {
    return (
        <ResponsiveLayout
            userId="user-1"
            activeTab="wishlist"
            setActiveTab={onCambiarPestana}
            onSignOut={vi.fn()}
            account={account}
        >
            <Consumidor onRefresh={onRefresh} />
            <div>contenido</div>
        </ResponsiveLayout>
    );
}

/** Una pantalla hija que pide el refresco de la pestaña: así lo hace «Avisos». */
function Consumidor({ onRefresh }: { onRefresh?: (refresh: () => void) => void }) {
    const refresh = useAvisosUnreadRefresh();

    useEffect(() => {
        onRefresh?.(refresh);
    }, [onRefresh, refresh]);

    return null;
}

describe('ResponsiveLayout: la cuarta pestaña «Avisos» en escritorio (09 · D1)', () => {
    it('pinta la pestaña con el número y su nombre accesible lo dice en palabras', async () => {
        anchoDeVentana(1280);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 2, total: 7 });

        render(<Arnes />);

        const tablist = screen.getByRole('tablist', { name: 'Secciones principales' });
        const avisos = await screen.findByRole('tab', { name: 'Avisos, 2 sin leer' });

        expect(tablist).toContainElement(avisos);
        expect(avisos).toHaveAttribute('aria-selected', 'false');
        expect(screen.getByTestId('avisos-badge')).toHaveTextContent('2');
    });

    it('sin nada sin leer no hay píldora, pero la pestaña sigue llamándose Avisos (09 · P3)', async () => {
        anchoDeVentana(1280);

        render(<Arnes />);

        expect(await screen.findByRole('tab', { name: 'Avisos' })).toBeInTheDocument();
        expect(screen.queryByTestId('avisos-badge')).toBeNull();
    });

    it('va en el orden Inicio · Mi lista · Personas · Avisos (T10a, S26)', async () => {
        anchoDeVentana(1280);

        render(<Arnes />);

        await screen.findByRole('tab', { name: 'Avisos' });

        expect(screen.getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'))).toEqual([
            'Inicio',
            'Mi lista',
            'Personas',
            'Avisos',
        ]);
        // Perfil deja de ser pestaña (S26): se abre desde el saludo y el chip de cuenta.
        expect(screen.queryByRole('tab', { name: 'Perfil' })).toBeNull();
    });

    it('tocar la pestaña la elige', async () => {
        anchoDeVentana(1280);
        const onCambiarPestana = vi.fn();

        render(<Arnes onCambiarPestana={onCambiarPestana} />);

        fireEvent.click(await screen.findByRole('tab', { name: 'Avisos' }));

        expect(onCambiarPestana).toHaveBeenCalledWith('avisos');
    });

    it('la campana ya no está en la cabecera', async () => {
        anchoDeVentana(1280);

        render(<Arnes />);

        await screen.findByRole('tab', { name: 'Avisos' });

        expect(screen.queryByLabelText('Ver notificaciones')).toBeNull();
    });
});

describe('ResponsiveLayout: la cuarta pestaña «Avisos» en el dock del móvil (09 · P1)', () => {
    it('lleva su icono, su etiqueta y el número en palabras en el nombre accesible', async () => {
        anchoDeVentana(375);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 1, total: 4 });

        render(<Arnes />);

        const avisos = await screen.findByRole('button', { name: 'Avisos, 1 sin leer' });

        expect(avisos).toHaveTextContent('Avisos');
        expect(screen.getByTestId('avisos-badge')).toHaveTextContent('1');
        expect(screen.queryByRole('tablist')).toBeNull();
    });

    it('el dock tiene cuatro botones, en el orden Inicio · Mi lista · Personas · Avisos', async () => {
        anchoDeVentana(375);

        render(<Arnes />);

        await screen.findByRole('button', { name: 'Avisos' });

        expect(screen.getAllByRole('button').map((boton) => boton.getAttribute('aria-label'))).toEqual([
            'Inicio',
            'Mi lista',
            'Personas',
            'Avisos',
        ]);
        expect(screen.queryByRole('button', { name: 'Perfil' })).toBeNull();
    });

    it('sin nada sin leer no hay píldora', async () => {
        anchoDeVentana(375);

        render(<Arnes />);

        expect(await screen.findByRole('button', { name: 'Avisos' })).toBeInTheDocument();
        expect(screen.queryByTestId('avisos-badge')).toBeNull();
    });

    it('tocar la pestaña la elige', async () => {
        anchoDeVentana(375);
        const onCambiarPestana = vi.fn();

        render(<Arnes onCambiarPestana={onCambiarPestana} />);

        fireEvent.click(await screen.findByRole('button', { name: 'Avisos' }));

        expect(onCambiarPestana).toHaveBeenCalledWith('avisos');
    });

    it('la campana ya no está en la cabecera', async () => {
        anchoDeVentana(375);

        render(<Arnes />);

        await screen.findByRole('button', { name: 'Avisos' });

        expect(screen.queryByLabelText('Ver notificaciones')).toBeNull();
    });
});

describe('ResponsiveLayout: las cuatro pestañas dicen lo mismo que se oye (S20, L77)', () => {
    const ETIQUETAS = ['Inicio', 'Mi lista', 'Personas', 'Avisos'];

    it.each(ETIQUETAS)('en la tablist de escritorio, «%s» se ve y se anuncia igual', async (etiqueta) => {
        anchoDeVentana(1280);

        render(<Arnes />);

        expect(await screen.findByRole('tab', { name: etiqueta })).toHaveTextContent(etiqueta);
    });

    it.each(ETIQUETAS)('en el dock del móvil, «%s» se ve y se anuncia igual', async (etiqueta) => {
        anchoDeVentana(375);

        render(<Arnes />);

        expect(await screen.findByRole('button', { name: etiqueta })).toHaveTextContent(etiqueta);
    });

    it('no queda ninguna pestaña con los nombres viejos en ninguna de las dos formas', async () => {
        anchoDeVentana(1280);
        const escritorio = render(<Arnes />);

        await screen.findByRole('tab', { name: 'Avisos' });
        for (const viejo of ['Mis deseos', 'Mi perfil', 'Perfil']) {
            expect(screen.queryByRole('tab', { name: viejo })).toBeNull();
        }
        escritorio.unmount();

        anchoDeVentana(375);
        render(<Arnes />);

        await screen.findByRole('button', { name: 'Avisos' });
        for (const viejo of ['Deseos', 'Mis deseos', 'Mi perfil', 'Perfil']) {
            expect(screen.queryByRole('button', { name: viejo })).toBeNull();
        }
    });
});

describe('ResponsiveLayout: Inicio y Perfil (T10a, S26)', () => {
    it('tocar Inicio elige la pestaña inicio en las dos formas', async () => {
        anchoDeVentana(1280);
        const onCambiarPestana = vi.fn();
        const escritorio = render(<Arnes onCambiarPestana={onCambiarPestana} />);

        fireEvent.click(await screen.findByRole('tab', { name: 'Inicio' }));
        expect(onCambiarPestana).toHaveBeenCalledWith('inicio');
        escritorio.unmount();

        anchoDeVentana(375);
        render(<Arnes onCambiarPestana={onCambiarPestana} />);

        fireEvent.click(await screen.findByRole('button', { name: 'Inicio' }));
        expect(onCambiarPestana).toHaveBeenCalledTimes(2);
    });

    it('el chip de cuenta del escritorio (avatar y nombre) abre Perfil', async () => {
        anchoDeVentana(1280);
        const onCambiarPestana = vi.fn();

        render(<Arnes onCambiarPestana={onCambiarPestana} account={{ name: 'Lucía', avatar: '🌻' }} />);

        const chip = await screen.findByTestId('account-chip');
        expect(chip).toHaveTextContent('🌻');
        expect(chip).toHaveTextContent('Lucía');
        expect(chip).toHaveAccessibleName(/Lucía/);

        fireEvent.click(chip);
        expect(onCambiarPestana).toHaveBeenCalledWith('profile');
    });

    it('en móvil no hay chip de cuenta: Perfil se abre desde el saludo de Inicio', async () => {
        anchoDeVentana(375);

        render(<Arnes account={{ name: 'Lucía', avatar: '🌻' }} />);

        await screen.findByRole('button', { name: 'Avisos' });
        expect(screen.queryByTestId('account-chip')).toBeNull();
    });
});

describe('ResponsiveLayout: los avisos de cumpleaños siguen generándose (S7)', () => {
    it('pide la generación una vez al montar, como hacía la campana', async () => {
        anchoDeVentana(1280);

        render(<Arnes />);

        await waitFor(() => expect(ensureBirthdayReminders).toHaveBeenCalledTimes(1));
    });
});

describe('ResponsiveLayout: el número de la pestaña se puede refrescar desde dentro', () => {
    it('comparte el `refresh` de las cuentas exactas con la pantalla de Avisos', async () => {
        anchoDeVentana(1280);
        let refrescar: (() => void) | undefined;

        render(<Arnes onRefresh={(refresh) => (refrescar = refresh)} />);

        await waitFor(() => expect(getNotificationCounts).toHaveBeenCalledTimes(1));

        await act(async () => {
            refrescar?.();
        });

        await waitFor(() => expect(getNotificationCounts).toHaveBeenCalledTimes(2));
    });
});

describe('ResponsiveLayout: el objetivo del tour «notificaciones» vive en la pestaña (S7, S21)', () => {
    const IDS = ['notificaciones'] as const;

    function Sonda({ registroRef }: { registroRef: { current: TargetRegistry | null } }) {
        const registro = useTourTargetRegistry();

        useEffect(() => {
            registroRef.current = registro;
        }, [registroRef, registro]);

        return null;
    }

    function Portada() {
        const deseos = useTourTarget('tab-deseos');
        const grupos = useTourTarget('tab-grupos');
        const avisos = useTourTarget('notificaciones');
        const perfil = useTourTarget('tab-perfil');

        return (
            <ResponsiveLayout
                userId="user-1"
                activeTab="wishlist"
                setActiveTab={vi.fn()}
                onSignOut={vi.fn()}
                account={{ name: 'Lucía', avatar: '🌻' }}
                objetivosPestanas={{ deseos, grupos, avisos, perfil }}
            >
                <div>la portada</div>
            </ResponsiveLayout>
        );
    }

    it.each([
        { ancho: 1280, forma: 'escritorio' },
        { ancho: 375, forma: 'móvil' },
    ])('se mide en las dos formas ($forma)', async ({ ancho }) => {
        anchoDeVentana(ancho);
        const registroRef: { current: TargetRegistry | null } = { current: null };

        render(
            <TourTargetProvider>
                <Sonda registroRef={registroRef} />
                <Portada />
            </TourTargetProvider>
        );

        await screen.findByLabelText('Avisos');
        await act(async () => {
            await registroRef.current?.refresh();
        });

        for (const id of IDS) {
            expect(
                registroRef.current?.measure(id),
                `La pestaña de Avisos no registró «${id}»`
            ).not.toBeNull();
        }
    });
});

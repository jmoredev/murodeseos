import React, { useEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResponsiveLayout } from '@/components/ResponsiveLayout';
import {
    TourTargetProvider,
    useTourTarget,
    useTourTargetRegistry,
} from '@/components/tour/TourTargetProvider';
import type { TargetRegistry } from '@/lib/tour/targets';

/**
 * Las pestañas llevan ahora los objetivos del tour esparcidos en cada `Pressable` (S7). Este test
 * existe para lo que **no** puede cambiar con eso:
 *
 * 1. La semántica de pestañas: en escritorio, una `tablist` con `role="tab"` y `aria-selected`; en
 *    móvil, botones con `accessibilityState.selected`. Es lo que usan los lectores de pantalla y lo
 *    que T7 necesita para el dock, así que una props de más no puede haberlo pisado.
 * 2. Que las dos formas midan los cuatro ids (los tres `tab-*` y `notificaciones`, que desde T8c vive
 *    en la pestaña «Avisos»): el guion del tour no sabe si está en un móvil o en un escritorio, y el
 *    hueco tiene que encontrar la pestaña que de verdad está en pantalla. Los objetivos los pone la
 *    portada —como `app/index.tsx`— y el layout sólo los esparce en cada `Pressable`; por eso la
 *    prueba de registro monta la portada, no sólo el layout.
 */

const RAIZ = 'muro';

// `ResponsiveLayout` pregunta las dos cuentas de avisos y abre un canal de realtime al montar. Aquí
// no se prueba nada de eso —ya tiene su propia prueba—, así que se sustituye por dobles locales para
// que la pantalla se pinte sin red.
vi.mock('@/lib/supabase', () => ({
    supabase: {
        channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn() })),
        removeChannel: vi.fn(),
    },
}));

vi.mock('@/lib/notification-utils', () => ({
    getNotifications: vi.fn(async () => []),
    getNotificationCounts: vi.fn(async () => ({ unread: 0, total: 0 })),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
}));

vi.mock('@/lib/reminder-utils', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/reminder-utils')>();

    return { ...actual, ensureBirthdayReminders: vi.fn(async () => {}) };
});

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

afterEach(() => {
    if (originalInnerWidth) {
        Object.defineProperty(window, 'innerWidth', originalInnerWidth);
    } else {
        delete (window as unknown as Record<string, unknown>).innerWidth;
    }
});

/** Deja el registro del proveedor a mano del test, sin preguntar por dentro de la pantalla. */
function SondaDeRegistro({ registroRef }: { registroRef: { current: TargetRegistry | null } }) {
    const registro = useTourTargetRegistry();

    useEffect(() => {
        registroRef.current = registro;
    }, [registroRef, registro]);

    return null;
}

function Pintar({
    registroRef,
    onCambiarPestana = vi.fn(),
}: {
    registroRef: { current: TargetRegistry | null };
    onCambiarPestana?: (tab: 'inicio' | 'wishlist' | 'groups' | 'avisos' | 'profile') => void;
}) {
    return (
        <TourTargetProvider>
            <SondaDeRegistro registroRef={registroRef} />
            <Portada onCambiarPestana={onCambiarPestana} />
        </TourTargetProvider>
    );
}

/**
 * La portada: dueña de los cuatro objetivos, que le pasa al layout como hace `app/index.tsx` (S7).
 *
 * Van aquí y no dentro de `ResponsiveLayout` porque una sub-ruta pinta el mismo layout: si también
 * registrara los mismos ids, su desmontaje borraría el alta de la portada.
 */
function Portada({
    onCambiarPestana,
}: {
    onCambiarPestana: (tab: 'inicio' | 'wishlist' | 'groups' | 'avisos' | 'profile') => void;
}) {
    const deseos = useTourTarget('tab-deseos');
    const grupos = useTourTarget('tab-grupos');
    const avisos = useTourTarget('notificaciones');
    const perfil = useTourTarget('tab-perfil');

    return (
        <ResponsiveLayout
            userId="user-1"
            activeTab="wishlist"
            setActiveTab={onCambiarPestana}
            onSignOut={vi.fn()}
            account={{ name: 'Lucía', avatar: '🌻' }}
            objetivosPestanas={{ deseos, grupos, avisos, perfil }}
        >
            <div>{RAIZ}</div>
        </ResponsiveLayout>
    );
}

describe('ResponsiveLayout: la tablist de escritorio sigue siendo la de siempre', () => {
    it('mantiene los roles de pestaña y marca la activa', async () => {
        anchoDeVentana(1280);
        const { container } = render(<Pintar registroRef={{ current: null }} />);

        expect(screen.getByRole('tablist', { name: 'Secciones principales' })).toBeInTheDocument();
        // T10a/S26: la barra es Inicio · Mi lista · Personas · Avisos. El valor de la URL sigue
        // siendo `wishlist` y el id del tour, `tab-deseos` (S7).
        expect(screen.getByRole('tab', { name: 'Inicio' })).toHaveAttribute('aria-selected', 'false');
        expect(screen.getByRole('tab', { name: 'Mi lista' })).toHaveAttribute('aria-selected', 'true');
        // T6a: la pestaña de grupos pasa a llamarse «Personas» (07, S17); el valor de la URL sigue
        // siendo `groups` y el id del tour, `tab-grupos` (S7).
        expect(screen.getByRole('tab', { name: 'Personas' })).toHaveAttribute('aria-selected', 'false');
        // T8c: «Avisos» es la cuarta pestaña (S20). Perfil deja de ser pestaña en T10a (S26).
        expect(screen.getByRole('tab', { name: 'Avisos' })).toHaveAttribute('aria-selected', 'false');
        expect(screen.queryByRole('tab', { name: 'Perfil' })).toBeNull();

        // El contenido sigue donde estaba.
        expect(container.textContent).toContain(RAIZ);
    });

    it('registra los cuatro objetivos de la tablist de escritorio', async () => {
        anchoDeVentana(1280);
        const registroRef: { current: TargetRegistry | null } = { current: null };
        render(<Pintar registroRef={registroRef} />);

        await act(async () => {
            await registroRef.current?.refresh();
        });

        for (const id of ['tab-deseos', 'tab-grupos', 'notificaciones', 'tab-perfil']) {
            expect(registroRef.current?.measure(id), `La pestaña «${id}» no se ha registrado`).not.toBeNull();
        }
    });
});

describe('ResponsiveLayout: el dock de móvil sigue siendo el de siempre', () => {
    it('mantiene los botones con su etiqueta y su toque', async () => {
        anchoDeVentana(375);
        const onCambiarPestana = vi.fn();
        render(<Pintar registroRef={{ current: null }} onCambiarPestana={onCambiarPestana} />);

        expect(screen.queryByRole('tablist')).toBeNull();

        // En móvil las pestañas son botones del dock, con la etiqueta de S20 (L77). Las clases de
        // NativeWind no llegan al DOM en las pruebas (se compilan en el empaquetado), así que lo
        // que se ancla aquí es la semántica que sí se puede leer: el nombre y el toque.
        expect(screen.getByRole('button', { name: 'Inicio' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Mi lista' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Avisos' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Perfil' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Personas' }));

        expect(onCambiarPestana).toHaveBeenCalledWith('groups');
    });

    it('registra los tres objetivos del dock de móvil (Perfil ya no es pestaña)', async () => {
        anchoDeVentana(375);
        const registroRef: { current: TargetRegistry | null } = { current: null };
        render(<Pintar registroRef={registroRef} />);

        await act(async () => {
            await registroRef.current?.refresh();
        });

        // `tab-perfil` sigue vivo (S7) pero su sitio es el saludo de Inicio y el chip del escritorio;
        // en el dock móvil no hay pestaña de Perfil (S26). Su registro se prueba en
        // `__tests__/inicio/InicioScreen.test.tsx`.
        for (const id of ['tab-deseos', 'tab-grupos', 'notificaciones']) {
            expect(registroRef.current?.measure(id), `La pestaña «${id}» no se ha registrado`).not.toBeNull();
        }
        expect(registroRef.current?.measure('tab-perfil')).toBeNull();
    });
});

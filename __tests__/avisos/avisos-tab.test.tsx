import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { AvisosTab } from '@/components/avisos/AvisosTab';
import type { Notification } from '@/lib/notification-utils';

/**
 * La pestaña Avisos con sus dos huecos conectados (T8d, T8e · S20, S21): «Próximas celebraciones»
 * arriba, alimentada con los avisos que ya cargó la pantalla, sin repetirse en la lista por días, y la
 * fila de «Novedades de la app».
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

const { getNotifications, getNotificationCounts } = await import('@/lib/notification-utils');

function enDias(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    const mm = String(fecha.getMonth() + 1).padStart(2, '0');
    const dd = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mm}-${dd}`;
}

const AVISOS = [
    {
        id: 'n-deseo',
        user_id: 'yo',
        actor_id: 'actor-javier',
        type: 'wish_added',
        is_read: false,
        created_at: new Date().toISOString(),
        wish_id: 'w1',
        metadata: { wish_title: 'El infinito en un junco' },
        actor: { display_name: 'Javier', avatar_url: '🎸' },
        group: { name: 'Familia Martín' },
    },
    {
        id: 'n-cumple',
        user_id: 'yo',
        actor_id: 'actor-pablo',
        type: 'birthday',
        is_read: false,
        created_at: new Date().toISOString(),
        metadata: { event_date: enDias(7), honoree_id: 'pablo', honoree_display_name: 'Pablo' },
        actor: { display_name: 'Pablo', avatar_url: '🎂' },
        group: { name: 'Familia Martín' },
    },
] as unknown as Notification[];

describe('la pestaña Avisos (T8d, T8e)', () => {
    it('pinta las próximas celebraciones y no repite el cumpleaños en la lista por días', async () => {
        vi.mocked(getNotifications).mockResolvedValue(AVISOS);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 2, total: 2 });

        render(<AvisosTab userId="yo" />);

        expect(await screen.findByText('Próximas celebraciones')).toBeInTheDocument();
        expect(screen.getByLabelText(/El infinito en un junco/)).toBeInTheDocument();
        expect(screen.queryByText(/cumple años pronto/)).toBeNull();
    });

    it('pinta la fila de «Novedades de la app»', async () => {
        vi.mocked(getNotifications).mockResolvedValue(AVISOS);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 2, total: 2 });

        render(<AvisosTab userId="yo" />);

        expect(await screen.findByText('Próximas celebraciones')).toBeInTheDocument();
        expect(screen.getAllByText(/Novedades de la app/).length).toBeGreaterThan(0);
    });

    /**
     * S20 («… y el vacío») y 09 · P3: una cuenta sin avisos ve el vacío que explica qué llegará y sus
     * dos salidas, **no** un tramo del día con la fila de Novedades y nada más. `AvisosTab` siempre
     * pasa `updatesRow` (hay entradas en `lib/updates.ts`), así que el vacío no puede depender de que
     * ese hueco venga vacío: la fila de Novedades se cuelga del hilo cuando hay avisos reales, y P3 no
     * la dibuja.
     */
    it('sin avisos reales pinta el vacío de P3 y ninguna fila de Novedades', async () => {
        vi.mocked(getNotifications).mockResolvedValue([]);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 0 });

        render(<AvisosTab userId="yo" />);

        expect(await screen.findByTestId('avisos-empty')).toBeInTheDocument();
        // Ni la fila de Novedades ni el tramo del día que existía sólo para colgarla.
        expect(screen.queryByTestId('novedades-row')).toBeNull();
        expect(screen.queryByTestId('aviso-dia-today')).toBeNull();
    });

    /**
     * Revisión `review-8ae60a484079e136` · R4-001: con sólo celebraciones la pantalla no puede decir
     * «Todavía no hay avisos» debajo de «Próximas celebraciones».
     */
    it('con sólo celebraciones las pinta y no enseña el vacío de P3', async () => {
        vi.mocked(getNotifications).mockResolvedValue([AVISOS[1]]);
        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 1, total: 1 });

        render(<AvisosTab userId="yo" />);

        expect(await screen.findByText('Próximas celebraciones')).toBeInTheDocument();
        expect(screen.queryByTestId('avisos-empty')).toBeNull();
        expect(screen.queryByText('Todavía no hay avisos')).toBeNull();
    });
});

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUnreadAvisos } from '@/lib/avisos/use-unread-avisos';

/**
 * El número de la pestaña (09 · P1 · S20, S21 · T8a).
 *
 * T8c monta la pestaña «Avisos» con este contador, así que lo que se fija aquí es su contrato:
 *
 * - el número sale de la **cuenta exacta** de `notifications` (`getNotificationCounts`), no de las
 *   filas cargadas;
 * - llega solo cuando llega un aviso nuevo (la suscripción de siempre) y también cuando `refresh`
 *   lo pide, que es lo que hace falta después de marcar todo como leído;
 * - se cierra el canal al desmontar, para no dejar suscripciones vivas al cambiar de pestaña.
 */

const canales: { on: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> }[] = [];

vi.mock('@/lib/supabase', () => ({
    supabase: {
        channel: vi.fn(() => {
            const canal = { on: vi.fn(() => canal), subscribe: vi.fn(() => canal) };
            canales.push(canal);
            return canal;
        }),
        removeChannel: vi.fn(),
    },
}));

vi.mock('@/lib/notification-utils', () => ({
    getNotificationCounts: vi.fn(),
}));

const { getNotificationCounts } = await import('@/lib/notification-utils');
const { supabase } = await import('@/lib/supabase');

beforeEach(() => {
    vi.clearAllMocks();
    canales.length = 0;
    vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 2, total: 7 });
});

describe('useUnreadAvisos', () => {
    it('empieza en cero y se queda con la cuenta exacta de la base', async () => {
        const { result } = renderHook(() => useUnreadAvisos('yo'));

        expect(result.current.unread).toBe(0);
        await waitFor(() => expect(result.current.unread).toBe(2));
        expect(result.current.total).toBe(7);
    });

    it('se suscribe a los avisos de esa persona y refresca cuando llega uno', async () => {
        const { result } = renderHook(() => useUnreadAvisos('yo'));
        await waitFor(() => expect(result.current.unread).toBe(2));

        expect(supabase.channel).toHaveBeenCalledTimes(1);
        const canal = canales[0];
        expect(canal.on).toHaveBeenCalledWith(
            'postgres_changes',
            expect.objectContaining({
                schema: 'public',
                table: 'notifications',
                filter: 'user_id=eq.yo',
            }),
            expect.any(Function),
        );

        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 3, total: 8 });
        const alLlegar = canal.on.mock.calls[0][2] as () => void;
        await act(async () => {
            alLlegar();
        });

        expect(result.current.unread).toBe(3);
        expect(result.current.total).toBe(8);
    });

    it('`refresh` vuelve a preguntar la cuenta (lo usa «Marcar todo como leído»)', async () => {
        const { result } = renderHook(() => useUnreadAvisos('yo'));
        await waitFor(() => expect(result.current.unread).toBe(2));

        vi.mocked(getNotificationCounts).mockResolvedValue({ unread: 0, total: 7 });
        await act(async () => {
            await result.current.refresh();
        });

        expect(result.current.unread).toBe(0);
    });

    it('si la cuenta falla no miente con un número inventado', async () => {
        vi.mocked(getNotificationCounts).mockRejectedValue(new Error('sin red'));

        const { result } = renderHook(() => useUnreadAvisos('yo'));

        await waitFor(() => expect(getNotificationCounts).toHaveBeenCalled());
        expect(result.current.unread).toBe(0);
    });

    it('al desmontar se cierra el canal', async () => {
        const { unmount } = renderHook(() => useUnreadAvisos('yo'));
        await waitFor(() => expect(canales[0]?.subscribe).toHaveBeenCalled());

        unmount();

        expect(supabase.removeChannel).toHaveBeenCalledWith(canales[0]);
    });
});

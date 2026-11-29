import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProfileRoute } from '@/components/profile/useProfileRoute';
import { supabase } from '@/lib/supabase';

/**
 * La vuelta de las dos pantallas de apartado (10 · P1/P2, T3b) al índice del perfil.
 *
 * Lo que se ancla aquí es lo que el tramo promete: «‹ Perfil» **siempre** deja al usuario en el
 * índice del perfil (`/?tab=profile`, que S7 mantiene vivo) y, cuando el índice es la pantalla de
 * debajo, vuelve a ella en vez de apilar una copia. Por eso la vuelta es un `dismissTo` del router
 * (descarta pantallas hasta el índice y, si no está en el historial, lo pone en su lugar) y no un
 * `back()` a lo que hubiera antes, que podía ser una pantalla sin relación.
 */

const router = vi.hoisted(() => ({
    back: vi.fn(),
    push: vi.fn(),
    navigate: vi.fn(),
    replace: vi.fn(),
    dismissTo: vi.fn(),
    canGoBack: vi.fn(() => true),
}));

vi.mock('expo-router', () => ({ useRouter: () => router }));

beforeEach(() => {
    vi.clearAllMocks();
    router.canGoBack.mockReturnValue(true);
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-1', email: 'lucia.martin@gmail.com' } },
        error: null,
    } as never);
});

describe('useProfileRoute · la vuelta al índice', () => {
    it('«‹ Perfil» pide el índice del perfil, aunque haya otra pantalla detrás', async () => {
        const { result } = renderHook(() => useProfileRoute());

        await waitFor(() => expect(result.current.userId).toBe('user-1'));

        act(() => result.current.volver());

        expect(router.dismissTo).toHaveBeenCalledWith('/?tab=profile');
        // Ni `back()` a lo que hubiera antes ni un `replace` que apile el índice encima.
        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).not.toHaveBeenCalled();
        expect(router.push).not.toHaveBeenCalled();
    });

    it('sin sesión no hay fila que editar: se vuelve al acceso', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: null },
            error: null,
        } as never);

        const { result } = renderHook(() => useProfileRoute());

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
        expect(result.current.userId).toBeNull();
    });
});

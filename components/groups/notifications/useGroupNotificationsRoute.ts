import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';

/**
 * Lo que necesita la pantalla de avisos del grupo (04 · P3, T7f) para ser una ruta de verdad
 * (`/groups/[id]/avisos`): la sesión de la que salen las preferencias, el nombre del grupo para la
 * vuelta «‹ Familia Martín» y la vuelta a la ficha.
 *
 * La vuelta **prefiere el historial** (`back()`), porque lo normal es llegar desde la ficha y volver
 * a ella sin montarla dos veces. Cuando la pantalla es la **primera** del historial —una dirección
 * abierta en una pestaña nueva, un `page.goto`—, `back()` no tiene a dónde volver y React Navigation
 * avisa de un `GO_BACK` sin atender: ahí se reemplaza por la ficha del grupo, que es la salida
 * correcta. Es el patrón de `/wishlist/add` (`app/wishlist/add/index.tsx`).
 *
 * Sin sesión no se pinta nada: se manda al acceso, como el resto de pantallas que escriben.
 */
export interface NotificationsRouteState {
    userId: string;
    groupName: string;
}

export interface GroupNotificationsRoute {
    /** `null` mientras carga. */
    state: NotificationsRouteState | null;
    /** La carga falló (grupo ilegible o id vacío): hay que decirlo y ofrecer reintentar. */
    failed: boolean;
    retry: () => void;
    volver: () => void;
}

export function useGroupNotificationsRoute(groupId: string): GroupNotificationsRoute {
    const router = useRouter();
    const [state, setState] = useState<NotificationsRouteState | null>(null);
    const [failed, setFailed] = useState(false);
    const [retryNonce, setRetryNonce] = useState(0);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setFailed(false);
            setState(null);

            if (!groupId) {
                // Sin id no hay ni grupo ni avisos que leer: no se pide nada a Supabase.
                if (!cancelled) setFailed(true);
                return;
            }

            try {
                const {
                    data: { user },
                    error: authError,
                } = await supabase.auth.getUser();
                if (cancelled) return;

                // Un fallo al leer la sesión (red, token) no significa que no haya sesión: mandar al
                // acceso tiraría una sesión válida. Se dice y se ofrece reintentar, como la carga.
                if (authError) {
                    console.error('No se pudo leer la sesión de los avisos:', authError);
                    setFailed(true);
                    return;
                }

                if (!user) {
                    router.replace('/login');
                    return;
                }

                const { data, error } = await supabase
                    .from('groups')
                    .select('name')
                    .eq('id', groupId)
                    .maybeSingle();
                if (cancelled) return;

                if (error || !data?.name) {
                    console.error('No se pudo leer el grupo de los avisos:', error);
                    setFailed(true);
                    return;
                }

                setState({ userId: user.id, groupName: data.name });
            } catch (err) {
                if (cancelled) return;
                console.error('No se pudieron cargar los avisos del grupo:', err);
                setFailed(true);
            }
        };

        void load();

        return () => {
            cancelled = true;
        };
    }, [groupId, retryNonce, router]);

    const retry = useCallback(() => setRetryNonce((nonce) => nonce + 1), []);

    const volver = useCallback(() => {
        if (router.canGoBack()) {
            router.back();
            return;
        }
        router.replace(`/groups/${groupId}` as Parameters<typeof router.replace>[0]);
    }, [groupId, router]);

    return { state, failed, retry, volver };
}

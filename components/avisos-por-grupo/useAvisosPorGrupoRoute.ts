import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';

/**
 * Lo que la ruta de «Avisos por grupo» (09 · P6 · T8b · S4, S7, S21) necesita: la sesión de la que
 * salen tus grupos y las tres direcciones de la pantalla.
 *
 * Las reglas, las mismas que en la pantalla del grupo (T7f):
 *
 * 1. **La vuelta prefiere el historial** (`back()`): lo normal es llegar desde Avisos y volver a
 *    Avisos sin montarlo dos veces. Cuando esta pantalla es la **primera** del historial —una
 *    dirección abierta en una pestaña nueva—, `back()` no tiene a dónde volver, así que se va a
 *    `/?tab=avisos`, que ya es la dirección de la pestaña (S21; la pestaña llega en T8c).
 * 2. **Un fallo al leer la sesión no se lee como «sin sesión»** (corrección de la revisión de T7f):
 *    mandar al acceso tiraría una sesión válida, así que se dice y se ofrece reintentar. Sólo un
 *    resultado limpio sin usuario manda a `/login`.
 * 3. **Las direcciones viven aquí**, no en la pantalla: la fila abre `/groups/[id]/avisos` (T7f) y el
 *    vacío sale a `/?tab=groups`, la pestaña de siempre (S7).
 */

export interface AvisosPorGrupoRoute {
    /** `null` mientras carga la sesión. */
    userId: string | null;
    /** La sesión no se pudo leer: hay que decirlo y ofrecer «Reintentar». */
    failed: boolean;
    retry: () => void;
    /** «‹ Avisos»: al historial o, sin él, a `/?tab=avisos`. */
    volver: () => void;
    /** Una fila: `/groups/[id]/avisos`. */
    abrirGrupo: (groupId: string) => void;
    /** El vacío: `/?tab=groups`. */
    abrirGrupos: () => void;
}

export function useAvisosPorGrupoRoute(): AvisosPorGrupoRoute {
    const router = useRouter();
    const [userId, setUserId] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const [retryNonce, setRetryNonce] = useState(0);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setFailed(false);
            setUserId(null);

            try {
                const {
                    data: { user },
                    error,
                } = await supabase.auth.getUser();
                if (cancelled) return;

                if (error) {
                    console.error('No se pudo leer la sesión de los avisos por grupo:', error);
                    setFailed(true);
                    return;
                }

                if (!user) {
                    router.replace('/login');
                    return;
                }

                setUserId(user.id);
            } catch (err) {
                if (cancelled) return;
                console.error('No se pudo leer la sesión de los avisos por grupo:', err);
                setFailed(true);
            }
        };

        void load();

        return () => {
            cancelled = true;
        };
    }, [retryNonce, router]);

    const retry = useCallback(() => setRetryNonce((nonce) => nonce + 1), []);

    const volver = useCallback(() => {
        if (router.canGoBack()) {
            router.back();
            return;
        }
        router.replace('/?tab=avisos' as never);
    }, [router]);

    const abrirGrupo = useCallback(
        (groupId: string) => {
            router.push(`/groups/${groupId}/avisos` as never);
        },
        [router],
    );

    const abrirGrupos = useCallback(() => {
        router.replace('/?tab=groups' as never);
    }, [router]);

    return { userId, failed, retry, volver, abrirGrupo, abrirGrupos };
}

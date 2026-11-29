import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';

/**
 * Lo que necesitan las dos pantallas de apartado (10 · P1/P2) para ser rutas de verdad
 * (`/profile/datos`, `/profile/tallas`): la sesión de la que sale la fila propia y la vuelta al
 * índice por «‹ Perfil».
 *
 * La vuelta va **siempre al índice del perfil** (`/?tab=profile`, que S7 mantiene vivo) y no a «la
 * página anterior»: en un enlace directo o tras recargar, el historial puede tener detrás cualquier
 * otra pantalla, y un `back()` dejaría al usuario donde no estaba. Por eso se usa `dismissTo`, que
 * descarta pantallas hasta el índice y, cuando el índice no está en el historial, lo pone en su
 * lugar: si se llegó desde el índice (el caso normal) se vuelve a él sin apilar una copia, y si no,
 * se aterriza en él igualmente.
 */
export function useProfileRoute() {
    const router = useRouter();
    const [userId, setUserId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        const cargarSesion = async () => {
            try {
                const {
                    data: { user },
                } = await supabase.auth.getUser();

                if (cancelled) return;

                // Sin sesión no hay fila propia que editar: se vuelve al acceso, como el resto de
                // pantallas que escriben en el perfil.
                if (!user) {
                    router.replace('/login');

                    return;
                }

                setUserId(user.id);
            } catch (err) {
                if (cancelled) return;

                console.error('Error leyendo la sesión del perfil:', err);
                router.replace('/login');
            }
        };

        void cargarSesion();

        return () => {
            cancelled = true;
        };
    }, [router]);

    const volver = useCallback(() => {
        router.dismissTo('/?tab=profile' as Parameters<typeof router.replace>[0]);
    }, [router]);

    return { userId, volver };
}

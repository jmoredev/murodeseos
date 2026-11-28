import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';

/**
 * Lo que necesitan las dos pantallas de apartado (10 · P1/P2) para ser rutas de verdad
 * (`/profile/datos`, `/profile/tallas`): la sesión de la que sale la fila propia y la vuelta al
 * índice por «‹ Perfil».
 *
 * La vuelta usa el historial cuando lo hay (el caso normal: se llega desde el índice) y, si no
 * —un enlace directo o una recarga en la pantalla—, vuelve al índice de siempre (`/?tab=profile`,
 * que S7 mantiene vivo). Así el botón nunca deja al usuario en un sitio raro.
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
        if (router.canGoBack()) router.back();
        else router.replace('/?tab=profile' as Parameters<typeof router.replace>[0]);
    }, [router]);

    return { userId, volver };
}

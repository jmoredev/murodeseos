import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useTourActive } from '@/components/tour/TourState';
import { DEMO_GROUP } from '@/lib/tour/demo-data';
import { buildDemoGroupPage } from '@/lib/groups/group-page';
import { GroupPageNotFoundError, loadGroupPage } from '@/lib/groups/load';
import type { GroupPageView } from './GroupPageScreen';

/**
 * Lo que la ficha necesita de la ruta (04 · T7b · S4, S7, S18): la sesión de la que sale tu fila, el
 * modelo ya cargado y la vuelta a «Personas».
 *
 * Sigue las tres reglas de las pantallas de este rediseño:
 *
 * 1. **La vuelta no depende del historial** (`dismissTo('/?tab=groups')`, el patrón de «‹ Perfil» y
 *    de `/groups/join`): un enlace abierto en una pestaña nueva no tiene atrás y el usuario no puede
 *    quedarse encerrado. `?tab=groups` es la pestaña de siempre (S7).
 * 2. **Un fallo se dice y se puede reintentar**; **un grupo que no existe es otra cosa** (no es un
 *    error de red) y tiene su propia salida. `loadGroupPage` ya distingue las dos con
 *    `GroupPageNotFoundError`.
 * 3. **El grupo de ejemplo del tour no pregunta nada**: `tour-group` no existe en la base de datos
 *    (D5) y pedirlo daría un error. Mientras el tour está en marcha la ficha se compone con
 *    `buildDemoGroupPage()`, que es el **mismo** modelo; con el tour cerrado, esa dirección es un id
 *    que no existe y se cuenta como tal.
 *
 * Un fallo al leer la sesión no se lee como «sin sesión» (T7f): mandar al acceso tiraría una sesión
 * válida, así que se enseña el aviso con «Reintentar». Sólo un resultado limpio sin usuario manda a
 * `/login`.
 */

export interface GroupPageRouteResult {
    /** Lo que la pantalla pinta: espere, fallo, no existe o la ficha. */
    view: GroupPageView;
    /** La cuenta de la que sale tu fila; vacía con el grupo de ejemplo del tour. */
    userId: string;
    /** El grupo de ejemplo del tour: no existe en la base y no reparte su código. */
    demo: boolean;
    /** Vuelve a pedir los datos tras un fallo. */
    retry: () => void;
    /** El nombre nuevo, ya guardado por la hoja «Opciones»: la ficha lo pinta sin recargar. */
    renombrar: (name: string) => void;
    /** «‹ Personas»: a la pestaña de grupos, haya o no historial. */
    volver: () => void;
}

export function useGroupPageRoute(groupId: string): GroupPageRouteResult {
    const router = useRouter();
    const tourActive = useTourActive();
    const demo = tourActive && groupId === DEMO_GROUP.id;

    const [view, setView] = useState<GroupPageView>({ status: 'loading' });
    const [userId, setUserId] = useState('');
    const [retryNonce, setRetryNonce] = useState(0);

    /**
     * El enrutador va en una referencia porque **la carga no depende de él** (T7b, aviso de L59):
     * lo que la carga lee son el grupo, el modo de ejemplo del tour y «Reintentar». Hoy `useRouter()`
     * devuelve el enrutador imperativo de expo-router —un objeto único del módulo
     * (`build/imperative-api.js`)—, pero que su identidad no cambie es un detalle del enrutador y no
     * algo que esta pantalla deba dar por hecho: si cambiara, el efecto se volvería a ejecutar y
     * pediría la ficha entera otra vez (esqueleto y una ronda de consultas de más) sin que nada de lo
     * que pinta haya cambiado.
     */
    const routerRef = useRef(router);

    useEffect(() => {
        routerRef.current = router;
    }, [router]);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            if (demo) {
                // El grupo del tour no está en la base de datos: ni sesión, ni consultas.
                if (!cancelled) {
                    setUserId('');
                    setView({ status: 'ready', data: buildDemoGroupPage() });
                }
                return;
            }

            setView({ status: 'loading' });

            if (!groupId) {
                if (!cancelled) setView({ status: 'not-found' });
                return;
            }

            try {
                const {
                    data: { user },
                    error: authError,
                } = await supabase.auth.getUser();
                if (cancelled) return;

                if (authError) {
                    console.error('No se pudo leer la sesión de la ficha del grupo:', authError);
                    setView({ status: 'error' });
                    return;
                }

                if (!user) {
                    routerRef.current.replace('/login');
                    return;
                }

                setUserId(user.id);

                const data = await loadGroupPage(groupId, user.id);
                if (!cancelled) setView({ status: 'ready', data });
            } catch (err) {
                if (cancelled) return;

                if (err instanceof GroupPageNotFoundError) {
                    setView({ status: 'not-found' });
                    return;
                }

                console.error('Error cargando la ficha del grupo:', err);
                setView({ status: 'error' });
            }
        };

        void load();

        return () => {
            cancelled = true;
        };
    }, [groupId, demo, retryNonce]);

    const retry = useCallback(() => setRetryNonce((nonce) => nonce + 1), []);

    /**
     * Renombrar no recarga: la hoja «Opciones» (T7d) ya ha guardado el nombre y ya lo sabe. Volver a
     * pedir la ficha entera por un cambio de nombre sería un esqueleto y una ronda de consultas para
     * pintar lo mismo con otro título, y el foco del campo se perdería en mitad de la hoja.
     */
    const renombrar = useCallback((name: string) => {
        setView((previo) =>
            previo.status === 'ready' ? { status: 'ready', data: { ...previo.data, name } } : previo,
        );
    }, []);

    const volver = useCallback(() => {
        router.dismissTo('/?tab=groups' as never);
    }, [router]);

    return { view, userId, demo, retry, renombrar, volver };
}

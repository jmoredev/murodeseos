import { useCallback, useEffect, useState } from 'react';
import { getNotificationCounts, type NotificationCounts } from '@/lib/notification-utils';
import { supabase } from '@/lib/supabase';

/**
 * El número de la pestaña «Avisos» (09 · P1 · T8a · S20, S21).
 *
 * La pestaña la monta T8c; este hook es lo único que necesita: el número de avisos sin leer y la
 * forma de volver a preguntarlo después de «Marcar todo como leído».
 *
 * Tres decisiones que no son de estilo:
 *
 * 1. **La cuenta es exacta y sale de la tabla**, no de las 20 filas del hilo (`count: 'exact'`,
 *    S21): el número de la pestaña no puede quedarse corto porque el hilo sólo cargue 20.
 * 2. **Se refresca con la suscripción de siempre**, y se escucha también la actualización: marcar
 *    como leído en otro dispositivo tiene que bajar el número de éste. La campana de hoy sólo
 *    escuchaba `INSERT` porque era quien escribía el `is_read`; aquí la pestaña y la pantalla son
 *    dos piezas distintas y la una no ve lo que hace la otra.
 * 3. **Un fallo de cuenta no inventa un número**: se queda el último bueno (o cero) y no se anuncia
 *    nada. Una pestaña con un «2» falso es peor que una pestaña sin número.
 *
 * El tema del canal lleva un sufijo único por suscripción y por montaje, igual que en
 * `NotificationMenu` (la campana, retirada en T8c): `supabase.channel()` devuelve el canal ya existente cuando el tema coincide, y
 * un canal suscrito rechaza callbacks nuevos («cannot add postgres_changes callbacks ... after
 * subscribe()»), con lo que volver a la pestaña dejaba de escuchar sin avisar.
 */
let avisosChannelSequence = 0;

export interface UnreadAvisosState extends NotificationCounts {
    /** Vuelve a preguntar las dos cuentas. Lo usa «Marcar todo como leído». */
    refresh: () => Promise<void>;
}

export function useUnreadAvisos(userId: string): UnreadAvisosState {
    const [counts, setCounts] = useState<NotificationCounts>({ unread: 0, total: 0 });

    const refresh = useCallback(async () => {
        if (!userId) return;

        try {
            setCounts(await getNotificationCounts(userId));
        } catch (error) {
            console.error('Error contando los avisos sin leer:', error);
        }
    }, [userId]);

    useEffect(() => {
        void refresh();

        if (!userId) return;

        avisosChannelSequence += 1;

        const channel = supabase
            .channel(`avisos_sin_leer_${userId}_${avisosChannelSequence}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${userId}`,
                },
                () => {
                    void refresh();
                },
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [userId, refresh]);

    return { unread: counts.unread, total: counts.total, refresh };
}

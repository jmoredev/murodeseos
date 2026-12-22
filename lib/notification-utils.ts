import { supabase } from './supabase'

/**
 * T10d (S28): lee el perfil del actor y devuelve las dos claves que se guardan en el
 * `metadata` de cada aviso para que el nombre siga visible si el actor sale del grupo.
 * Si el perfil no se puede leer (no debería pasar, pero la desnormalización no puede
 * bloquear el aviso), devuelve cadenas vacías.
 */
async function actorMetadata(actorId: string): Promise<Record<string, string>> {
    try {
        const { data } = await supabase
            .from('profiles')
            .select('display_name, avatar_url')
            .eq('id', actorId)
            .maybeSingle();
        return {
            actor_display_name: data?.display_name?.trim() || '',
            actor_avatar_url: data?.avatar_url?.trim() || '',
        };
    } catch {
        return { actor_display_name: '', actor_avatar_url: '' };
    }
}

export type NotificationType =
    | 'wish_added'
    | 'wish_reserved'
    | 'wish_unreserved'
    /**
     * El dueño marcó recibido un deseo que tenías reservado (T9a1, T9a2 · S23, S24). Lo crea el
     * disparador `tr_notify_wish_received`, nunca el cliente.
     */
    | 'wish_received'
    | 'draw_performed'
    | 'wish_deleted_by_owner'
    | 'birthday'
    | 'name_day';

export interface Notification {
    id: string;
    user_id: string;
    /** Vacío en los avisos anónimos (`wish_unreserved`, T8f · S22). */
    actor_id: string | null;
    group_id?: string;
    wish_id?: string;
    type: NotificationType;
    metadata?: Record<string, unknown> | null;
    is_read: boolean;
    created_at: string;
    // Opcionales para join
    actor?: {
        display_name: string;
        avatar_url: string;
    };
    group?: {
        name: string;
    };
    wish?: {
        title: string;
    };
}

/**
 * Notifica a los miembros de los grupos del usuario cuando se añade un deseo
 */
export async function notifyWishAdded(actorId: string, wishId: string, excludedGroupIds: string[] = []) {
    try {
        // 1. Obtener todos los grupos a los que pertenece el autor
        const { data: authorGroups, error: groupsError } = await supabase
            .from('group_members')
            .select('group_id')
            .eq('user_id', actorId);

        if (groupsError || !authorGroups) throw groupsError;

        const groupIds = authorGroups
            .map(g => g.group_id)
            .filter(id => !excludedGroupIds.includes(id));

        if (groupIds.length === 0) return;

        // 2. Obtener todos los miembros de esos grupos (excepto el autor)
        const { data: members, error: membersError } = await supabase
            .from('group_members')
            .select('user_id, group_id')
            .in('group_id', groupIds)
            .neq('user_id', actorId);

        if (membersError || !members) throw membersError;

        // T10d (S28): desnormalizar nombre y dibujo del actor para que el aviso
        // siga mostrándolo si quien lo creó sale del grupo.
        const actorMeta = await actorMetadata(actorId);

        // 3. Crear notificaciones (evitando duplicados si alguien está en varios grupos)
        const uniqueRecipients = new Map<string, string>(); // userId -> groupId (para referencia)
        members.forEach(m => {
            if (!uniqueRecipients.has(m.user_id)) {
                uniqueRecipients.set(m.user_id, m.group_id);
            }
        });

        const notifications = Array.from(uniqueRecipients.entries()).map(([userId, groupId]) => ({
            user_id: userId,
            actor_id: actorId,
            group_id: groupId,
            wish_id: wishId,
            type: 'wish_added' as NotificationType,
            metadata: actorMeta,
        }));

        if (notifications.length > 0) {
            const { error: notifyError } = await supabase
                .from('notifications')
                .insert(notifications);

            if (notifyError) throw notifyError;
        }
    } catch (error) {
        console.error('Error in notifyWishAdded:', error);
    }
}

// `wish_reserved` no se genera en el cliente a propósito: lo crea el trigger
// `tr_notify_wish_reserved` de la base al insertar la reserva (migración
// 20260929120000). Así el aviso es atómico con la reserva y no se pierde si el
// navegador cierra la pestaña. No vuelvas a moverlo aquí.

/**
 * Obtiene las notificaciones del usuario con datos relacionados
 */
export async function getNotifications(userId: string, limit = 20) {
    const { data, error } = await supabase
        .from('notifications')
        .select(`
            *,
            actor:profiles!actor_id(display_name, avatar_url),
            group:groups(name),
            wish:wishlist_items(title)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) throw error;
    return data as unknown as Notification[];
}

/**
 * Marca una notificación como leída
 */
export async function markAsRead(notificationId: string) {
    const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

    if (error) throw error;
}

/**
 * Las dos cuentas de la pantalla de Avisos (09 · P1, S21).
 */
export interface NotificationCounts {
    /** Todas las filas del usuario, no sólo las 20 que se listan. */
    total: number;
    /** Las que todavía no se han leído. */
    unread: number;
}

/**
 * Cuenta las filas de `notifications` del usuario con `count: 'exact', head: true`: dos consultas
 * que no traen ninguna fila, para que la cabecera de Avisos pueda decir «2 sin leer · de 7 en
 * total» sin mentir cuando el hilo sólo carga las últimas 20 (S21).
 *
 * Un error se propaga: una pantalla que dice «Nada sin leer» porque la consulta falló estaría
 * mintiendo, y el que llama ya sabe pintar el fallo con su «Reintentar».
 */
export async function getNotificationCounts(userId: string): Promise<NotificationCounts> {
    const totalResult = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);

    if (totalResult.error) throw totalResult.error;

    const unreadResult = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('is_read', false);

    if (unreadResult.error) throw unreadResult.error;

    return {
        total: totalResult.count ?? 0,
        unread: unreadResult.count ?? 0,
    };
}

/**
 * Marca todas las notificaciones del usuario como leídas
 */
export async function markAllAsRead(userId: string) {
    const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);

    if (error) throw error;
}
/**
 * Notifica a todos los miembros de un grupo que se ha realizado el sorteo del Amigo Invisible
 */
export async function notifySecretSantaDraw(groupId: string, memberIds: string[]) {
    try {
        // Obtenemos el admin (el que lanza el sorteo)
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // T10d (S28): desnormalizar nombre y dibujo del actor.
        const actorMeta = await actorMetadata(user.id);

        const notifications = memberIds.map(userId => ({
            user_id: userId,
            actor_id: user.id,
            group_id: groupId,
            type: 'draw_performed' as NotificationType,
            metadata: actorMeta,
        }));

        if (notifications.length > 0) {
            const { error: notifyError } = await supabase
                .from('notifications')
                .insert(notifications);

            if (notifyError) throw notifyError;
        }
    } catch (error) {
        console.error('Error in notifySecretSantaDraw:', error);
    }
}

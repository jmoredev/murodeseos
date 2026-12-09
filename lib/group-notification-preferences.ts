import { supabase } from './supabase'

/**
 * Preferencias de aviso por grupo y por usuario.
 *
 * Cada miembro decide, grupo a grupo, qué avisos quiere recibir. La ausencia de
 * fila en la base significa "activado", así que el cliente solo escribe cuando
 * alguien desactiva (o reactiva) un tipo concreto.
 */
export type GroupNotificationType =
    | 'wish_reserved'
    | 'wish_added'
    | 'wish_deleted_by_owner'
    | 'draw_performed'
    | 'birthday'
    | 'name_day';

export interface GroupNotificationOption {
    type: GroupNotificationType;
    label: string;
    description: string;
}

export const GROUP_NOTIFICATION_OPTIONS: GroupNotificationOption[] = [
    {
        type: 'wish_reserved',
        label: 'Se reserva un deseo',
        description: 'Cuando alguien reserva un deseo de otra persona del grupo.',
    },
    {
        type: 'wish_added',
        label: 'Se añade un deseo nuevo',
        description: 'Cuando un miembro del grupo añade un deseo a su lista.',
    },
    {
        type: 'wish_deleted_by_owner',
        label: 'Se borra un deseo',
        description: 'Cuando el dueño elimina un deseo que tenías reservado.',
    },
    {
        type: 'draw_performed',
        label: 'Se realiza el sorteo',
        description: 'Cuando el administrador sortea el Amigo Invisible del grupo.',
    },
    {
        type: 'birthday',
        label: 'Cumpleaños',
        description: 'Cuando se acerca el cumpleaños de otro miembro del grupo.',
    },
    {
        type: 'name_day',
        label: 'Onomástico',
        description: 'Cuando llega el día del santo (onomástico) de otro miembro del grupo.',
    },
];

export type GroupNotificationPreferences = Record<GroupNotificationType, boolean>;

/** Por defecto todo está activado: así es también en la base, donde "sin fila" = activado. */
export function defaultGroupNotificationPreferences(): GroupNotificationPreferences {
    return {
        wish_reserved: true,
        wish_added: true,
        wish_deleted_by_owner: true,
        draw_performed: true,
        birthday: true,
        name_day: true,
    };
}

function isKnownType(value: string): value is GroupNotificationType {
    return GROUP_NOTIFICATION_OPTIONS.some((option) => option.type === value);
}

/** Carga las preferencias del usuario en un grupo, aplicándolas sobre los valores por defecto. */
export async function getGroupNotificationPreferences(
    userId: string,
    groupId: string
): Promise<GroupNotificationPreferences> {
    const preferences = defaultGroupNotificationPreferences();

    const { data, error } = await supabase
        .from('group_notification_preferences')
        .select('notification_type, enabled')
        .eq('user_id', userId)
        .eq('group_id', groupId);

    if (error) throw error;

    for (const row of data ?? []) {
        if (isKnownType(row.notification_type)) {
            preferences[row.notification_type] = row.enabled;
        }
        // Los tipos desconocidos se ignoran: pueden llegar de una build antigua
        // o de una futura migración y no deben romper la carga.
    }

    return preferences;
}

/**
 * Guarda varias preferencias en **una sola escritura** (la pantalla de avisos del grupo, T7f).
 *
 * Por qué existe: la pantalla tiene un único «Guardar cambios» para sus cinco interruptores, así que
 * no puede gastar una petición por interruptor. Sólo se escriben las claves que llegan en `values`:
 * el tipo que esa pantalla no dibuja (`draw_performed`, el sorteo) no se toca, y su fila —si
 * existe— queda como estaba. Mismo payload y mismo objetivo de conflicto que la escritura de una
 * sola preferencia, que ahora delega aquí para no tener dos formas de escribir lo mismo.
 */
export async function setGroupNotificationPreferences(
    userId: string,
    groupId: string,
    values: Partial<Record<GroupNotificationType, boolean>>
): Promise<void> {
    const updatedAt = new Date().toISOString();
    const rows = (Object.keys(values) as GroupNotificationType[])
        .filter((type) => values[type] !== undefined)
        .map((type) => ({
            user_id: userId,
            group_id: groupId,
            notification_type: type,
            enabled: values[type] as boolean,
            updated_at: updatedAt,
        }));

    // Sin claves no hay nada que escribir: ni una petición vacía a Supabase.
    if (rows.length === 0) return;

    const { error } = await supabase
        .from('group_notification_preferences')
        .upsert(rows, { onConflict: 'user_id,group_id,notification_type' });

    if (error) throw error;
}

/** Guarda una preferencia concreta. Inserta o actualiza según lo que ya exista. */
export async function setGroupNotificationPreference(
    userId: string,
    groupId: string,
    type: GroupNotificationType,
    enabled: boolean
): Promise<void> {
    await setGroupNotificationPreferences(userId, groupId, { [type]: enabled });
}

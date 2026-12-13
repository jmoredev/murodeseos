import { supabase } from '@/lib/supabase';
import {
    getGroupNotificationPreferencesForGroups,
    type GroupNotificationPreferences,
} from '@/lib/group-notification-preferences';
import { getGroupReminderLeadDaysForGroups } from '@/lib/reminder-utils';

/**
 * Los datos del índice «Avisos por grupo» (09 · P6 y la tarjeta de D1 · T8b · S4, S7, S18, S21).
 *
 * La pantalla pinta **una fila por grupo tuyo** y cada fila necesita tres cosas: el nombre del grupo,
 * **tus** preferencias de aviso en él y **tu** antelación. Lo que este módulo decide:
 *
 * - **Cuatro lecturas, no una por grupo.** Las pertenencias, los grupos, las preferencias y las
 *   antelaciones se piden una vez cada una (`in (...)`) y se cruzan aquí: con N grupos siguen siendo
 *   cuatro consultas. La alternativa —llamar a `getGroupNotificationPreferences` y a
 *   `getGroupReminderLeadDays` dentro de un bucle— multiplicaba por N la pantalla más barata de la
 *   pestaña.
 * - **Se reusa la regla de la pantalla del grupo**, no una copia: las preferencias salen de
 *   `getGroupNotificationPreferencesForGroups` y la antelación de `getGroupReminderLeadDaysForGroups`
 *   (las dos en `lib/`), así que «sin fila = activado» y «sin fila = 15» significan lo mismo aquí y
 *   en `/groups/[id]/avisos`. Un valor guardado fuera de la lista corta se conserva tal cual (S18).
 * - **Los perfiles y los deseos no se piden**: esta pantalla no los pinta, y la lista de grupos de la
 *   pestaña («Personas») no se reutiliza porque trae también personas, perfiles y cuentas de deseos.
 * - **Lo imprescindible no degrada.** Si fallan las pertenencias, los grupos, las preferencias o la
 *   antelación, la carga **rechaza** y la pantalla lo cuenta con su «Reintentar». Una fila sin sus
 *   preferencias diría «Todo activado» y sería mentira; una sin su antelación diría 15 cuando igual
 *   guardaste 3.
 * - **Un grupo que la base ya no devuelve desaparece**: la fila se compone de las pertenencias, pero
 *   sólo se pinta lo que llega de `groups` (la RLS decide, como en el resto de la app).
 * - **Los grupos van de la A a la Z**, para que la lista no cambie de orden entre dos cargas.
 */

/** Una fila del índice: el grupo, tus preferencias en él y tu antelación, ya resueltas. */
export interface AvisosPorGrupoRow {
    id: string;
    name: string;
    /** El emoji del grupo; '🎁' cuando la base no trae ninguno, como en la lista de grupos. */
    icon: string;
    /** Las cinco preferencias que dibuja la pantalla del grupo, con los valores por defecto ya aplicados. */
    preferences: GroupNotificationPreferences;
    /** La antelación guardada, o 15 si no hay fila. Se enseña tal cual, dentro o fuera de la lista corta. */
    leadDays: number;
}

/** El icono de siempre cuando el grupo no trae uno (`loadPersonas` usa el mismo). */
const DEFAULT_GROUP_ICON = '🎁';

interface GroupSourceRow {
    id: string;
    name: string;
    icon: string | null;
}

/**
 * Carga los grupos del usuario con sus ajustes de aviso.
 *
 * Se lanza cuando falla algo imprescindible; con cero grupos devuelve una lista vacía sin preguntar
 * nada más (ni grupos, ni preferencias, ni antelaciones).
 */
export async function loadAvisosPorGrupo(userId: string): Promise<AvisosPorGrupoRow[]> {
    const { data: memberships, error: membershipError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', userId);

    if (membershipError) {
        console.error('Error fetching memberships for group notifications:', membershipError);
        throw membershipError;
    }

    const groupIds = [...new Set(((memberships ?? []) as { group_id: string }[]).map((fila) => fila.group_id))];
    if (groupIds.length === 0) return [];

    // Las tres lecturas de datos van juntas: sin ninguna de las tres la fila mentiría.
    const [groupsResult, preferences, leadDays] = await Promise.all([
        supabase.from('groups').select('id, name, icon').in('id', groupIds),
        getGroupNotificationPreferencesForGroups(userId, groupIds),
        getGroupReminderLeadDaysForGroups(userId, groupIds),
    ]);

    if (groupsResult.error) {
        console.error('Error fetching groups for group notifications:', groupsResult.error);
        throw groupsResult.error;
    }

    const grupos = (groupsResult.data ?? []) as GroupSourceRow[];

    return grupos
        .map((group) => ({
            id: group.id,
            name: group.name,
            icon: group.icon || DEFAULT_GROUP_ICON,
            preferences: preferences[group.id],
            leadDays: leadDays[group.id],
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

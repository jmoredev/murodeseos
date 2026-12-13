import { supabase } from './supabase';

/**
 * Antelación por defecto de los avisos: replica el `coalesce(s.lead_days, 15)`
 * del RPC `generate_birthday_reminders` y el default de la columna.
 * La UI y el validador comparten esta única fuente de verdad.
 */
export const DEFAULT_REMINDER_LEAD_DAYS = 15;

/** Límites válidos de `lead_days`: replican el CHECK `group_reminder_settings_lead_days_check`. */
export const MIN_REMINDER_LEAD_DAYS = 1;
export const MAX_REMINDER_LEAD_DAYS = 365;

/**
 * La lista corta de antelaciones que ofrece la pantalla de avisos del grupo (04 · P3, T7f).
 *
 * Es **una lista corta, no un rango**: el artboard dibuja «3 días antes», «7 días antes» y «14 días
 * antes». El almacenamiento no cambia —`lead_days` sigue admitiendo 1–365 y su defecto sigue siendo
 * 15—, así que un valor guardado fuera de esta lista se enseña tal cual hasta que el usuario elija
 * otro (la misma regla de la lista corta de tallas de T3).
 */
export const LEAD_DAYS_CHOICES = [3, 7, 14] as const;

/** «3 días antes» / «1 día antes»: la antelación como la escribe el artboard. */
export function leadDaysLabel(days: number): string {
    return days === 1 ? '1 día antes' : `${days} días antes`;
}

/**
 * Lee la antelación configurada por el usuario para un grupo. Si no hay fila se
 * resuelve con el valor por defecto (15), igual que hace el RPC en el servidor.
 */
export async function getGroupReminderLeadDays(userId: string, groupId: string): Promise<number> {
    const { data, error } = await supabase
        .from('group_reminder_settings')
        .select('lead_days')
        .eq('user_id', userId)
        .eq('group_id', groupId)
        .maybeSingle();

    if (error) throw error;

    return data?.lead_days ?? DEFAULT_REMINDER_LEAD_DAYS;
}

/**
 * La antelación del usuario en **varios** grupos, en **una** lectura (T8b: «Avisos por grupo»).
 *
 * Misma regla que `getGroupReminderLeadDays` —sin fila, 15— pero para una lista: el índice de avisos
 * por grupo pinta una fila por grupo y una lectura por grupo sería N+1. Devuelve el número guardado
 * **tal cual**, también cuando no está en la lista corta de T7f (3/7/14): el resumen lo enseña sin
 * recortar (S18). No cambia el comportamiento de la lectura de un grupo.
 */
export async function getGroupReminderLeadDaysForGroups(
    userId: string,
    groupIds: readonly string[]
): Promise<Record<string, number>> {
    const ids = [...new Set(groupIds)];
    if (ids.length === 0) return {};

    const { data, error } = await supabase
        .from('group_reminder_settings')
        .select('group_id, lead_days')
        .eq('user_id', userId)
        .in('group_id', ids);

    if (error) throw error;

    const porGrupo: Record<string, number> = {};
    for (const id of ids) porGrupo[id] = DEFAULT_REMINDER_LEAD_DAYS;

    for (const row of (data ?? []) as { group_id: string; lead_days: number | null }[]) {
        // Una fila de otro grupo no se inventa: se ignora.
        if (!(row.group_id in porGrupo)) continue;
        if (typeof row.lead_days === 'number') porGrupo[row.group_id] = row.lead_days;
    }

    return porGrupo;
}

/**
 * Guarda la antelación del usuario en un grupo (upsert por la clave compuesta
 * `(user_id, group_id)`). La validación se hace antes de tocar la red: el CHECK
 * de la base rechazaría el valor con 23514 y la UI solo podría mostrar un error
 * genérico. No se recorta en silencio: la UI valida y la capa de datos falla rápido.
 */
export async function setGroupReminderLeadDays(
    userId: string,
    groupId: string,
    leadDays: number
): Promise<void> {
    if (
        !Number.isInteger(leadDays) ||
        leadDays < MIN_REMINDER_LEAD_DAYS ||
        leadDays > MAX_REMINDER_LEAD_DAYS
    ) {
        throw new Error(
            `leadDays must be an integer between ${MIN_REMINDER_LEAD_DAYS} and ${MAX_REMINDER_LEAD_DAYS}`
        );
    }

    const { error } = await supabase
        .from('group_reminder_settings')
        .upsert(
            {
                user_id: userId,
                group_id: groupId,
                lead_days: leadDays,
                // No hay trigger en la tabla: `updated_at` se fija en cliente.
                updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,group_id' }
        );

    if (error) throw error;
}

/**
 * Genera los avisos de cumpleaños y onomástico del usuario vía RPC
 * `generate_birthday_reminders` (migración 20260930160000).
 *
 * Es "best-effort" a propósito: la generación de recordatorios no debe romper
 * nunca la pantalla de notificaciones; si el RPC falla (red, timeout, cliente
 * desactualizado), simplemente se registra y se continúa. La generación es
 * idempotente en el servidor, así que se puede reintentar en la próxima carga.
 */
export async function ensureBirthdayReminders(): Promise<void> {
    try {
        const { error } = await supabase.rpc('generate_birthday_reminders');

        if (error) {
            console.error('No se pudieron generar los avisos de cumpleaños/onomástico:', error);
        }
    } catch (err) {
        console.error('No se pudieron generar los avisos de cumpleaños/onomástico:', err);
    }
}

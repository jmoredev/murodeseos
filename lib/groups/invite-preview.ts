import { supabase } from '@/lib/supabase';

/**
 * La vista previa de una invitación antes del acceso (T10b1, T10b2 · S26).
 *
 * Envuelve el RPC `get_group_invite_preview(p_code, p_tag)` para que la pantalla no sepa de
 * PostgREST: devuelve los dos nombres, `null` cuando el código no existe (cero filas) y **lanza**
 * un fallo de red o del RPC, para que se pueda ofrecer «Volver a intentarlo» sin confundirlo con
 * un código inexistente.
 */
export interface InvitePreview {
    groupName: string;
    inviterName: string | null;
}

interface PreviewRow {
    group_name?: unknown;
    inviter_name?: unknown;
}

export async function getInvitePreview(
    code: string,
    tag?: string | null,
): Promise<InvitePreview | null> {
    const { data, error } = await supabase.rpc('get_group_invite_preview', {
        p_code: code,
        p_tag: tag ?? null,
    });

    if (error) throw new Error(error.message || 'No se pudo leer la invitación');

    const row = (Array.isArray(data) ? data[0] : data) as PreviewRow | null | undefined;
    if (!row) return null;

    const groupName = typeof row.group_name === 'string' ? row.group_name : '';
    if (!groupName) return null;

    const rawInviter = typeof row.inviter_name === 'string' ? row.inviter_name.trim() : '';

    return { groupName, inviterName: rawInviter || null };
}

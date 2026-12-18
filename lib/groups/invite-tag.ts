import { supabase } from '@/lib/supabase';

/**
 * Lee la etiqueta de invitación de la membresía actual en el grupo (`group_members.invite_tag`,
 * T10b1 · L117). La RLS deja leer la fila propia, así que basta pedir la tuya.
 *
 * Nunca lanza: sin sesión, sin fila, con error o con la red caída devuelve `null`, y el enlace se
 * reparte sin `de` (T10b2: compartir no se bloquea nunca por esto).
 */
export async function readInviteTag(groupId: string): Promise<string | null> {
    try {
        const resultado = await supabase.auth.getUser();
        const user = resultado?.data?.user ?? null;
        if (!user) return null;

        const { data, error } = await supabase
            .from('group_members')
            .select('invite_tag')
            .eq('group_id', groupId)
            .eq('user_id', user.id)
            .maybeSingle();

        if (error) return null;

        const tag = (data as { invite_tag?: unknown } | null)?.invite_tag;

        return typeof tag === 'string' && tag.trim() ? tag : null;
    } catch (err) {
        console.error('No se pudo leer la etiqueta de invitación:', err);
        return null;
    }
}

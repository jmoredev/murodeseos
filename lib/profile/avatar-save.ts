import { supabase } from '@/lib/supabase';

/**
 * Guarda el dibujo del perfil (10 · P3, nota 5: «se guarda al elegirlo»).
 *
 * Escribe **sólo** `avatar_url` de la fila propia: es lo único que cambia al tocar un emoji, y así
 * el toque no reescribe el nombre, las fechas ni las tallas que el usuario no ha tocado. Lo usan el
 * índice (`ProfileTab`) y la tarjeta del nombre de «Tus datos y fechas», para que el guardado del
 * dibujo sea uno solo.
 */
export async function saveProfileAvatar(userId: string, emoji: string): Promise<void> {
    const { error } = await supabase.from('profiles').update({ avatar_url: emoji }).eq('id', userId);

    if (error) throw error;
}

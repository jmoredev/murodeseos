/**
 * Guardar **un apartado** del perfil (10 · P1/P2, S10): la fila propia y sólo las columnas de esa
 * pantalla.
 *
 * Tres reglas que este módulo hace cumplir, y que las dos pantallas comparten:
 *
 * 1. **Sólo lo que ha cambiado se escribe.** Cada apartado guarda sus columnas; si además
 *    reescribiera las demás, un guardado en «Tallas y gustos» pisaría lo que otra pestaña acabara de
 *    guardar en «Tus datos y fechas». El diff se hace contra la fila leída, con los vacíos
 *    normalizados a `null` (Postgres espera `NULL`, nunca cadena vacía).
 * 2. **Sin cambios no hay escritura.** Tocar «Guardar cambios» sin tocar nada no manda un `update`
 *    vacío; la pantalla lo anuncia como guardado porque no hay nada pendiente.
 * 3. **El fallo se clasifica**: de red (`isOfflineError`, la misma pieza que el acceso) o de otra
 *    causa. La pantalla cambia de copy según eso, y por eso la clasificación vive aquí.
 */

import { supabase } from '@/lib/supabase';
import { isOfflineError } from '@/components/auth/errors';

/** Lo que se escribe en una columna del perfil. */
export type ProfileColumnValue = string | null;

/** Las columnas de un apartado, por nombre. Sólo lleva las que cambian. */
export type ProfilePatch = Record<string, ProfileColumnValue>;

/** La fila tal como llega de la base (sin tipar, porque cada pantalla pide columnas distintas). */
export type ProfileRowValues = Record<string, unknown>;

/**
 * Lo que cuenta como valor para comparar: el texto sin espacios de sobra, o `null` si no hay nada.
 * Un `''` de la base y un `null` son lo mismo para el usuario: «sin talla».
 */
export function normalizedColumnValue(value: unknown): string | null {
    if (typeof value !== 'string') return null;

    const texto = value.trim();

    return texto === '' ? null : texto;
}

/** Lee de la fila propia las columnas que pide un apartado. */
export async function loadProfileColumns(
    userId: string,
    columns: readonly string[],
): Promise<ProfileRowValues> {
    const { data, error } = await supabase
        .from('profiles')
        .select(columns.join(', '))
        .eq('id', userId)
        .single();

    if (error) throw error;

    return (data ?? {}) as unknown as ProfileRowValues;
}

/**
 * Las columnas de `next` que de verdad cambian respecto de `original`. Las que no cambian no se
 * escriben; si no cambia ninguna, el resultado está vacío.
 */
export function changedProfileColumns(
    original: ProfileRowValues,
    next: ProfilePatch,
): ProfilePatch {
    const cambios: ProfilePatch = {};

    for (const [columna, valor] of Object.entries(next)) {
        const nuevo = normalizedColumnValue(valor);

        if (normalizedColumnValue(original[columna]) !== nuevo) cambios[columna] = nuevo;
    }

    return cambios;
}

/** Escribe las columnas cambiadas **sólo** en la fila propia. Sin cambios, no hay llamada. */
export async function saveProfileColumns(userId: string, patch: ProfilePatch): Promise<void> {
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from('profiles').update(patch).eq('id', userId);

    if (error) throw error;
}

/** De quién es el fallo: de la conexión o de otra cosa. */
export type SaveErrorKind = 'offline' | 'generic';

export function classifySaveError(error: unknown): SaveErrorKind {
    return isOfflineError(error) ? 'offline' : 'generic';
}

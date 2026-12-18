import { supabase } from './supabase'
import { GroupNotFoundError } from './groups/errors'
import { canShareNatively } from './groups/group-invite'
import { buildInviteLink } from './groups/invite-link'

// Caracteres seguros para códigos (sin confusión entre O/0, I/1/l)
const SAFE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/**
 * Genera un código alfanumérico corto y único para grupos
 * @param length Longitud del código (por defecto 6)
 * @returns Código único verificado
 */
export async function generateUniqueGroupCode(length: number = 6): Promise<string> {
    let attempts = 0
    const maxAttempts = 10

    while (attempts < maxAttempts) {
        // Generar código aleatorio
        let code = ''
        for (let i = 0; i < length; i++) {
            const randomIndex = Math.floor(Math.random() * SAFE_CHARS.length)
            code += SAFE_CHARS[randomIndex]
        }

        // Verificar si el código ya existe
        const { data, error } = await supabase
            .from('groups')
            .select('id')
            .eq('id', code)
            .single()

        // Si la tabla no existe, dar un error más claro
        if (error && error.code === '42P01') {
            throw new Error('La tabla de grupos no existe. Por favor, ejecuta el script SQL en Supabase primero.')
        }

        // Si no existe (error porque no se encontró), el código es válido
        if (error && error.code === 'PGRST116') {
            return code
        }

        // Si hay otro tipo de error, lanzarlo
        if (error && !data) {
            console.error('Error verificando código:', error)
            throw new Error(`Error al verificar el código: ${error.message}`)
        }

        attempts++
    }

    // Si después de 10 intentos no se genera un código único, aumentar la longitud
    if (length < 8) {
        return generateUniqueGroupCode(length + 1)
    }

    throw new Error('No se pudo generar un código único para el grupo después de múltiples intentos')
}

/**
 * Crea un nuevo grupo en la base de datos
 */
export async function createGroup(params: {
    name: string
    icon?: string
    creatorId: string
}) {
    const { name, icon, creatorId } = params

    // Generar código único
    const groupId = await generateUniqueGroupCode()

    // Crear el grupo
    const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({
            id: groupId,
            name,
            icon: icon || '🎁',
            creator_id: creatorId,
            created_at: new Date().toISOString(),
        })
        .select()
        .single()

    if (groupError) throw groupError

    // Añadir al creador como miembro
    const { error: memberError } = await supabase
        .from('group_members')
        .insert({
            group_id: groupId,
            user_id: creatorId,
            role: 'admin',
            joined_at: new Date().toISOString(),
        })

    if (memberError) throw memberError



    return group
}

/**
 * Une a un usuario a un grupo existente
 */
export async function joinGroup(params: {
    groupCode: string
    userId: string
}) {
    const { groupCode, userId } = params

    // Normalizar el código a mayúsculas
    const normalizedCode = groupCode.trim().toUpperCase()

    // Verificar que el grupo existe
    const { data: group, error: groupError } = await supabase
        .from('groups')
        .select('id, name, icon')
        .eq('id', normalizedCode)
        .single()

    // Sólo «no hay fila» (PGRST116) o ningún grupo quiere decir que el código no existe. Cualquier
    // otro error —la red caída, un fallo del servidor— se puede reintentar y no se dice como
    // «Ese código no existe», que es un final sin salida (T10b2, verificador).
    if (groupError && groupError.code !== 'PGRST116') {
        throw new Error('No se pudo unir al grupo. Por favor, intenta de nuevo.')
    }
    if (!group) {
        throw new Error('Código incorrecto o grupo no encontrado')
    }

    // Verificar si el usuario ya es miembro
    const { data: existingMember } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', normalizedCode)
        .eq('user_id', userId)
        .single()

    // Si ya es miembro, devolver el grupo sin error
    if (existingMember) {
        return {
            group,
            alreadyMember: true
        }
    }

    // Añadir al usuario como miembro
    const { error: joinError } = await supabase
        .from('group_members')
        .insert({
            group_id: normalizedCode,
            user_id: userId,
            role: 'member',
            joined_at: new Date().toISOString(),
        })

    if (joinError) {
        console.error('Error al unirse al grupo:', joinError)
        throw new Error('No se pudo unir al grupo. Por favor, intenta de nuevo.')
    }



    return {
        group,
        alreadyMember: false
    }
}

/**
 * Genera el mensaje de invitación para compartir
 */
export function generateShareMessage(
    groupName: string,
    groupCode: string,
    inviterTag?: string | null,
): string {
    const deepLink = buildInviteLink(groupCode, inviterTag)

    return `¡Únete a mi grupo de regalos "${groupName}" en Muro de Deseos! 🎁\n\nUsa el código: ${groupCode}\no entra aquí: ${deepLink}`
}

/** Lo que puede pasar al compartir una invitación (T7e · L64, R2-002). */
export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed'

/**
 * ¿El error es la persona cerrando la hoja del sistema? No es un fallo y no se cuenta.
 *
 * Los navegadores rechazan con `AbortError` cuando se cierra el compartir; React Native Web y
 * algunos navegadores lanzan un `Error` normal con ese `name`, así que se mira el nombre y no el
 * tipo.
 */
function esCancelacionDelSistema(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'AbortError'
}

/**
 * Comparte la invitación del grupo y dice **qué ha pasado** (T7e · L64).
 *
 * Antes devolvía un booleano, que mezclaba dos cosas muy distintas: la persona que cierra la hoja
 * del sistema (no es un error: no hay nada que contar) y el compartir que falla de verdad (la hoja
 * lo dice con un brindis). Ahora lo dice, y quien comparte decide qué hacer con cada caso.
 *
 * Sin Web Share API (`canShareNatively`, el mismo criterio que esconde el botón) cae al
 * portapapeles con el mensaje de siempre, que es como funcionaba esta función desde el principio, y
 * eso **no es un compartido**: devuelve `'copied'` (R2-002), para que quien llama pueda confirmar
 * la copia con sus palabras en vez de quedarse callado como ante la hoja del sistema.
 */
export async function shareGroup(
    groupName: string,
    groupCode: string,
    inviterTag?: string | null,
): Promise<ShareOutcome> {
    const message = generateShareMessage(groupName, groupCode, inviterTag)

    if (canShareNatively()) {
        try {
            await navigator.share({
                title: `Únete a ${groupName}`,
                text: message,
            })
            return 'shared'
        } catch (error) {
            if (esCancelacionDelSistema(error)) return 'cancelled'

            console.error('No se pudo compartir la invitación del grupo:', error)
            return 'failed'
        }
    } else {
        // Fallback: copiar al portapapeles. Se dice `copied` y no `shared`: nadie ha compartido
        // nada todavía, el mensaje está en el portapapeles y quien llama lo confirma con sus
        // palabras (R2-002).
        try {
            await navigator.clipboard.writeText(message)
            return 'copied'
        } catch (error) {
            console.error('Failed to copy to clipboard:', error)
            return 'failed'
        }
    }
}

/**
 * Tras una escritura de cero filas, distingue «no existe» de «no tienes permiso»
 * (S19): si el grupo ya no se puede leer (se borró o ya no eres miembro; la RLS
 * de lectura no separa los dos casos) lanza `GroupNotFoundError`. Si sigue
 * visible, o la lectura falla, no hace nada y el llamador lanza su error de permiso.
 */
async function throwIfGroupGone(groupId: string): Promise<void> {
    const { data, error } = await supabase
        .from('groups')
        .select('id')
        .eq('id', groupId)
        .maybeSingle()

    if (!error && !data) {
        throw new GroupNotFoundError()
    }
}

/**
 * Actualiza el nombre de un grupo
 *
 * La RLS de `groups` sólo deja escribir al creador del grupo o a un miembro con
 * `group_members.role = 'admin'` (migración `20261209120000`). Cuando la política
 * no deja tocar la fila, PostgREST **no** devuelve error: la actualización afecta
 * a cero filas. Por eso se piden las filas tocadas (`.select('id')`) y cero filas
 * es un error de permiso, nunca un éxito.
 */
export async function updateGroupName(groupId: string, newName: string) {
    const { data, error } = await supabase
        .from('groups')
        .update({ name: newName })
        .eq('id', groupId)
        .select('id')

    if (error) {
        console.error('Error updating group name:', error)
        throw new Error('No se pudo actualizar el nombre del grupo')
    }

    // La RLS filtra filas en silencio: cero filas tocadas es «no tienes permiso»,
    // salvo que el grupo ya no se vea (S19).
    if (!data || data.length === 0) {
        await throwIfGroupGone(groupId)
        throw new Error('No tienes permiso para cambiar el nombre de este grupo')
    }

    return true
}

/**
 * Elimina un grupo y todos sus miembros
 *
 * Los miembros se van con la clave foránea `on delete cascade`, así que basta con
 * borrar la fila del grupo. Como en `updateGroupName`, la RLS de `groups` filtra
 * filas sin devolver error: se piden las filas borradas (`.select('id')`) y cero
 * filas es un error de permiso.
 */
export async function deleteGroup(groupId: string) {
    const { data, error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId)
        .select('id')

    if (error) {
        console.error('Error deleting group:', error)
        throw new Error('No se pudo eliminar el grupo')
    }

    // La RLS filtra filas en silencio: cero filas borradas es «no tienes permiso»,
    // salvo que el grupo ya no se vea (S19).
    if (!data || data.length === 0) {
        await throwIfGroupGone(groupId)
        throw new Error('No tienes permiso para eliminar este grupo')
    }

    return true
}

/**
 * Sale del grupo: borra **tu** fila de `group_members` y nada más.
 *
 * La RLS de `group_members` filtra filas sin devolver error, así que un borrado que no toca nada
 * (una membresía que ya no está, o que no es tuya) se lee como lo que es: no has salido. Se piden
 * las filas borradas (`.select('group_id')`) y cero filas lanza, igual que `updateGroupName` y
 * `deleteGroup` desde T7c. Quien impide que el último administrador se quede fuera del grupo es la
 * hoja («No puedes salir de «…»»), no la base: desde T7c nadie cambia papeles, así que la regla se
 * decide donde se puede explicar.
 */
export async function leaveGroup(groupId: string, userId: string) {
    const { data, error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('user_id', userId)
        .select('group_id')

    if (error) {
        console.error('Error leaving group:', error)
        throw new Error('No se ha podido salir del grupo')
    }

    if (!data || data.length === 0) {
        throw new Error('No se ha podido salir del grupo')
    }

    return true
}

/**
 * Elimina un miembro de un grupo
 */
export async function removeMemberFromGroup(groupId: string, userId: string) {
    const { error } = await supabase
        .from('group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('user_id', userId)

    if (error) {
        console.error('Error removing member:', error)
        throw new Error('No se pudo eliminar al miembro del grupo')
    }

    return true
}


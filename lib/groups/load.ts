/**
 * La carga de la ficha de grupo (artboard 04, T7a · S4, S7, S18).
 *
 * Devuelve el modelo de `group-page.ts` ya resuelto: la pantalla (T7b) no consulta nada ni decide
 * palabras. Una sola carga para todo lo que la ficha pinta —el grupo, sus miembros, sus perfiles, los
 * deseos que puedes ver y tus alias de persona—, sin RPC y sin migración.
 *
 * Las reglas de degradación son las de «Personas» (ver `lib/people/load.ts`) y aquí se reutiliza el
 * mismo código, no una copia:
 *
 * - **lo imprescindible lanza**: si falla el grupo o sus miembros, la ficha no se puede pintar y la
 *   carga **rechaza**; devolver una lista vacía diría «1 participante» de un grupo de seis, que es
 *   peor que un aviso de error. Si el grupo no existe se rechaza con `GroupPageNotFoundError`.
 * - **lo secundario degrada**: sin `user_aliases` se leen los nombres reales, sin `profiles` cada
 *   fila dice «Usuario» —y las fechas, «Sin fechas todavía»— y sin deseos legibles la cuenta es cero
 *   («Sin deseos todavía»), que es lo que la RLS te deja ver.
 *
 * Los id que se piden son los del grupo **más el tuyo**: en escritorio tu fila lleva tu cuenta de
 * deseos (04 · D1) y contarla es pedir lo mismo que ya se pide para los demás.
 */

import { supabase } from '@/lib/supabase';
import { countVisibleWishes, loadProfiles, readAliasesSafe } from '@/lib/people/load';
import { buildGroupPage, type GroupPageData } from './group-page';

/** El grupo que se ha pedido no existe (o no lo puedes ver): es distinto de un fallo de lectura. */
export class GroupPageNotFoundError extends Error {
    constructor() {
        super('No se encontró el grupo solicitado.');
        this.name = 'GroupPageNotFoundError';
    }
}

export interface LoadGroupPageOptions {
    /** El «hoy» de las fechas. Se recibe para poder probar la ficha sin depender del reloj. */
    today?: Date;
}

interface GroupRowSource {
    id: string;
    name: string;
    icon?: string | null;
}

interface MembershipRowSource {
    user_id: string;
    role?: string | null;
}

/** Carga la ficha del grupo `groupId` tal y como la ve `userId`. */
export async function loadGroupPage(
    groupId: string,
    userId: string,
    options: LoadGroupPageOptions = {},
): Promise<GroupPageData> {
    const today = options.today ?? new Date();

    const { data: grupo, error: grupoError } = await supabase
        .from('groups')
        .select('id, name, icon')
        .eq('id', groupId)
        .maybeSingle();

    if (grupoError) {
        console.error('Error fetching group:', grupoError);
        throw grupoError;
    }

    if (!grupo) throw new GroupPageNotFoundError();

    // Los miembros en orden de llegada: es el orden en el que el artboard pinta las filas después de
    // la tuya. Sin él, PostgREST no promete ninguno y la lista cambiaría entre cargas.
    const { data: filas, error: miembrosError } = await supabase
        .from('group_members')
        .select('user_id, role')
        .eq('group_id', groupId)
        .order('joined_at', { ascending: true });

    if (miembrosError) {
        console.error('Error fetching group members:', miembrosError);
        throw miembrosError;
    }

    const miembros = (filas ?? []) as MembershipRowSource[];
    const ids = [...new Set([userId, ...miembros.map((miembro) => miembro.user_id)].filter((id) => !!id))];

    const [perfiles, deseos, alias] = await Promise.all([
        loadProfiles(ids),
        countVisibleWishes(ids),
        readAliasesSafe(),
    ]);

    return buildGroupPage({
        group: grupo as GroupRowSource,
        viewer: perfiles[userId] ?? { id: userId, display_name: 'Usuario' },
        members: miembros.map((miembro) => ({
            user_id: miembro.user_id,
            role: miembro.role,
            profiles: perfiles[miembro.user_id] ?? null,
        })),
        aliases: alias,
        wishCounts: deseos,
        today,
    });
}

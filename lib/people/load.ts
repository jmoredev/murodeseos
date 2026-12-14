/**
 * Los datos de la pestaña «Personas» (07 · T6a · S4, S17).
 *
 * Una sola carga para las **dos** vistas: «Personas» se deriva de las mismas pertenencias que
 * «Grupos», así que la pestaña no pregunta dos veces lo mismo ni puede contar cosas distintas en
 * cada vista.
 *
 * Lo que este módulo decide, y por qué:
 *
 * - **El alias de grupo ya no se lee** (S17): la consulta de pertenencias pide `group_id` y `role` y
 *   nada más. La columna `group_members.group_alias` sigue en la base, sin uso, y los grupos se
 *   llaman por su nombre público (`groups.name`), que es el que ve todo el mundo y el que cambia
 *   quien administra.
 * - **El alias de persona sí se aplica** (S17): `user_aliases` es privado y sólo tuyo, así que el
 *   nombre que ves sigue siendo el que tú pusiste.
 * - **La cuenta de deseos es lo que puedes ver** (S17): se piden los `user_id` de `wishlist_items` y
 *   se cuentan en el cliente; la política RLS de la tabla decide qué filas llegan, así que el número
 *   es «los deseos que ves», no el total de la otra persona. Ninguna consulta nueva, ningún RPC y
 *   ninguna migración.
 * - **Los perfiles, sin embed**: el `select` anidado de `profiles` desde `group_members` falla o
 *   vuelve vacío con PostgREST/RLS (ver `docs/DEVELOPMENT.md`), así que se piden aparte como en
 *   `app/groups/[id]`.
 *
 * Si una consulta secundaria falla, la pestaña se pinta con lo que hay: sin deseos cuenta cero, sin
 * perfiles la persona aparece como «Usuario» y sin alias (`user_aliases` es lo más secundario de
 * todo) se lee el nombre real. Lo que sí lanza es la lectura de tus pertenencias y de
 * tus grupos: sin ellas no hay pestaña que enseñar, y la pantalla lo dice.
 */

import { supabase } from '@/lib/supabase';
import { getUserAliases } from '@/lib/aliases';
import { buildPeople, type MembershipSource, type PersonRow, type PersonSource } from './personas';

/** Un grupo tal y como lo pinta la vista «Grupos»: nombre público, icono, cuántos sois y tu papel. */
export interface GroupRow {
    id: string;
    name: string;
    icon: string;
    /** Cuántas personas hay, contándote: «6 personas». */
    memberCount: number;
    isAdmin: boolean;
    /**
     * Cuántas personas administran el grupo (T7d): con una sola, quien administra no puede salir
     * sin dejar el grupo sin nadie. Se cuenta de las mismas filas de `group_members` que ya se leen
     * para la lista, sin consulta nueva.
     */
    adminCount: number;
    /** Las personas del grupo, para poder decir de quién es cada fila de «Personas». */
    memberIds: string[];
}

export interface PersonasData {
    groups: GroupRow[];
    people: PersonRow[];
    /** El perfil de cada persona, por id: la lista lo necesita para la fecha que se acerca. */
    profiles: Record<string, PersonSource>;
}

export const EMPTY_PERSONAS_DATA: PersonasData = { groups: [], people: [], profiles: {} };

interface MembershipRow {
    group_id: string;
    role?: string | null;
}

/**
 * Una fila de `group_members` tal y como llega de la consulta de **todo** el grupo: la persona y su
 * papel. El papel se lee sólo para contar administradores (T7d), no para pintar nada más.
 */
type GroupMemberRow = MembershipSource & { role?: string | null };

interface GroupSourceRow {
    id: string;
    name: string;
    icon: string | null;
}

/**
 * Carga todo lo que la pestaña necesita. Lanza sólo si falla lo imprescindible (tus pertenencias o
 * tus grupos); el resto degrada.
 */
export async function loadPersonas(userId: string): Promise<PersonasData> {
    const { data: myMemberships, error: membershipError } = await supabase
        .from('group_members')
        .select('group_id, role')
        .eq('user_id', userId);

    if (membershipError) {
        console.error('Error fetching memberships:', membershipError);
        throw membershipError;
    }

    const pertenencias = (myMemberships ?? []) as MembershipRow[];
    const groupIds = [...new Set(pertenencias.map((fila) => fila.group_id))];

    if (groupIds.length === 0) return EMPTY_PERSONAS_DATA;

    const [groupsResult, membersResult, aliases] = await Promise.all([
        supabase.from('groups').select('id, name, icon').in('id', groupIds),
        supabase.from('group_members').select('group_id, user_id, role').in('group_id', groupIds),
        // Los alias son un adorno privado: si `user_aliases` no contesta, la pestaña se pinta con
        // los nombres reales. Sin esta guarda su rechazo tumbaba la carga entera desde dentro del
        // `Promise.all`, justo lo que el módulo promete no hacer con lo secundario.
        readAliasesSafe(),
    ]);

    if (groupsResult.error) {
        console.error('Error fetching groups:', groupsResult.error);
        throw groupsResult.error;
    }

    const grupos = (groupsResult.data ?? []) as GroupSourceRow[];

    let memberships: GroupMemberRow[] = (membersResult.data ?? []) as GroupMemberRow[];
    if (membersResult.error) {
        console.error('Error fetching group members:', membersResult.error);
        memberships = [];
    }

    const profileIds = [...new Set(memberships.map((fila) => fila.user_id))];

    const [profilesById, wishCounts] = await Promise.all([
        loadProfiles(profileIds),
        // Los deseos se cuentan de las demás: los tuyos no son una fila de esta vista (S17).
        countVisibleWishes(profileIds.filter((id) => id !== userId)),
    ]);

    const roles = new Map(pertenencias.map((fila) => [fila.group_id, fila.role ?? 'member']));

    const groups: GroupRow[] = grupos.map((grupo) => {
        const delGrupo = memberships.filter((fila) => fila.group_id === grupo.id);

        return {
            id: grupo.id,
            name: grupo.name,
            icon: grupo.icon || '🎁',
            memberCount: delGrupo.length,
            isAdmin: roles.get(grupo.id) === 'admin',
            adminCount: delGrupo.filter((fila) => fila.role === 'admin').length,
            memberIds: delGrupo.map((fila) => fila.user_id),
        };
    });

    return {
        groups,
        people: buildPeople({
            userId,
            memberships,
            profiles: Object.values(profilesById),
            aliases,
            wishCounts,
        }),
        profiles: profilesById,
    };
}

/**
 * Las personas de **un** grupo, con lo que pinta la hoja de «ya estás en el grupo» (07 · P6): sus
 * perfiles, los deseos que puedes ver de cada una y tus alias de persona.
 *
 * Se reutiliza la misma carga que la lista —`loadProfiles`, `countVisibleWishes` y
 * `readAliasesSafe`— en vez de repetir las consultas: el número de deseos y el nombre que ves tienen
 * que ser los mismos en la hoja y en «Personas`, o la promesa de «ya ves lo que quieren» sería falsa
 * según la pantalla. Se llama **después** de unirse, que es cuando la RLS ya te deja leer el grupo.
 */
export async function loadGroupPeople(
    groupId: string,
    userId: string,
): Promise<{ people: PersonSource[]; wishCounts: Record<string, number>; aliases: Record<string, string> }> {
    const { data, error } = await supabase
        .from('group_members')
        .select('user_id')
        .eq('group_id', groupId);

    if (error) {
        console.error('Error fetching group members:', error);

        // Sin miembros leídos no se sabe quién hay: una lista vacía diría «Una persona, contigo
        // dentro». Se falla, y quien llama confirma el alta sin recuento.
        throw new Error(`Could not read the members of group ${groupId}`);
    }

    const ids = [...new Set(((data ?? []) as { user_id: string }[])
        .map((fila) => fila.user_id)
        .filter((id) => !!id && id !== userId))];

    const [profiles, wishCounts, aliases] = await Promise.all([
        loadProfiles(ids),
        countVisibleWishes(ids),
        readAliasesSafe(),
    ]);

    return {
        people: ids.map((id) => profiles[id] ?? { id, display_name: 'Usuario' }),
        wishCounts,
        aliases,
    };
}

/**
 * Los alias de persona, o ninguno: un fallo aquí no puede tumbar la lista (degradación).
 *
 * Se exporta porque la ficha de grupo (T7a) aplica el mismo nombre que ves con la misma regla: un
 * alias que no llega no puede dejar la ficha en blanco.
 */
export async function readAliasesSafe(): Promise<Record<string, string>> {
    try {
        return (await getUserAliases()) ?? {};
    } catch (error) {
        console.error('Error fetching aliases:', error);
        return {};
    }
}

/**
 * Los perfiles de esas personas, por id. Sin perfiles la lista sigue pintándose.
 *
 * Se exporta para que la ficha de grupo (T7a) no repita el `select` de `profiles` —con el que ya
 * lleva `birth_date` y `name_day`— ni su degradación.
 */
export async function loadProfiles(profileIds: readonly string[]): Promise<Record<string, PersonSource>> {
    if (profileIds.length === 0) return {};

    const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, birth_date, name_day')
        .in('id', [...profileIds]);

    if (error) {
        console.error('Error fetching profiles for group list:', error);
        return {};
    }

    return Object.fromEntries(
        ((data ?? []) as PersonSource[]).map((perfil) => [perfil.id, perfil]),
    );
}

/**
 * Cuenta los deseos **que puedes ver** de cada persona: se piden las filas y se cuentan aquí. La RLS
 * de `wishlist_items` decide qué llega, así que el número es el de la lista que abrirías al tocar a
 * esa persona.
 *
 * La ficha de grupo (T7a) la reutiliza tal cual y le pasa también tu id: en escritorio tu fila
 * lleva tu cuenta («5 deseos», 04 · D1), y contarla aquí es contar lo mismo que verías en tu lista.
 *
 * Lo recibido no cuenta (T9a2, S23): a los demás ya se lo esconde la RLS, pero tú lees todos tus
 * deseos, y los que ya tienes no son deseos pendientes. Se descartan aquí, donde ya se cuenta.
 */
export async function countVisibleWishes(profileIds: readonly string[]): Promise<Record<string, number>> {
    if (profileIds.length === 0) return {};

    const { data, error } = await supabase
        .from('wishlist_items')
        .select('user_id, received_at')
        .in('user_id', [...profileIds]);

    if (error) {
        console.error('Error counting visible wishes:', error);
        return {};
    }

    const cuenta: Record<string, number> = {};
    for (const fila of (data ?? []) as { user_id: string; received_at?: string | null }[]) {
        if (!fila.user_id || fila.received_at != null) continue;
        cuenta[fila.user_id] = (cuenta[fila.user_id] ?? 0) + 1;
    }

    return cuenta;
}

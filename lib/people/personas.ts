/**
 * El modelo de la vista «Personas» (artboard `design/rediseno-muro/07-personas.html`, T6a · S4, S17).
 *
 * Vive fuera de la pantalla porque lo que el tramo promete es **texto y una lista**: qué persona sale
 * una vez, cuántos deseos se ven, qué fecha se acerca y con qué palabras. Ese contrato se prueba sin
 * render, igual que los del detalle de un deseo (T5a) y los de Mi lista (T4a).
 *
 * Reglas del artboard que este módulo hace cumplir:
 *
 * 1. **Cada persona, una sola vez** (07 · clave 1): las mismas personas aparecen en varios grupos,
 *    así que la lista se construye juntando las pertenencias, no pintando una fila por grupo.
 * 2. **Tú no sales** (07 · clave 1 + S17): la fila propia la decisión del propietario la deja fuera.
 * 3. **La fecha se dice como en el artboard**: la más cercana lleva los días que faltan («La próxima:
 *    su santo, el 3 de diciembre · faltan 7 días») y las demás, sólo el día («Su cumpleaños, el 3 de
 *    febrero»); sin fechas, «Sin fechas todavía».
 * 4. **Los deseos son los que puedes ver** (S17): la cuenta sale de lo que la RLS te deja leer, no
 *    del total de la otra persona.
 */

import { MONTH_NAMES, parseProfileDate } from '@/lib/profile/dates';
import { daysUntilNextOccurrence } from '@/lib/wishlist/detail';

/** Lo que la lista necesita del perfil de otra persona. Nada más, para que valga a medias. */
export interface PersonSource {
    id: string;
    display_name?: string | null;
    avatar_url?: string | null;
    birth_date?: string | null;
    name_day?: string | null;
}

/** Una pertenencia leída de `group_members`, con el grupo al que pertenece. */
export interface MembershipSource {
    group_id: string;
    user_id: string;
}

/** Una persona de la vista «Personas», ya resuelta para pintarse. */
export interface PersonRow {
    id: string;
    /** El nombre que se ve: el alias si lo tienes, el público si no. */
    name: string;
    /** El nombre público, sólo cuando el alias lo tapa («Carmen · solo la llamas así tú»). */
    realName?: string;
    avatar?: string;
    wishCount: number;
    /** Los grupos en los que estáis los dos, en el orden en que llegaron. */
    groupIds: string[];
}

/** Una fecha que se acerca, ya dicha: «Su santo, el 16 de julio» y, si es la que viene, sus días. */
export interface PersonCelebration {
    label: string;
    days: number;
}

/** De dónde sale una fecha del perfil: el santo (`name_day`) o el cumpleaños (`birth_date`). */
export type CelebrationKind = 'santo' | 'cumple';

/**
 * Una fecha del perfil ya resuelta contra el calendario de hoy: qué es, qué día cae y cuántos días
 * faltan. Es la pieza que comparten la lista de «Personas», la hoja de unirse y la ficha de grupo
 * (T7a): cada pantalla decide cómo lo escribe, pero el día y la cuenta salen de aquí.
 */
export interface CelebrationDate {
    kind: CelebrationKind;
    day: number;
    month: number;
    /** Días que faltan para la próxima vez que cae (0 = hoy). */
    days: number;
}

export const NO_DATES_LINE = 'Sin fechas todavía';

/**
 * La antelación con la que una fecha deja de ser «un día del calendario» y pasa a ser «la próxima».
 *
 * Es 15 y no un número elegido aquí: es la antelación por defecto de los avisos de la app
 * (`group_reminder_settings.lead_days`), así que la lista empieza a decir «La próxima: … · faltan N
 * días» la misma semana en la que el aviso va a llegar, y una fecha de julio en noviembre se lee
 * como lo que es —un día del calendario— sin contarle los 232 días a nadie.
 */
export const UPCOMING_DAYS = 15;

/** «3 de diciembre»: el día y el mes, sin año (S10: el santo y el cumpleaños se ven así). */
export function dayAndMonth(day: number, month: number): string {
    return `${day} de ${MONTH_NAMES[month - 1]}`;
}

function daysInWords(days: number): string {
    if (days === 0) return 'es hoy';
    if (days === 1) return 'falta 1 día';
    return `faltan ${days} días`;
}

/** «Su santo» / «Su cumpleaños»: la etiqueta de la fecha dentro de una frase. */
export function celebrationLabel(kind: CelebrationKind): string {
    return kind === 'santo' ? 'Su santo' : 'Su cumpleaños';
}

/**
 * Las fechas que tiene una persona, la más cercana primero: el santo y el cumpleaños. Con las dos el
 * mismo día manda el santo, que es el orden en el que se miran.
 *
 * Devuelve la lista y no sólo la primera porque la ficha de grupo pinta **las dos** si caen cerca
 * (04 · P1: el santo y el cumpleaños de Javier en la misma lista).
 */
export function celebrationDates(
    person: Pick<PersonSource, 'name_day' | 'birth_date'> | null | undefined,
    today: Date,
): CelebrationDate[] {
    const santo = parseProfileDate(person?.name_day);
    const cumple = parseProfileDate(person?.birth_date);

    const fechas: CelebrationDate[] = [];

    if (santo) {
        fechas.push({ kind: 'santo', day: santo.day, month: santo.month, days: daysUntilNextOccurrence(santo, today) });
    }
    if (cumple) {
        fechas.push({ kind: 'cumple', day: cumple.day, month: cumple.month, days: daysUntilNextOccurrence(cumple, today) });
    }

    return fechas.sort((a, b) => a.days - b.days);
}

/**
 * La fecha **más cercana** de una persona, o `null` si no tiene ninguna. «Su santo» y «Su
 * cumpleaños» son las palabras del artboard; con las dos, manda la que llega antes.
 */
export function nearestCelebration(
    person: Pick<PersonSource, 'name_day' | 'birth_date'> | null | undefined,
    today: Date,
): PersonCelebration | null {
    const [primera] = celebrationDates(person, today);

    if (!primera) return null;

    return { label: `${celebrationLabel(primera.kind)}, el ${dayAndMonth(primera.day, primera.month)}`, days: primera.days };
}

/** ¿Esta fecha ya es «la próxima»? Es lo que hace que la fila lleve el énfasis del artboard. */
export function isUpcoming(celebration: PersonCelebration | null): boolean {
    return !!celebration && celebration.days <= UPCOMING_DAYS;
}

/**
 * La línea de la fecha, con las palabras del artboard: con la fecha cerca lleva cuánto falta («La
 * próxima: su santo, el 3 de diciembre · faltan 7 días», 07 · P1) y lejos se queda en el día («Su
 * santo, el 16 de julio»). Sin fechas lo dice: «Sin fechas todavía».
 */
export function celebrationLine(celebration: PersonCelebration | null): string {
    if (!celebration) return NO_DATES_LINE;

    // «Su santo» → «su santo»: la frase empieza por «La próxima:».
    const etiqueta = `${celebration.label.charAt(0).toLowerCase()}${celebration.label.slice(1)}`;

    return isUpcoming(celebration)
        ? `La próxima: ${etiqueta} · ${daysInWords(celebration.days)}`
        : celebration.label;
}

/** «11 personas en 3 grupos» (07 · P1) y «Nadie todavía · 0 grupos» (07 · P8). */
export function peopleCountLine(people: number, groups: number): string {
    if (people === 0) return `Nadie todavía · ${groups} ${groups === 1 ? 'grupo' : 'grupos'}`;

    const personas = `${people} ${people === 1 ? 'persona' : 'personas'}`;
    return `${personas} en ${groups} ${groups === 1 ? 'grupo' : 'grupos'}`;
}

/**
 * Los miembros de un grupo tal y como los pinta la hoja de «ya estás en el grupo» (07 · P6): su
 * nombre, su avatar, los deseos que puedes ver y la fecha que se acerca. Se resuelve aquí, sin
 * render y con las mismas piezas que la vista «Personas», porque la hoja no debe traer su propia
 * copia de los deseos ni de las fechas.
 */
export interface GroupMemberLine {
    id: string;
    name: string;
    avatar?: string;
    /** «2 deseos · cumpleaños el 21 de mayo», ya dicho. */
    meta: string;
}

export interface GroupMembersInput {
    /** Las personas que ya están en el grupo, en el orden en que llegaron. */
    members: readonly PersonSource[];
    /** Tus alias de persona, por `user_id`: el nombre que ves manda, como en la lista. */
    aliases: Record<string, string>;
    /** Los deseos que puedes ver de cada persona, ya contados. */
    wishCounts: Record<string, number>;
    today: Date;
    /** Las palabras de la línea de cada persona: la hoja de unirse es quien las decide. */
    line: (wishes: number, celebration: PersonCelebration | null) => string;
}

/** Una fila por persona del grupo (sin ti), con su nombre y su línea de deseos y fecha. */
export function groupMemberLines({ members, aliases, wishCounts, today, line }: GroupMembersInput): GroupMemberLine[] {
    return members.map((miembro) => {
        const alias = aliases[miembro.id]?.trim();
        const publico = miembro.display_name?.trim() || 'Usuario';

        return {
            id: miembro.id,
            name: alias || publico,
            avatar: miembro.avatar_url ?? undefined,
            meta: line(wishCounts[miembro.id] ?? 0, nearestCelebration(miembro, today)),
        };
    });
}

/** «6 personas · administras tú» / «4 personas» (07 · P2/P3, D1). */
export function groupMetaLine(members: number, isAdmin: boolean): string {
    const personas = `${members} ${members === 1 ? 'persona' : 'personas'}`;

    return isAdmin ? `${personas} · administras tú` : personas;
}

/** Sin tildes y en minúsculas: buscar «mar» encuentra «Marta» y «maría» también «María». */
function plegar(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

/** Filtra por el nombre que se ve. La búsqueda vacía no filtra nada. */
export function searchPeople(people: readonly PersonRow[], query: string): PersonRow[] {
    const buscado = plegar(query);

    if (!buscado) return [...people];

    return people.filter((persona) => plegar(persona.name).includes(buscado));
}

/**
 * Filtra los grupos por su nombre público, con la misma regla que las personas: sin distinguir
 * mayúsculas ni tildes. Es lo que hace que «mar» encuentre «Familia Martín» desde la vista
 * «Personas» y que la línea del salto pueda decir cuántos hay antes de ir.
 */
export function searchGroups<T extends { name: string }>(groups: readonly T[], query: string): T[] {
    const buscado = plegar(query);

    if (!buscado) return [...groups];

    return groups.filter((grupo) => plegar(grupo.name).includes(buscado));
}

export interface BuildPeopleInput {
    /** Quien mira: se queda fuera de la lista (S17). */
    userId: string;
    /** Todas las filas de `group_members` de tus grupos. */
    memberships: readonly MembershipSource[];
    /** Los perfiles de esas personas, por `id`. */
    profiles: readonly PersonSource[];
    /** Tus alias de persona (`user_aliases`), por `user_id`. Se siguen aplicando al nombre. */
    aliases: Record<string, string>;
    /** Los deseos que puedes ver de cada persona, ya contados. */
    wishCounts: Record<string, number>;
}

/**
 * Construye la lista: una fila por persona (sin ti), de la A a la Z por el nombre que se ve.
 *
 * La cuenta de deseos se recibe hecha a propósito: leer `wishlist_items` es una consulta y esto es
 * una función sin red. Quien la llama cuenta lo que la RLS deja ver, que es lo que se promete.
 */
export function buildPeople({
    userId,
    memberships,
    profiles,
    aliases,
    wishCounts,
}: BuildPeopleInput): PersonRow[] {
    const perfiles = new Map(profiles.map((perfil) => [perfil.id, perfil]));
    const gruposPorPersona = new Map<string, string[]>();

    for (const pertenencia of memberships) {
        if (!pertenencia.user_id || pertenencia.user_id === userId) continue;

        const grupos = gruposPorPersona.get(pertenencia.user_id) ?? [];
        if (!grupos.includes(pertenencia.group_id)) grupos.push(pertenencia.group_id);
        gruposPorPersona.set(pertenencia.user_id, grupos);
    }

    const filas: PersonRow[] = [];

    for (const [id, groupIds] of gruposPorPersona) {
        const perfil = perfiles.get(id);
        const alias = aliases[id]?.trim();
        const publico = perfil?.display_name?.trim() || 'Usuario';
        const nombre = alias || publico;

        filas.push({
            id,
            name: nombre,
            realName: alias && alias !== publico ? publico : undefined,
            avatar: perfil?.avatar_url ?? undefined,
            wishCount: wishCounts[id] ?? 0,
            groupIds,
        });
    }

    // `localeCompare` con `es`: la A a la Z del artboard, con tildes donde tocan.
    return filas.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}


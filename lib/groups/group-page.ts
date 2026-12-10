/**
 * El modelo de la ficha de grupo (artboard `design/rediseno-muro/04-ficha-grupo.html`, T7a · S4,
 * S7, S18).
 *
 * Vive fuera de la pantalla por la misma razón que el de «Personas» (T6a): lo que este tramo promete
 * es **texto y orden**, y eso se prueba sin render. La pantalla (T7b) sólo pinta lo que sale de aquí.
 *
 * Reglas del artboard que este módulo hace cumplir:
 *
 * 1. **Sales tú, y primero** (S18: «Sí, como el artboard»): la ficha incluye tu fila, con «Tú ·
 *    Administras el grupo» cuando administras, «Tú» a secas cuando no (L56), «Mi lista» en el móvil
 *    y «Ver mi lista» con tu cuenta de deseos en escritorio (04 · P1 y D1). Después, cada uno en el
 *    orden en que llegó al grupo: es el orden que enseña el artboard y el que ya usa la hoja de
 *    unirse (07 · P6).
 * 2. **El nombre que ves manda** (T6c): tu alias de persona se aplica a las demás filas y el nombre
 *    real queda detrás para no confundir a nadie; a tu propia fila no se le aplica alias.
 * 3. **Los deseos son los que puedes ver** (S17): la cuenta llega hecha desde `countVisibleWishes`,
 *    que cuenta las filas que la RLS te deja leer. Cero deseos no es un cero: es «Sin deseos
 *    todavía», las mismas palabras que en «Personas».
 * 4. **Las fechas se dicen como el artboard**: «Su santo · 3 de diciembre», «Cumpleaños · 9 de
 *    enero» o «Sin fechas todavía». La palabra del santo es **siempre** «Su santo» (L56): el
 *    artboard escribe «Onomástica» en una fila y «Su santo» en otra, pero las dos salen de la misma
 *    columna (`name_day`), así que la app no finge dos cosas distintas. El día y la cuenta salen de
 *    `lib/people/personas.ts`, que es donde se prueban.
 * 5. **«Próximas celebraciones» son las tres más cercanas de los demás, sin límite de días**
 *    (L56: «Las 3 más cercanas, sin límite»): se ordenan por cercanía, la primera lleva «La
 *    próxima» y las de tu propia lista no salen —son las de los demás, como en «Personas» (S17),
 *    y no se rellenan los huecos con las tuyas—. No hay ventana que recorte: el artboard dibuja
 *    una celebración a 16 días y otra a 44, y las dos entran.
 * 6. **Los permisos son del papel, no del creador** (S18: «Cualquier admin, con migración»): la
 *    pantalla decide con `isAdmin` (`group_members.role = 'admin'`), y `adminCount` es lo que impide
 *    que el último administrador se quede fuera del grupo (T7d).
 *
 * Sin red y sin render: todo lo que hace falta entra por parámetro, incluido el «hoy».
 */

import { wishCountWords } from '@/components/people/PersonRow';
import { DEMO_GROUP, DEMO_GROUP_MEMBERS } from '@/lib/tour/demo-data';
import { canLeaveGroup } from './group-options';
import {
    NO_DATES_LINE,
    celebrationDates,
    celebrationLabel,
    dayAndMonth,
    type CelebrationKind,
} from '@/lib/people/personas';

/** «La próxima»: la marca de la primera celebración de la lista (04 · P1 y D1). */
export const NEXT_CELEBRATION_LABEL = 'La próxima';

/**
 * Cuántas celebraciones caben en la lista (04 · P1 y D1, decisión del propietario en L56: «Las 3
 * más cercanas, sin límite»). No hay ventana de días: el tope es el número de filas.
 */
export const CELEBRATION_LIMIT = 3;

/** El papel dentro del grupo tal y como lo guarda `group_members.role`. */
export type GroupRole = 'admin' | 'member';

/** Lo que la ficha necesita del grupo: su nombre público, su icono y su código (que es su id). */
export interface GroupPageSource {
    id: string;
    name: string;
    icon?: string | null;
}

/** Los campos del perfil que se pintan en una fila. Nada más, para que valga a medias. */
export interface GroupMemberProfile {
    display_name?: string | null;
    avatar_url?: string | null;
    birth_date?: string | null;
    name_day?: string | null;
}

/**
 * Una pertenencia leída de `group_members` con el perfil de esa persona.
 *
 * El perfil viaja en `profiles` porque es la forma que ya consumen la pantalla de hoy y los datos de
 * ejemplo del tour (`DemoGroupMember`): así el modelo acepta los dos sin adaptadores y sin copias que
 * sólo se parecen.
 */
export interface GroupMemberSource {
    user_id: string;
    role?: string | null;
    profiles?: GroupMemberProfile | null;
}

/** Quien mira la ficha: tu id y tu perfil (nombre y avatar propios). */
export interface GroupPageViewer extends GroupMemberProfile {
    id: string;
}

/** Una fila de «Participantes», ya resuelta para pintarse. */
export interface GroupParticipantRow {
    id: string;
    /** El nombre que ves: tu alias si lo tienes, el público si no. */
    name: string;
    /** El nombre público, sólo cuando el alias lo tapa («Carmen» bajo «Abuela Carmen»). */
    realName?: string;
    avatar?: string;
    role: GroupRole;
    isYou: boolean;
    /** «4 deseos» contando lo que puedes ver. En tu fila, también: en escritorio se pinta. */
    wishCount: number;
    /** «4 deseos» / «1 deseo» / «Sin deseos todavía». */
    wishCountLine: string;
    /** La línea de la derecha en el móvil: tu cuenta, o «Mi lista» en tu fila (04 · P1). */
    mobileCountLine: string;
    /** La acción de escritorio: «Ver su lista» / «Ver mi lista» (04 · D1). */
    openListAction: string;
    /** «Su santo · 3 de diciembre», «Cumpleaños · 9 de enero» o «Sin fechas todavía». */
    dateLine: string;
    /** La segunda línea de la fila: «Tú · Administras el grupo» en la tuya, la fecha en las demás. */
    subline: string;
}

/** Una fila de «Próximas celebraciones», ya dicha (04 · P1 y D1). */
export interface GroupCelebrationRow {
    /** Clave de la fila: una persona puede tener dos fechas en la lista. */
    id: string;
    participantId: string;
    /** El nombre que ves de esa persona. */
    name: string;
    /** «Su santo» / «Su cumpleaños». */
    label: string;
    /** «Javier · Su santo». */
    title: string;
    /** «3 de diciembre». */
    dateLine: string;
    days: number;
    /** «Faltan 7 días» / «Falta 1 día» / «Es hoy». */
    daysLine: string;
    /** La primera de la lista: la que lleva «La próxima». */
    isNext: boolean;
}

/** Todo lo que la ficha de grupo pinta, ya resuelto. */
export interface GroupPageData {
    id: string;
    name: string;
    icon: string;
    /** El código del grupo: es su id, lo que la app enseña hoy como «Código: …». */
    code: string;
    /** «6 participantes · Tú lo administras» / «6 participantes» (04 · P1 y D1). */
    metaLine: string;
    /** «6 personas»: el subtítulo del bloque de participantes (04 · P1). */
    participantsLine: string;
    memberCount: number;
    /** `group_members.role = 'admin'` para ti: renombrar y eliminar son cosa de cualquier admin. */
    isAdmin: boolean;
    /** Cuántos administra: con uno solo, salir dejaría el grupo sin quien lo administre. */
    adminCount: number;
    /** Si puedes salir del grupo (T7d): el último administrador no. */
    canLeave: boolean;
    participants: GroupParticipantRow[];
    /** Las tres celebraciones más cercanas de los demás, sin ventana de días (L56). */
    celebrations: GroupCelebrationRow[];
}

export interface BuildGroupPageInput {
    group: GroupPageSource;
    /** Tú: tu fila se pinta siempre, aunque la lectura de miembros no te traiga (el tour no te trae). */
    viewer: GroupPageViewer;
    /** Los miembros del grupo tal y como llegan de `group_members`, con su perfil. */
    members: readonly GroupMemberSource[];
    /** Tus alias de persona (`user_aliases`), por `user_id`. */
    aliases: Record<string, string>;
    /** Los deseos que puedes ver de cada persona, ya contados (tú incluido). */
    wishCounts: Record<string, number>;
    today: Date;
}

/** «6 participantes · Tú lo administras» / «6 participantes» (04 · P1 y D1). */
export function groupPageMetaLine(memberCount: number, isAdmin: boolean): string {
    const participantes = `${memberCount} ${memberCount === 1 ? 'participante' : 'participantes'}`;

    return isAdmin ? `${participantes} · Tú lo administras` : participantes;
}

/** «6 personas»: el subtítulo del bloque de participantes (04 · P1). */
export function participantsLine(memberCount: number): string {
    return `${memberCount} ${memberCount === 1 ? 'persona' : 'personas'}`;
}

/** La segunda línea de tu fila (S18 y L56: ««Tú» a secas» cuando no administras). */
export function ownSubline(role: GroupRole): string {
    return role === 'admin' ? 'Tú · Administras el grupo' : 'Tú';
}

/** «Faltan 7 días» / «Falta 1 día» / «Es hoy», con mayúscula porque empieza la línea. */
export function daysLeftLine(days: number): string {
    if (days === 0) return 'Es hoy';
    if (days === 1) return 'Falta 1 día';
    return `Faltan ${days} días`;
}

/** La etiqueta de la fecha dentro de una fila: «Su santo · …», «Cumpleaños · …» (04 · P1). */
const ROW_DATE_LABEL: Record<CelebrationKind, string> = {
    santo: 'Su santo',
    cumple: 'Cumpleaños',
};

function esAdminRole(role: string | null | undefined): boolean {
    return role === 'admin';
}

interface ResolvedParticipant {
    id: string;
    profile: GroupMemberProfile | null;
    role: GroupRole;
    isYou: boolean;
}

/**
 * Resuelve las filas: tú primero y después cada uno en el orden en que llegó al grupo.
 *
 * Tu fila se añade siempre, también cuando la lectura de miembros no te incluye (los datos de
 * ejemplo del tour traen a las demás personas y dejan fuera a quien mira, con el recuento de la
 * tarjeta contándote a ti).
 */
function resolveParticipants(input: BuildGroupPageInput): ResolvedParticipant[] {
    const delGrupo = input.members.filter((miembro) => !!miembro.user_id);
    const miFila = delGrupo.find((miembro) => miembro.user_id === input.viewer.id);
    const vistos = new Set<string>([input.viewer.id]);

    const filas: ResolvedParticipant[] = [
        {
            id: input.viewer.id,
            profile: miFila?.profiles ?? input.viewer,
            role: esAdminRole(miFila?.role) ? 'admin' : 'member',
            isYou: true,
        },
    ];

    for (const miembro of delGrupo) {
        // El índice único de `group_members` ya impide repetir a una persona en un grupo; la guarda
        // evita pintar dos filas si alguna lectura llegara doblada.
        if (vistos.has(miembro.user_id)) continue;
        vistos.add(miembro.user_id);

        filas.push({
            id: miembro.user_id,
            profile: miembro.profiles ?? null,
            role: esAdminRole(miembro.role) ? 'admin' : 'member',
            isYou: false,
        });
    }

    return filas;
}

/** El nombre que se ve y, si el alias lo tapa, el público para la segunda línea (T6c). */
function visibleName(person: ResolvedParticipant, aliases: Record<string, string>) {
    const alias = person.isYou ? undefined : aliases[person.id]?.trim();
    const publico = person.profile?.display_name?.trim() || 'Usuario';
    const nombre = alias || publico;

    return { nombre, realName: alias && alias !== publico ? publico : undefined };
}

/** Construye la ficha: participantes con sus fechas y deseos, celebraciones y permisos. */
export function buildGroupPage(input: BuildGroupPageInput): GroupPageData {
    const personas = resolveParticipants(input);

    const participants: GroupParticipantRow[] = personas.map((persona) => {
        const { nombre, realName } = visibleName(persona, input.aliases);
        const cercana = celebrationDates(persona.profile, input.today)[0] ?? null;
        const dateLine = cercana
            ? `${ROW_DATE_LABEL[cercana.kind]} · ${dayAndMonth(cercana.day, cercana.month)}`
            : NO_DATES_LINE;
        const wishCount = input.wishCounts[persona.id] ?? 0;
        const cuenta = wishCountWords(wishCount);

        return {
            id: persona.id,
            name: nombre,
            realName,
            avatar: persona.profile?.avatar_url ?? undefined,
            role: persona.role,
            isYou: persona.isYou,
            wishCount,
            wishCountLine: cuenta,
            // En el móvil, tu fila lleva el enlace a tu lista donde las demás llevan su cuenta.
            mobileCountLine: persona.isYou ? 'Mi lista' : cuenta,
            openListAction: persona.isYou ? 'Ver mi lista' : 'Ver su lista',
            dateLine,
            subline: persona.isYou ? ownSubline(persona.role) : dateLine,
        };
    });

    const celebrations: GroupCelebrationRow[] = personas
        .filter((persona) => !persona.isYou)
        .flatMap((persona) => {
            const { nombre } = visibleName(persona, input.aliases);

            return celebrationDates(persona.profile, input.today).map((fecha) => {
                const label = celebrationLabel(fecha.kind);

                return {
                    id: `${persona.id}-${fecha.kind}`,
                    participantId: persona.id,
                    name: nombre,
                    label,
                    title: `${nombre} · ${label}`,
                    dateLine: dayAndMonth(fecha.day, fecha.month),
                    days: fecha.days,
                    daysLine: daysLeftLine(fecha.days),
                    isNext: false,
                };
            });
        })
        // La más cercana primero; con el mismo día manda el orden en que llegaron las filas.
        .sort((a, b) => a.days - b.days)
        .slice(0, CELEBRATION_LIMIT)
        .map((celebracion, indice) => ({ ...celebracion, isNext: indice === 0 }));

    const isAdmin = personas.find((persona) => persona.isYou)?.role === 'admin';
    const adminCount = personas.filter((persona) => persona.role === 'admin').length;
    const memberCount = personas.length;

    return {
        id: input.group.id,
        name: input.group.name,
        icon: input.group.icon || '🎁',
        code: input.group.id,
        metaLine: groupPageMetaLine(memberCount, isAdmin),
        participantsLine: participantsLine(memberCount),
        memberCount,
        isAdmin,
        adminCount,
        // S18: el último administrador no se deja salir y se explica (T7d). Cualquier otro, sí.
        // La regla es la misma que la de la hoja «Opciones»: vive en `lib/groups/group-options.ts`.
        canLeave: canLeaveGroup({ isAdmin, adminCount }),
        participants,
        celebrations,
    };
}

/** Quien mira el grupo de ejemplo del tour: no existe en la base y no tiene deseos ni fechas. */
const DEMO_VIEWER: GroupPageViewer = { id: 'tour-you', display_name: 'Tú', avatar_url: '🙂' };

/**
 * La ficha del grupo de ejemplo del tour (D5, S18: «/groups/tour-group siguen»).
 *
 * El grupo de bienvenida no existe en la base de datos y pedirlo daría un error: mientras el tour
 * está en marcha, la ficha se pinta con **el mismo modelo** que una de verdad —no con una copia que
 * se le parece—, así que las palabras, el orden de las filas y los estados son los de siempre. Tus
 * datos de ejemplo no traen fechas ni deseos, y eso es exactamente lo que el modelo pinta: «Sin
 * fechas todavía» y «Sin deseos todavía».
 *
 * La compone el modelo, no la pantalla, para que la ruta del tour no tenga su propio camino: pide
 * `buildDemoGroupPage()` en vez de `loadGroupPage()` y el resto es el mismo.
 */
export function buildDemoGroupPage(today: Date = new Date()): GroupPageData {
    return buildGroupPage({
        group: DEMO_GROUP,
        viewer: DEMO_VIEWER,
        members: DEMO_GROUP_MEMBERS,
        aliases: {},
        wishCounts: {},
        today,
    });
}

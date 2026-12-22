import { AVISOS_COPY } from './copy';
import { avisoTimeLabel } from './time';
import type { Notification, NotificationType } from '@/lib/notification-utils';

/**
 * La frase, el avatar, la hora y el destino de cada aviso (09 · T8a · S4, S16, S21).
 *
 * El artboard resume la pantalla en una regla: **cada aviso es una frase con nombre propio**. Nada
 * de «Notificación» ni de «Nuevo aviso»: quién, qué ha pasado y, aparte, el grupo y la hora. La
 * frase se parte en dos para que la fila pueda poner el nombre en negrita como el artboard
 * (`actorName` + `rest`) y para que la etiqueta accesible se pueda componer de una sola tirada
 * (`sentence`).
 *
 * El tipo decide tres cosas y ninguna más:
 *
 * | Tipo                   | Frase                                                  | Navega |
 * | ---------------------- | ------------------------------------------------------ | ------ |
 * | `wish_added`           | «X ha añadido «…».»                                     | sí     |
 * | `wish_reserved`        | «X ha reservado «…».»                                   | no     |
 * | `wish_unreserved`      | «Alguien ha dejado libre «…».» (anónimo, T8f · S22)     | sí     |
 * | `wish_received`        | «X ya tiene «…», que tenías reservado.» (T9a2 · S24)    | no     |
 * | `wish_deleted_by_owner`| «X ha eliminado «…», que tenías reservada.»             | no     |
 * | `birthday`             | «X cumple años pronto.»                                 | no     |
 * | `name_day`             | «X celebra su onomástica pronto.»                       | no     |
 * | `draw_performed`       | «X ha realizado el sorteo del Amigo Invisible.»         | no     |
 * | cualquier otro         | «X te ha enviado un aviso.»                             | no     |
 *
 * **El único destino que se conserva es el de hoy (S16/S21).** Un deseo añadido abre la lista de
 * quien lo publicó con el `?wish=` que abre ese deseo exacto, con el mismo objeto de navegación que
 * `NotificationMenu.handleNotificationClick` (la campana, retirada en T8c); `wish_deleted_by_owner` es la única fila que no
 * navega además, porque ya no hay nada que abrir. El resto se queda **sin enlace**, que es lo que
 * hace hoy la campana: sólo `wish_added` navegaba y el rediseño no añade un destino que nadie haya
 * pedido.
 *
 * El grupo va en la línea de metadatos, y **no** en la frase, como el artboard. Hay una excepción:
 * las filas que el artboard dibuja con la frase tranquilizadora «No hace falta que la compres» en
 * lugar del grupo —el deseo eliminado y el deseo que ya tiene su dueño (T9a2 · S24)—, que la
 * llevan en `emphasis`. Qué tipos esconden el grupo y qué frase lleva cada uno son **dos decisiones
 * separadas** (T9a3 · R2-002): cada fila conserva su propia frase aunque hoy digan lo mismo.
 */

/** Lo que el distintivo de la fila necesita saber para elegir icono y color. */
export type AvisoKind =
    | 'added'
    | 'reserved'
    | 'unreserved'
    | 'received'
    | 'deleted'
    | 'birthday'
    | 'name_day'
    | 'draw'
    | 'unknown';

/** El destino de una fila navegable: el contrato de siempre del `?wish=`. */
export interface AvisoHref {
    pathname: '/wishlist/[id]';
    params: { id: string; name: string; wish?: string };
}

export interface AvisoRow {
    id: string;
    kind: AvisoKind;
    /** El nombre de quien hizo la cosa, ya resuelto («Alguien» si su perfil no se puede leer). */
    actorName: string;
    /** Lo que sigue al nombre, en la misma frase: «ha añadido «…».» */
    rest: string;
    /** La frase entera, sin «Sin leer»: es lo que lee el lector de pantalla. */
    sentence: string;
    unread: boolean;
    /** El grupo del aviso, o `null` cuando el artboard no lo pinta en esa fila. */
    groupName: string | null;
    /**
     * La línea en negrita que sustituye al grupo en las filas que la llevan: la frase tranquilizadora
     * del deseo eliminado y la del deseo que ya tiene su dueño (T9a2 · S24). `null` en el resto.
     */
    emphasis: string | null;
    /** «hace 20 min» / «ayer, 18:40» / «el domingo». */
    time: string;
    /** El emoji o la foto del perfil, tal cual; la fila decide cómo pintarlo. */
    avatar: string | null;
    /** A dónde lleva la fila, o `null` si no es un enlace. */
    href: AvisoHref | null;
    /** La marca de tiempo original, en el nombre de la columna: es lo que agrupa el hilo. */
    created_at: string;
}

/**
 * Cuántas filas carga el hilo: las últimas 20, como la campana de hoy.
 *
 * El número no es una regla de la base (no se borra nada, S20): es lo que la pantalla enseña y lo
 * que su pie declara («Se muestran los últimos 20 avisos.»).
 */
export const AVISOS_LIST_LIMIT = 20;

/** El respaldo de siempre cuando el perfil del actor no se puede leer. */
const UNKNOWN_ACTOR = 'Alguien';
/** El respaldo del nombre en el enlace: es el que usa hoy la campana. */
const UNKNOWN_ACTOR_FOR_HREF = 'Usuario';

/**
 * El título del deseo, del `metadata` antes que de la tabla: la fila del deseo se borra y el aviso
 * se queda, así que el título denormalizado es el único que sigue existiendo (`wish_deleted_by_owner`
 * es exactamente ese caso).
 */
export function wishTitleFromNotification(notification: Notification): string {
    const raw = notification.metadata?.wish_title;
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    return notification.wish?.title || 'un deseo';
}

function kindFor(type: string): AvisoKind {
    switch (type as NotificationType) {
        case 'wish_added':
            return 'added';
        case 'wish_reserved':
            return 'reserved';
        case 'wish_unreserved':
            return 'unreserved';
        case 'wish_received':
            return 'received';
        case 'wish_deleted_by_owner':
            return 'deleted';
        case 'birthday':
            return 'birthday';
        case 'name_day':
            return 'name_day';
        case 'draw_performed':
            return 'draw';
        default:
            return 'unknown';
    }
}

/** La frase de cada tipo, sin el nombre delante. */
function restFor(type: string, wishTitle: string): string {
    switch (type as NotificationType) {
        case 'wish_added':
            return `ha añadido «${wishTitle}».`;
        case 'wish_reserved':
            return `ha reservado «${wishTitle}».`;
        case 'wish_unreserved':
            return `ha dejado libre «${wishTitle}».`;
        case 'wish_received':
            // T9a2 · S24: quien lo tenía reservado se entera de que ya no puede comprarlo.
            return `ya tiene «${wishTitle}», que tenías reservado.`;
        case 'wish_deleted_by_owner':
            return `ha eliminado «${wishTitle}», que tenías reservada.`;
        case 'birthday':
            return 'cumple años pronto.';
        case 'name_day':
            return 'celebra su onomástica pronto.';
        case 'draw_performed':
            return 'ha realizado el sorteo del Amigo Invisible.';
        default:
            return 'te ha enviado un aviso.';
    }
}

/**
 * El destino de la fila. **Sólo** el deseo añadido navega, y lo hace al mismo objeto que hoy:
 * la lista de quien lo publicó, con su nombre y el deseo concreto que trajo el aviso (S16).
 */
function hrefFor(notification: Notification): AvisoHref | null {
    if (notification.type === 'wish_unreserved') return unreservedHref(notification);
    if (notification.type !== 'wish_added' || !notification.actor_id) return null;

    return {
        pathname: '/wishlist/[id]',
        params: {
            id: notification.actor_id,
            name: notification.actor?.display_name || UNKNOWN_ACTOR_FOR_HREF,
            ...(notification.wish_id ? { wish: notification.wish_id } : {}),
        },
    };
}

/**
 * La reserva retirada abre ese deseo, que ya se puede reservar (T8f · S22). El aviso es anónimo,
 * así que la lista no sale del actor: el disparador guarda la dueña en el `metadata`
 * (`owner_id`, `owner_name`). Sin dueña o sin deseo no hay nada que abrir.
 */
function unreservedHref(notification: Notification): AvisoHref | null {
    const ownerId = notification.metadata?.owner_id;
    if (typeof ownerId !== 'string' || !ownerId || !notification.wish_id) return null;
    const ownerName = notification.metadata?.owner_name;

    return {
        pathname: '/wishlist/[id]',
        params: {
            id: ownerId,
            name: typeof ownerName === 'string' && ownerName.trim() ? ownerName.trim() : UNKNOWN_ACTOR_FOR_HREF,
            wish: notification.wish_id,
        },
    };
}

/**
 * Si la fila esconde el grupo: el artboard pone la frase tranquilizadora en su sitio (09 · P2;
 * T9a2 · S24).
 */
function hidesGroup(kind: AvisoKind): boolean {
    return kind === 'deleted' || kind === 'received';
}

/**
 * La frase que ocupa el sitio del grupo, por tipo (T9a3 · R2-002): cada fila decide la suya, con su
 * propia constante, aunque hoy las dos digan lo mismo.
 */
function emphasisFor(kind: AvisoKind): string | null {
    switch (kind) {
        case 'deleted':
            return AVISOS_COPY.deletedReassurance;
        case 'received':
            return AVISOS_COPY.receivedReassurance;
        default:
            return null;
    }
}

export function buildAvisoRow(notification: Notification, now: Date): AvisoRow {
    const kind = kindFor(notification.type);
    // La reserva retirada es anónima: nunca enseña a nadie, aunque llegue un actor.
    const actor = kind === 'unreserved' ? undefined : notification.actor;
    // T10d (S28): si el aviso tiene el nombre desnormalizado, se usa; si no (avisos
    // anteriores a la migración o ex miembros sin embed), se cae a «Alguien».
    // La reserva retirada es anónima (T8f · S22): nunca enseña a nadie, ni por embed
    // ni por metadata.
    const metaName = kind !== 'unreserved' ? notification.metadata?.actor_display_name : undefined;
    const actorName = (typeof metaName === 'string' && metaName.trim()) ? metaName.trim()
        : actor?.display_name?.trim() || UNKNOWN_ACTOR;
    const rest = restFor(notification.type, wishTitleFromNotification(notification));
    // El grupo sólo se pinta como metadato en las filas que lo llevan en el artboard. El deseo
    // recibido va como el eliminado: la frase tranquilizadora ocupa el sitio del grupo.
    const groupName = hidesGroup(kind) ? null : notification.group?.name || null;

    return {
        id: notification.id,
        kind,
        actorName,
        rest,
        sentence: `${actorName} ${rest}`,
        unread: !notification.is_read,
        groupName,
        emphasis: emphasisFor(kind),
        time: avisoTimeLabel(notification.created_at, now),
        avatar: kind !== 'unreserved'
            && typeof notification.metadata?.actor_avatar_url === 'string'
            && notification.metadata.actor_avatar_url.trim()
            ? notification.metadata.actor_avatar_url.trim()
            : actor?.avatar_url?.trim() || null,
        href: hrefFor(notification),
        created_at: notification.created_at,
    };
}

/** Las filas de una carga, en el orden en el que llegan (de la más nueva a la más vieja). */
export function buildAvisoRows(notifications: readonly Notification[], now: Date): AvisoRow[] {
    return notifications.map((notification) => buildAvisoRow(notification, now));
}

/**
 * La etiqueta accesible de la fila: la frase entera y, cuando toca, «Sin leer» en palabras.
 *
 * «Sin leer» nunca se dice sólo con color (09 · nota 4): el fondo, la píldora y el número de la
 * pestaña acompañan, pero es este texto el que hace que un lector de pantalla lo diga.
 */
export function avisoRowLabel(row: AvisoRow): string {
    return row.unread ? `${row.sentence} ${AVISOS_COPY.unreadWord}` : row.sentence;
}

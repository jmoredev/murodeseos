import type { Notification } from '@/lib/notification-utils';
import { MONTH_NAMES, parseProfileDate } from '@/lib/profile/dates';
import { daysBetween } from './time';

/**
 * «Próximas celebraciones»: el modelo (09 · P1 y D1 · T8d · S20, S21).
 *
 * El bloque **no tiene consulta propia** (S21, y la preferencia del propietario): sale de los avisos
 * de cumpleaños y santo que la pantalla ya carga. El RPC `generate_birthday_reminders`
 * (`supabase/migrations/20260930160000_birthday_name_day_reminders.sql`) crea esas filas con este
 * `metadata`:
 *
 * | Clave                   | Qué es                                                        |
 * | ----------------------- | ------------------------------------------------------------- |
 * | `event_date`            | la fecha del evento, `YYYY-MM-DD` (ya resuelta al año que toca) |
 * | `event_year`            | el año con el que la base evita duplicados                      |
 * | `honoree_id`            | a quién se celebra (es también `actor_id` y `profiles.id`)      |
 * | `honoree_display_name`  | su nombre público, denormalizado                                |
 *
 * El grupo viene en `group_id` + `group.name`, y el avatar en `actor.avatar_url`, como en el resto
 * del hilo. Así la fila se puede pintar sin una segunda lectura y sin tocar `profiles`.
 *
 * Reglas que este módulo hace cumplir, y por qué:
 *
 * 1. **Una fila por persona y tipo** (`honoree_id` + `kind`). El mismo cumpleaños llega recordado
 *    desde cada grupo en el que coincidís; en el bloque es una sola celebración. El cumpleaños y el
 *    santo de la misma persona **sí** son dos filas: son dos fechas distintas.
 * 2. **Sólo lo que está por llegar**, contado en **días de calendario locales** (0 = hoy); una fecha
 *    de ayer ya no es una celebración próxima y no se pinta. La fecha se lee de la cadena, no con
 *    `new Date('2026-12-03')`: eso es UTC y en un huso negativo se convierte en el 2 de diciembre
 *    (la misma lección de `lib/profile/dates.ts`).
 * 3. **La fecha manda**: se ordena de la más cercana a la más lejana, y la primera es la destacada
 *    (`.av-celeb-next` en el artboard). Con el mismo día manda el santo, como en
 *    `lib/people/personas.ts`, y después el nombre, para que el orden no dependa del de la consulta.
 * 4. **Las palabras son las del artboard**: «Su santo» siempre (S18 · L56), «Su cumpleaños»,
 *    «3 de diciembre», y la cuenta «faltan 7 días» / «mañana» / «hoy» (ver
 *    `celebrationCountdownLabel`).
 * 5. **Sin filas no hay bloque**: el hueco de `AvisosScreen` desaparece, no queda un título vacío.
 *
 * No hay tope de filas: las que hay son las que la base ya generó con la antelación de cada grupo
 * (`group_reminder_settings.lead_days`), y recortarlas aquí escondería una celebración que el
 * usuario ya recibió. El tope de tres de la ficha de grupo (T7, L56) es otra superficie y otra
 * decisión.
 */

/**
 * Los dos tipos de aviso que son una celebración. El host los usa para **no repetirlos** en el hilo
 * por días (S21: «no se repiten en la lista por días»): ver `splitCelebrationNotifications`.
 */
export const CELEBRATION_NOTIFICATION_TYPES = ['birthday', 'name_day'] as const;

/** `birthday` (cumpleaños) o `name_day` (santo). */
export type CelebrationKind = (typeof CELEBRATION_NOTIFICATION_TYPES)[number];

/** Las palabras del bloque, literales del artboard 09 (P1 y D1). */
export const CELEBRATIONS_COPY = {
    /** El título del bloque, en el móvil y en la tarjeta de escritorio. */
    heading: 'Próximas celebraciones',
    /** La píldora de P1. */
    newPillMobile: 'Nuevo en el rediseño',
    /** En escritorio el artboard la abrevia. */
    newPillDesktop: 'Nuevo',
    /** La nota de la tarjeta de D1: la antelación la elige cada uno por grupo. */
    desktopSubtitle: 'De tus grupos, con la antelación que elijas.',
    /** El pie de D1: lleva a la vista «Personas» de siempre. */
    seeAll: 'Ver todas en Personas',
    /** S7: la vista «Grupos» con el `?tab=` que ya existía. */
    seeAllHref: '/?tab=groups',
} as const;

/** El destino de una fila: el contrato de siempre de la ficha de una persona. */
export interface CelebrationHref {
    pathname: '/wishlist/[id]';
    params: { id: string; name: string };
}

/** Una celebración ya resuelta para pintar. */
export interface CelebrationRow {
    /** Clave estable para React y para el `testID`: `<persona>:<tipo>`. */
    id: string;
    /** `honoree_id` del `metadata` (o el actor): a quién se celebra. */
    honoreeId: string | null;
    /** Su nombre público, o «Alguien» si el perfil no se puede leer (como el resto del hilo). */
    name: string;
    kind: CelebrationKind;
    /** «Su santo» / «Su cumpleaños». */
    kindLabel: string;
    /** «Javier · Su santo». */
    title: string;
    day: number;
    month: number;
    year: number;
    /** «3 de diciembre». */
    dateLabel: string;
    /** Días de calendario que faltan (0 = hoy). Nunca negativo: lo pasado no se construye. */
    days: number;
    /** «faltan 7 días» / «mañana» / «hoy». */
    countdownLabel: string;
    /** La línea del móvil: «3 de diciembre · faltan 7 días». */
    detailLine: string;
    /** La línea de escritorio, con el grupo: «3 de diciembre · faltan 7 días · Familia Martín». */
    desktopDetailLine: string;
    /** El grupo del aviso que se conservó, o `null` si no llegó. */
    groupName: string | null;
    /** El emoji o la foto del perfil, tal cual; la fila decide cómo pintarlo. */
    avatar: string | null;
    /** La más cercana, la que el artboard pinta destacada. */
    isNext: boolean;
    /** A dónde lleva la fila, o `null` si no se sabe a quién celebrar. */
    href: CelebrationHref | null;
}

/** El respaldo de siempre cuando el perfil del actor no se puede leer. */
const UNKNOWN_NAME = 'Alguien';

/** «falta 1 día» / «faltan N días», en la lengua del artboard («faltan 7 días», «faltan 44 días»). */
export function celebrationCountdownLabel(days: number): string {
    // Cero es «hoy» y uno es «mañana»: son las dos palabras con las que el español de España dice
    // estas dos fechas sin contar días, y encajan detrás del «·» de la fecha mejor que «falta 1
    // día» / «es hoy» (que es como las escribe la ficha de grupo, donde la cuenta empieza la línea).
    if (days <= 0) return 'hoy';
    if (days === 1) return 'mañana';
    return `faltan ${days} días`;
}

/** «3 de diciembre»: día y mes, sin año (S10: el santo y el cumpleaños se ven así). */
export function celebrationDateLabel(day: number, month: number): string {
    return `${day} de ${MONTH_NAMES[month - 1]}`;
}

/** «Su santo» siempre para el onomástico (S18 · L56), «Su cumpleaños» para el cumpleaños. */
export function celebrationKindLabel(kind: CelebrationKind): string {
    return kind === 'name_day' ? 'Su santo' : 'Su cumpleaños';
}

/** La etiqueta accesible de la fila: qué se celebra, cuándo y a quién abre. */
export function celebrationRowLabel(row: CelebrationRow): string {
    const base = `${row.title}. ${row.detailLine}.`;

    return row.href ? `${base} Ver la lista de ${row.name}.` : base;
}

/** ¿Esta fila de `notifications` es una celebración? */
export function isCelebrationNotification(notification: { type: string }): boolean {
    return (CELEBRATION_NOTIFICATION_TYPES as readonly string[]).includes(notification.type);
}

/**
 * Parte los avisos ya cargados en «celebraciones» y «el resto del hilo».
 *
 * Es lo que necesita el host para que una celebración **no se repita** en la lista por días (S21)
 * sin cargar nada dos veces: las mismas filas alimentan el bloque y se quitan del hilo.
 */
export function splitCelebrationNotifications<T extends { type: string }>(
    notifications: readonly T[],
): { celebrations: T[]; others: T[] } {
    const celebrations: T[] = [];
    const others: T[] = [];

    for (const notification of notifications) {
        if (isCelebrationNotification(notification)) celebrations.push(notification);
        else others.push(notification);
    }

    return { celebrations, others };
}

function readString(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** El `metadata` de una fila, sin ceros ni `null`: lo que falta se trata como ausente. */
function metadataOf(notification: Notification): Record<string, unknown> {
    const metadata = notification.metadata;

    return metadata && typeof metadata === 'object' ? metadata : {};
}

/**
 * La fecha del evento, leída de la cadena `YYYY-MM-DD` (nunca con `new Date(...)`, que la
 * interpretaría como UTC). `null` si no está o no es una fecha del calendario.
 */
function eventDateOf(notification: Notification) {
    const raw = metadataOf(notification).event_date;

    return typeof raw === 'string' ? parseProfileDate(raw) : null;
}

function compareNames(a: string, b: string): number {
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

/**
 * De las filas de `notifications` a las filas del bloque: una por persona y tipo, sólo las que
 * están por llegar, ordenadas y con su línea ya escrita.
 *
 * `now` se recibe siempre para poder fijar el reloj en los tests: la pantalla pasa el suyo (el
 * mismo que usa para agrupar el hilo, así la fecha y la cuenta no pueden contradecirse).
 */
export function buildCelebrationRows(
    notifications: readonly Notification[],
    now: Date,
): CelebrationRow[] {
    const porClave = new Map<string, { row: CelebrationRow; order: number }>();
    let order = 0;

    for (const notification of notifications) {
        if (!isCelebrationNotification(notification)) continue;

        const fecha = eventDateOf(notification);
        if (!fecha) continue;

        // El día del calendario local: la fecha del evento, sin horas, contra hoy.
        const cuando = new Date(fecha.year, fecha.month - 1, fecha.day);
        const days = daysBetween(now, cuando);
        if (days < 0) continue; // Ya pasó: no es una celebración próxima.

        const metadata = metadataOf(notification);
        const honoreeId = readString(metadata.honoree_id) ?? readString(notification.actor_id);
        const name =
            readString(metadata.honoree_display_name) ??
            readString(notification.actor?.display_name) ??
            UNKNOWN_NAME;

        const kind = notification.type as CelebrationKind;
        const kindLabel = celebrationKindLabel(kind);
        const dateLabel = celebrationDateLabel(fecha.day, fecha.month);
        const countdownLabel = celebrationCountdownLabel(days);
        const groupName = readString(notification.group?.name);
        const detailLine = `${dateLabel} · ${countdownLabel}`;

        const row: CelebrationRow = {
            id: `${honoreeId ?? name}:${kind}`,
            honoreeId,
            name,
            kind,
            kindLabel,
            title: `${name} · ${kindLabel}`,
            day: fecha.day,
            month: fecha.month,
            year: fecha.year,
            dateLabel,
            days,
            countdownLabel,
            detailLine,
            desktopDetailLine: groupName ? `${detailLine} · ${groupName}` : detailLine,
            groupName,
            avatar: readString(notification.actor?.avatar_url),
            isNext: false,
            href: honoreeId
                ? { pathname: '/wishlist/[id]', params: { id: honoreeId, name } }
                : null,
        };

        const previa = porClave.get(row.id);
        // Si la misma celebración llegó desde varios grupos, gana la del día más cercano (y, con el
        // mismo día, la primera: el aviso ya es uno por persona y tipo en la base).
        if (!previa || row.days < previa.row.days) {
            porClave.set(row.id, { row, order: previa?.order ?? order });
        }

        order += 1;
    }

    return [...porClave.values()]
        .sort((a, b) => {
            if (a.row.days !== b.row.days) return a.row.days - b.row.days;
            // Con el mismo día manda el santo, como en la ficha de grupo (`celebrationDates`).
            if (a.row.kind !== b.row.kind) return a.row.kind === 'name_day' ? -1 : 1;
            const porNombre = compareNames(a.row.name, b.row.name);
            return porNombre !== 0 ? porNombre : a.order - b.order;
        })
        .map(({ row }, indice) => ({ ...row, isNext: indice === 0 }));
}

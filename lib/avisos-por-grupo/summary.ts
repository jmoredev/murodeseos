import type {
    GroupNotificationPreferences,
    GroupNotificationType,
} from '@/lib/group-notification-preferences';
import { leadDaysLabel } from '@/lib/reminder-utils';

/**
 * El resumen de una fila de «Avisos por grupo» (09 · P6 y la tarjeta de D1 · T8b · S4, S7, S18).
 *
 * La pantalla del grupo (T7f) dibuja **cinco** interruptores —el sexto tipo guardado,
 * `draw_performed`, no se puede cambiar allí—, así que el resumen cuenta esos mismos cinco: lo que
 * el resumen no puede enseñar no es una elección que el usuario haya podido hacer en esta app, y
 * nombrarla aquí sería contar un ajuste que no existe en ninguna pantalla.
 *
 * El artboard da dos ejemplos —«Todo activado · avisa 7 días antes» y «Sin avisos de deseos · 15
 * días antes»— y este módulo es la escalera completa. Las reglas, en orden:
 *
 * 1. **Nada apagado** → «Todo activado» (literal de P6).
 * 2. **Todo apagado** → «Sin ningún aviso» y **sin** cola de antelación: no hay nada que anunciar,
 *    así que un «avisa 7 días antes» al lado sería una contradicción.
 * 3. Lo apagado se dice **por mitades**: los tres avisos de deseos juntos son «sin avisos de
 *    deseos» (literal de P6); si sólo faltan algunos, se nombran («sin reservas ni deseos
 *    nuevos»). Las fechas, igual («sin cumpleaños ni santos»). Las dos mitades se unen con «y»
 *    («sin reservas y sin santos»), que es lo que se lee de un vistazo en una línea de 15 px.
 * 4. **La antelación sólo aparece si queda algún aviso de fechas**: `lead_days` gobierna los avisos
 *    de cumpleaños y santo (el RPC `generate_birthday_reminders`), así que anunciarla cuando esos
 *    dos están apagados sería prometer un aviso que no va a llegar.
 * 5. **La antelación se escribe tal cual**: 3, 7 y 14 son la lista corta de T7f, y un valor guardado
 *    fuera de ella —el 15 por defecto, o cualquier otro— se enseña sin recortar (S18).
 * 6. **El móvil usa el verbo del artboard** («avisa 7 días antes», P6) y **el escritorio no** («7
 *    días antes», D1), que es la única diferencia de palabras entre los dos dibujos de esta fila.
 */

/** Los tres avisos de deseos: los que el artboard agrupa en «avisos de deseos». */
export const SUMMARY_WISH_TYPES = [
    'wish_reserved',
    'wish_added',
    'wish_deleted_by_owner',
] as const satisfies readonly GroupNotificationType[];

/** Los dos avisos de fechas: los únicos que `lead_days` gobierna. */
export const SUMMARY_DATE_TYPES = ['birthday', 'name_day'] as const satisfies readonly GroupNotificationType[];

/**
 * Los cinco tipos que el resumen cuenta, en el orden en que se nombran. Es el mismo conjunto que
 * dibuja `GROUP_NOTIFICATION_ROWS` en la pantalla del grupo (T7f), sin el sorteo.
 */
export const SUMMARY_TYPES = [...SUMMARY_WISH_TYPES, ...SUMMARY_DATE_TYPES] as const;

/** Cómo se nombra cada aviso apagado dentro de la frase. */
const ITEM_LABEL: Record<(typeof SUMMARY_TYPES)[number], string> = {
    wish_reserved: 'reservas',
    wish_added: 'deseos nuevos',
    wish_deleted_by_owner: 'deseos retirados',
    birthday: 'cumpleaños',
    name_day: 'santos',
};

/** Las palabras fijas del resumen. Los literales del artboard no se reformulan. */
export const GROUP_SUMMARY_COPY = {
    /** P6, fila 1: nada apagado. */
    allOn: 'Todo activado',
    /** P6, fila 2 y D1: los tres avisos de deseos apagados. */
    noWishes: 'sin avisos de deseos',
    /** Los dos avisos de fechas apagados. */
    noDates: 'sin cumpleaños ni santos',
    /** Nada encendido: no se añade antelación. */
    none: 'Sin ningún aviso',
    /** El verbo de la antelación, sólo en el móvil (P6 comparte espacio con la tarjeta de D1). */
    mobileLead: 'avisa',
    /** El separador entre el resumen y la antelación (« · »). */
    separator: ' · ',
} as const;

/** «reservas» · «reservas ni santos» · «reservas, deseos nuevos ni santos» (español de España). */
function enumerate(items: readonly string[]): string {
    if (items.length <= 1) return items[0] ?? '';
    return `${items.slice(0, -1).join(', ')} ni ${items[items.length - 1]}`;
}

function offTypes(preferences: GroupNotificationPreferences, types: readonly GroupNotificationType[]): string[] {
    return types.filter((type) => !preferences[type]).map((type) => ITEM_LABEL[type as (typeof SUMMARY_TYPES)[number]]);
}

/** «sin avisos de deseos» / «sin reservas ni deseos nuevos» / `null` si están todos encendidos. */
function wishesClause(preferences: GroupNotificationPreferences): string | null {
    const apagados = SUMMARY_WISH_TYPES.filter((type) => !preferences[type]);
    if (apagados.length === 0) return null;
    if (apagados.length === SUMMARY_WISH_TYPES.length) return GROUP_SUMMARY_COPY.noWishes;

    return `sin ${enumerate(offTypes(preferences, SUMMARY_WISH_TYPES))}`;
}

/** «sin cumpleaños ni santos» / «sin santos» / `null` si están los dos encendidos. */
function datesClause(preferences: GroupNotificationPreferences): string | null {
    const apagados = SUMMARY_DATE_TYPES.filter((type) => !preferences[type]);
    if (apagados.length === 0) return null;
    if (apagados.length === SUMMARY_DATE_TYPES.length) return GROUP_SUMMARY_COPY.noDates;

    return `sin ${enumerate(offTypes(preferences, SUMMARY_DATE_TYPES))}`;
}

/**
 * El resumen de una fila: qué avisos te llegan de ese grupo y con cuánta antelación.
 *
 * `leadDays` llega ya resuelto por la carga (15 cuando no hay fila guardada), así que aquí no hay
 * valores por defecto ni consultas: es una función pura y el orden de las palabras se puede fijar en
 * una prueba.
 */
export function groupSummaryLine(
    preferences: GroupNotificationPreferences,
    leadDays: number,
    options: { desktop?: boolean } = {},
): string {
    const apagados = SUMMARY_TYPES.filter((type) => !preferences[type]);

    if (apagados.length === 0) return withLeadDays(GROUP_SUMMARY_COPY.allOn, preferences, leadDays, options);

    // Nada encendido: no se anuncia una antelación que no va a usarse.
    if (apagados.length === SUMMARY_TYPES.length) return GROUP_SUMMARY_COPY.none;

    const partes = [wishesClause(preferences), datesClause(preferences)].filter(
        (parte): parte is string => parte !== null,
    );
    const frase = partes
        .map((parte, indice) => (indice === 0 ? parte.charAt(0).toUpperCase() + parte.slice(1) : parte))
        .join(' y ');

    return withLeadDays(frase, preferences, leadDays, options);
}

/** Añade « · avisa 7 días antes» sólo si queda algún aviso de fechas encendido. */
function withLeadDays(
    base: string,
    preferences: GroupNotificationPreferences,
    leadDays: number,
    options: { desktop?: boolean },
): string {
    const hayFechas = SUMMARY_DATE_TYPES.some((type) => preferences[type]);
    if (!hayFechas) return base;

    const antelacion = leadDaysLabel(leadDays);
    const cola = options.desktop ? antelacion : `${GROUP_SUMMARY_COPY.mobileLead} ${antelacion}`;

    return `${base}${GROUP_SUMMARY_COPY.separator}${cola}`;
}

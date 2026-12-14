/**
 * Las palabras de la pantalla «Avisos» (09 · T8a · S4, S20, S21).
 *
 * Viven aquí y no repartidas por la pantalla para que los tests y los e2e puedan citarlas sin
 * copiarlas, y porque casi todas son **literales del artboard**: no se reformulan.
 *
 * Las dos excepciones están decididas por el propietario y se marcan en su sitio:
 *
 * - el pie dice «Se muestran los últimos 20 avisos.» (S20), no el «Solo se guardan los últimos 20
 *   avisos.» del artboard;
 * - «Sin leer» y el resumen de la cabecera usan **dos cuentas exactas** sobre la tabla, no sobre las
 *   20 filas cargadas (S21).
 */

export const AVISOS_COPY = {
    /** El título de la pantalla (09 · `.av-title`). */
    title: 'Avisos',
    /** La acción de la cabecera (09 · `.av-mark`); desaparece si no hay nada sin leer (09 · P3). */
    markAll: 'Marcar todo como leído',
    /** La entrada a los ajustes por grupo, en el móvil (09 · `.av-set`). */
    settingsEntryTitle: 'Avisos por grupo',
    settingsEntrySubtitle: 'Elige qué te avisamos de cada grupo',
    /** La tarjeta de la columna derecha en escritorio (09 · D1). */
    desktopSettingsNote: 'Lo que cambies aquí solo te afecta a ti.',
    /** La píldora de la fila sin leer: nunca solo el color (09 · nota 4). */
    unreadWord: 'Sin leer',
    /** La frase de la fila de deseo eliminado (09 · P2). */
    deletedReassurance: 'No hace falta que la compres',
    /**
     * La frase de la fila del deseo que ya tiene su dueño (T9a2 · S24; propia desde T9a3 · R2-002).
     *
     * Dice lo mismo que la del eliminado, pero es **otra** constante: cada fila elige la suya en
     * `lib/avisos/rows.ts`, así que cambiar una no cambia la otra sin querer.
     */
    receivedReassurance: 'No hace falta que la compres',
    /** El pie de la lista (S20). */
    footer: 'Se muestran los últimos 20 avisos.',
    /** El vacío de P3: qué llegará aquí y las dos salidas. */
    emptyTitle: 'Todavía no hay avisos',
    emptyBody:
        'Aquí verás cuando alguien añada un deseo, cuando reserven uno y cuando se acerque un cumpleaños. De momento no ha pasado nada.',
    emptyPrimaryAction: 'Ver mis grupos',
    emptySecondaryAction: 'Ajustes de avisos',
    /** La carga y el fallo, con las palabras y la forma de T6a. */
    loading: 'Cargando avisos',
    loadFailed: 'No se han podido cargar los avisos. Inténtalo de nuevo.',
    retry: 'Reintentar',
    /** El brindis de error de «Marcar todo como leído». */
    markAllFailed: 'No se han podido marcar como leídos. Inténtalo de nuevo.',
    /** La ruta de los ajustes por grupo (T8b). */
    groupSettingsHref: '/avisos/grupos',
    /** La vista «Grupos» de la pestaña de Personas, con el `?tab=` de siempre (S7). */
    groupsTabHref: '/?tab=groups',
} as const;

/**
 * «2 sin leer · de 7 en total» y, sin nada pendiente, «Nada sin leer» (09 · P1 y P3).
 *
 * Las dos cuentas vienen de `notifications` con `count: 'exact'` (S21): una de las filas sin leer y
 * otra del total. Por eso el total puede ser mayor que las 20 filas cargadas y no se recorta.
 */
export function summaryLine(unread: number, total: number): string {
    if (unread <= 0) return 'Nada sin leer';
    return `${unread} sin leer · de ${total} en total`;
}

/** «3 avisos» / «1 aviso»: la cuenta de cada día del hilo (09 · `.av-day-n`). */
export function avisosCountLabel(count: number): string {
    return count === 1 ? '1 aviso' : `${count} avisos`;
}

import type { GroupNotificationType } from '@/lib/group-notification-preferences';

/**
 * Las palabras de «Avisos de «Familia Martín»» (04 · P3, T7f · S4, S18).
 *
 * Viven aquí y no repartidas por la pantalla para que los tests y los e2e puedan citarlas sin
 * copiarlas, y porque son **literales del artboard**: no se reformulan.
 *
 * Ojo con la diferencia deliberada respecto a `GROUP_NOTIFICATION_OPTIONS`
 * (`lib/group-notification-preferences.ts`): aquello es el catálogo guardado —seis tipos, con el
 * sorteo y con otras etiquetas— y esto es lo que dibuja **esta** pantalla. El mapeo entre las dos
 * cosas es el campo `type` de cada fila:
 *
 * | Fila del artboard                  | Se guarda en                |
 * | ---------------------------------- | --------------------------- |
 * | Alguien reserva un regalo          | `wish_reserved`             |
 * | Alguien añade un deseo             | `wish_added`                |
 * | Se quita un deseo que reservaste   | `wish_deleted_by_owner`     |
 * | Cumpleaños                         | `birthday`                  |
 * | Santos                             | `name_day`                  |
 *
 * `draw_performed` (el sorteo) **no se dibuja** aquí: su valor guardado no se toca al guardar.
 */

export interface GroupNotificationRow {
    type: GroupNotificationType;
    title: string;
    description: string;
}

export const GROUP_NOTIFICATION_ROWS: GroupNotificationRow[] = [
    {
        type: 'wish_reserved',
        title: 'Alguien reserva un regalo',
        description: 'Para saber qué ya está cogido.',
    },
    {
        type: 'wish_added',
        title: 'Alguien añade un deseo',
        description: 'Para descubrir ideas nuevas a tiempo.',
    },
    {
        type: 'wish_deleted_by_owner',
        title: 'Se quita un deseo que reservaste',
        description: 'Para que no compres algo que ya no hace falta.',
    },
    {
        type: 'birthday',
        title: 'Cumpleaños',
        description: 'El día en que cumplen años.',
    },
    {
        type: 'name_day',
        title: 'Santos',
        description: 'El día de su santo.',
    },
];

export const NOTIFICATIONS_COPY = {
    /** El título de la pantalla (`.gx-set-h`). */
    title: 'Avisos',
    /** La leyenda del bloque de interruptores (`.gx-legend`). */
    legend: 'Elige qué quieres que te avisemos de este grupo.',
    /** La etiqueta del selector de antelación (`.gx-label`). */
    leadDaysLabel: 'Avísame con antelación',
    /** El botón único de guardado (`.gx-save`). */
    save: 'Guardar cambios',
    /** La nota que cierra la pantalla (`.gx-note`). */
    note: 'Solo cambia tus avisos: el resto del grupo sigue con los suyos.',
    /** Estado del interruptor (`.gx-sw-s`). */
    on: 'Sí',
    off: 'No',
    /** Anuncio del esqueleto (patrón de T6a). */
    loading: 'Cargando tus avisos',
    /** El aviso de que la carga falló, con las palabras de T6a. */
    loadFailed: 'No se han podido cargar tus avisos. Inténtalo de nuevo.',
    /** El botón del aviso de error. */
    retry: 'Reintentar',
} as const;

/**
 * Las palabras de «Avisos por grupo» (artboard `design/rediseno-muro/09-avisos.html`, P6 y la
 * columna derecha de D1 · T8b · S4, S7, S20, S21).
 *
 * Son **literales del artboard** y viven aquí, no repartidas por la pantalla, porque los tests y los
 * e2e las citan: «Avisos» (la vuelta), «Avisos por grupo», «Cada grupo se ajusta por separado y solo
 * cambia lo que te llega a ti.» y «Toca un grupo para elegir qué avisos te llegan y con cuánta
 * antelación.».
 *
 * Lo que **no** entra (S20/S21): el interruptor «Avisos en este móvil» de P6 y de D1. Este tramo no
 * tiene push, así que un permiso de dispositivo no se puede cumplir; la fila de cada grupo es lo
 * único que se ajusta aquí.
 *
 * Los estados no dibujados se reusan, no se inventan: el esqueleto es la pieza de T2a (y su anuncio
 * sigue el molde de T7f), el aviso de error es el de T7f con sus mismas palabras, y el vacío sin
 * grupos toma la frase que ya existe para «no estás en ningún grupo» (`components/GroupsTab.tsx`, la
 * columna «Tus grupos» de escritorio) más el pie de T6a sobre que sin grupos la app sigue
 * funcionando.
 */

/** La frase de «no estás en ningún grupo» que ya usa la columna «Tus grupos» (`GroupsTab`). */
export const NO_GROUPS_TITLE = 'Todavía no estás en ningún grupo.';

export const AVISOS_POR_GRUPO_COPY = {
    /** La vuelta (`.back` de P6): se llama como la pantalla a la que se vuelve. */
    back: 'Avisos',
    /** El título (`.av-title`). */
    title: 'Avisos por grupo',
    /** El subtítulo (`.av-sub`). */
    subtitle: 'Cada grupo se ajusta por separado y solo cambia lo que te llega a ti.',
    /** El pie de la lista (`.av-foot`). */
    footer: 'Toca un grupo para elegir qué avisos te llegan y con cuánta antelación.',
    /** El anuncio del esqueleto (patrón de T7f: un `role="status"` que no se ve). */
    loading: 'Cargando tus grupos',
    /** El vacío sin grupos: el título de `GroupsTab` y el pie de T6a. */
    emptyTitle: NO_GROUPS_TITLE,
    /** La única acción del vacío: a la pestaña de grupos, donde se crea o se une uno. */
    emptyAction: 'Ver tus grupos',
    /** La etiqueta accesible de una fila: el grupo y lo que te llega de él. */
    rowLabel: (groupName: string, summary: string) => `${groupName}, ${summary}`,
} as const;

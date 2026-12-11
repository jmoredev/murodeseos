/**
 * Las reglas y las palabras de la hoja «Opciones» de un grupo (artboard
 * `design/rediseno-muro/04-ficha-grupo.html`, pantalla 2) y de «Salir del grupo»
 * (artboard 12, pantalla 11), T7d · S4, S7, S18.
 *
 * Vive fuera de las hojas por la misma razón que el modelo de la ficha (T7a): lo que este tramo
 * promete es **qué filas hay, en qué orden y con qué palabras**, y eso se prueba sin render.
 *
 * Las tres reglas que hacen que la hoja de la ficha y la de la fila de la pestaña Grupos sean la
 * misma cosa (S18: «En la ficha y en la pestaña», «La misma hoja «Opciones»», L61):
 *
 * 1. **Quien administra ve cuatro filas, quien no, dos** (04 · P2, nota 2): avisos, cambiar el
 *    nombre, salir y —separada, en rojo— eliminar. Las de administrar no se deshabilitan ni se
 *    esconden a medias: las de quien no administra **no existen**.
 * 2. **El último administrador no puede salir y se explica** (S18: «No se deja salir y se
 *    explica»; L61: «Visible, explica al tocar»): la fila sigue ahí —no desaparece ni se
 *    deshabilita— con el subtítulo «Administras este grupo», y al tocarla se explica por qué. El
 *    motivo está en esta regla y no en cada pantalla: `canLeaveGroup` la decide una sola vez y la
 *    ficha (`lib/groups/group-page.ts`) la usa también.
 * 3. **«Salir del grupo» no es una acción destructiva** (L61: «manda el artboard, no
 *    `sistema-nuevo.md` §10.3»): la hoja 12 la pinta como botón **primario** con icono neutro y
 *    dice lo que no se pierde («Nada se borra: …»). Sólo eliminar el grupo es `danger`.
 *
 * Los nombres accesibles son los que usan los tests y los e2e: `groupOptionsLabel` para el ⋮ (el
 * mismo en la ficha y en la fila, que es lo que el propietario aprobó en L61).
 */

/** El papel de quien mira: lo único que decide qué filas ve y si puede salir. */
export interface GroupOptionsViewer {
    /** `group_members.role = 'admin'`: renombrar y eliminar son cosa de cualquier admin (S18). */
    isAdmin: boolean;
    /** Cuántas personas administran el grupo: con una sola, salir dejaría el grupo sin nadie. */
    adminCount: number;
}

/** Lo que identifica el grupo al que la hoja se refiere, con tu papel dentro de él. */
export interface GroupOptionsTarget extends GroupOptionsViewer {
    id: string;
    name: string;
    /** El código del grupo (es su id): la hoja de salir lo dice para poder volver a entrar. */
    code: string;
}

/** Los identificadores de fila de la hoja, en el orden del artboard. */
export type GroupOptionId = 'avisos' | 'rename' | 'leave' | 'delete';

/** Una fila de la hoja, ya dicha. */
export interface GroupOptionRow {
    id: GroupOptionId;
    title: string;
    subtitle: string;
    /** La fila de eliminar: separada del resto y en rojo (04 · P2). */
    danger?: boolean;
}

/** Las palabras de las hojas, literales del artboard. */
export const GROUP_OPTIONS_COPY = {
    /** El nombre accesible del ✕ de la hoja de opciones. */
    close: 'Cerrar',
    /** La fila de avisos lleva a la pantalla del grupo (04 · P3). */
    notificationsTitle: 'Avisos de este grupo',
    notificationsSubtitle: 'Elige qué te avisamos',
    renameTitle: 'Cambiar el nombre del grupo',
    renameSubtitle: 'Solo quien lo administra',
    leaveTitle: 'Salir del grupo',
    leaveSubtitle: 'Dejarás de ver sus listas',
    /** El subtítulo del último administrador (L61: «Visible, explica al tocar»). */
    lastAdminSubtitle: 'Administras este grupo',
    deleteTitle: 'Eliminar el grupo',
    deleteSubtitle: 'Se borra para todos. No se puede deshacer.',

    /** Cambiar el nombre: las palabras de siempre, ahora dentro de una hoja. */
    renameSheetTitle: 'Cambiar nombre del grupo',
    renamePlaceholder: 'Nuevo nombre',
    renameCancel: 'Cancelar',
    renameSubmit: 'Guardar',
    renameFailed: 'No se pudo renombrar el grupo',

    /** Eliminar: el texto que ya tenía la confirmación de la pestaña, en una sola frase. */
    deleteSheetTitle: '¿Eliminar grupo?',
    deleteCancel: 'Cancelar',
    deleteConfirm: 'Eliminar',
    deleteFailed: 'No se pudo eliminar el grupo',
    /** Renombrar o eliminar un grupo que la base ya no devuelve (S19, «Este grupo ya no existe»). */
    groupGone: 'Este grupo ya no existe',

    /** Salir (12): la nota de lo que **no** se pierde. */
    leaveNote: 'Nada se borra: tus deseos, tus reservas y el grupo siguen donde están.',
    leaveCancel: 'Cancelar',
    leaveConfirm: 'Salir del grupo',
    leaveFailed: 'No se ha podido salir del grupo. Inténtalo de nuevo.',

    /** La explicación del último administrador (L61, verbatim). */
    lastAdminBody: 'Eres quien administra este grupo. Si ya no lo necesitáis, puedes eliminarlo.',
    lastAdminOk: 'Entendido',
} as const;

/**
 * ¿Puede salir quien mira? (S18: «No se deja salir y se explica»).
 *
 * El único caso que no: ser administrador y el único que lo es. Con otro administrador dentro, el
 * grupo no se queda sin quien lo administre y salir es tan libre como para cualquier miembro.
 */
export function canLeaveGroup({ isAdmin, adminCount }: GroupOptionsViewer): boolean {
    return !(isAdmin && adminCount <= 1);
}

/** «Opciones del grupo Familia Martín»: el nombre accesible del ⋮ (ficha y fila, el mismo). */
export function groupOptionsLabel(groupName: string): string {
    return `Opciones del grupo ${groupName}`;
}

/** «Opciones de Familia Martín»: el título de la hoja (04 · P2). */
export function groupOptionsTitle(groupName: string): string {
    return `Opciones de ${groupName}`;
}

/** «¿Salir de «Familia Martín»?»: el título de la hoja 12. */
export function leaveSheetTitle(groupName: string): string {
    return `¿Salir de «${groupName}»?`;
}

/** «Dejarás de ver las listas de este grupo. Volverás a entrar con el código K7P2QX cuando quieras.» */
export function leaveSheetBody(code: string): string {
    return `Dejarás de ver las listas de este grupo. Volverás a entrar con el código ${code} cuando quieras.`;
}

/** «No puedes salir de «Familia Martín»»: la explicación del último administrador (L61). */
export function lastAdminTitle(groupName: string): string {
    return `No puedes salir de «${groupName}»`;
}

/** «Estás a punto de eliminar el grupo "X". Esta acción no se puede deshacer.»: una sola frase. */
export function deleteSheetBody(groupName: string): string {
    return `Estás a punto de eliminar el grupo "${groupName}". Esta acción no se puede deshacer.`;
}

/**
 * Las filas de la hoja según tu papel, en el orden del artboard.
 *
 * La de salir la ven los dos, pero no dice lo mismo: al último administrador le explica por qué no
 * puede (L61) en vez de prometerle que dejará de ver las listas.
 */
export function groupOptionRows(viewer: GroupOptionsViewer): GroupOptionRow[] {
    const rows: GroupOptionRow[] = [
        {
            id: 'avisos',
            title: GROUP_OPTIONS_COPY.notificationsTitle,
            subtitle: GROUP_OPTIONS_COPY.notificationsSubtitle,
        },
    ];

    if (viewer.isAdmin) {
        rows.push({
            id: 'rename',
            title: GROUP_OPTIONS_COPY.renameTitle,
            subtitle: GROUP_OPTIONS_COPY.renameSubtitle,
        });
    }

    rows.push({
        id: 'leave',
        title: GROUP_OPTIONS_COPY.leaveTitle,
        subtitle: canLeaveGroup(viewer)
            ? GROUP_OPTIONS_COPY.leaveSubtitle
            : GROUP_OPTIONS_COPY.lastAdminSubtitle,
    });

    if (viewer.isAdmin) {
        rows.push({
            id: 'delete',
            title: GROUP_OPTIONS_COPY.deleteTitle,
            subtitle: GROUP_OPTIONS_COPY.deleteSubtitle,
            danger: true,
        });
    }

    return rows;
}

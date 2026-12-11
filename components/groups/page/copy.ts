/**
 * Las palabras de la ficha de grupo (artboard `design/rediseno-muro/04-ficha-grupo.html`, T7b ·
 * S4, S7, S18).
 *
 * Viven aquí y no repartidas por la pantalla porque son **literales del artboard** y porque los
 * tests y los e2e las citan: «Personas» (la vuelta), «Invitar a alguien», «Opciones», «Próximas
 * celebraciones», «La próxima», «Participantes», «Cada tarjeta abre su lista», «Invita a alguien»,
 * «Comparte el enlace o el código. Quien no tenga cuenta entra igual.», «Copiar enlace», «Copiar
 * código».
 *
 * Y las de los estados, que el artboard no dibuja y que se reusan de T6a en vez de inventarse: el
 * esqueleto anuncia «Cargando el grupo», el fallo dice «No se ha podido cargar el grupo. Inténtalo
 * de nuevo.» con su «Reintentar», y el grupo que no existe explica la causa más frecuente —un
 * enlace mal copiado— y da una salida, como `app/+not-found.tsx`.
 */

export const GROUP_PAGE_COPY = {
    /** La vuelta: «‹ Personas» (04 · P1). */
    back: 'Personas',
    /** La acción primaria de la cabecera (04 · P1 y D). */
    invite: 'Invitar a alguien',
    /** La acción secundaria: abre la hoja «Opciones» del grupo (04 · P2, T7d). */
    options: 'Opciones',
    /** El título del bloque de fechas (04 · P1 y D). */
    celebrations: 'Próximas celebraciones',
    /** El título del bloque de personas (04 · P1 y D). */
    participants: 'Participantes',
    /** El subtítulo del bloque en escritorio (04 · D). */
    participantsDesktopNote: 'Cada tarjeta abre su lista',
    /**
     * El título de la invitación: el de la tarjeta de escritorio (04 · D) y el de la hoja común
     * (T7e), que es la misma invitación en la forma del móvil y de la pestaña (S18, R2-003): un solo
     * título, no dos constantes con el mismo literal que se puedan separar.
     */
    inviteCardTitle: 'Invita a alguien',
    inviteCardBody: 'Comparte el enlace o el código. Quien no tenga cuenta entra igual.',
    copyLink: 'Copiar enlace',
    copyCode: 'Copiar código',
    /**
     * El tercer botón de la hoja, sólo en el móvil y donde el dispositivo sabe compartir (L64,
     * verbatim «Compartir…»): abre el compartir del sistema con el mensaje de `shareGroup`.
     */
    share: 'Compartir…',
    /** Las confirmaciones de copiar (patrón de `GroupsTab`). */
    linkCopied: 'Enlace copiado al portapapeles',
    codeCopied: 'Código copiado al portapapeles',
    /** Lo que se dice cuando el navegador no deja copiar. */
    copyFailed: 'No se ha podido copiar. Copia el código a mano.',
    /**
     * Lo que se dice cuando el compartir del sistema falla de verdad. Cerrar la hoja del sistema
     * (AbortError) no dice nada: no es un error, es la persona decidiendo que no (L64).
     */
    shareFailed: 'No se ha podido compartir. Copia el enlace o el código.',
    /** La etiqueta de la cuenta ajena en el móvil: «4 deseos» la pone el modelo. */
    loading: 'Cargando el grupo',
    loadFailed: 'No se ha podido cargar el grupo. Inténtalo de nuevo.',
    retry: 'Reintentar',
    notFoundTitle: 'No hemos encontrado este grupo',
    notFoundBody: 'Puede que lo hayan eliminado o que el enlace esté mal copiado.',
    notFoundAction: 'Volver a Personas',
} as const;

/** «Código de «Familia Martín»»: la etiqueta del campo de la tarjeta (04 · D). */
export function inviteCodeLabel(groupName: string): string {
    return `Código de «${groupName}»`;
}

/**
 * El nombre accesible de una fila de participante.
 *
 * La de los demás dice qué abre —«Ver la lista de Javier»—, el mismo patrón que la fila de
 * «Personas» (07 · P1). Tu fila dice «Mi lista» en el móvil y «Ver mi lista» en escritorio, que es
 * lo que se lee en cada forma.
 */
export function participantLabel(row: { name: string; isYou: boolean }, isDesktop: boolean): string {
    if (!row.isYou) return `Ver la lista de ${row.name}`;

    return isDesktop ? 'Ver mi lista' : 'Mi lista';
}

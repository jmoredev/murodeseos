/**
 * La copy que comparten las dos pantallas de apartado (10 · P1/P2 y sus estados).
 *
 * Vive aquí y no duplicada en cada componente porque el artboard escribe **el mismo** texto en las
 * dos: «Se guarda solo este apartado.», «Cambios guardados», «La fila del índice ya lo dice.» y el
 * aviso de fallo. Dos copias separadas se separarían con el tiempo y las dos pantallas dejarían de
 * decir lo mismo. Las frases son literales del artboard; no se reformulan.
 */

export const SAVE_COPY = {
    /** Barra de guardado en reposo. */
    idle: 'Se guarda solo este apartado.',
    /** Barra de guardado después de guardar. */
    saved: 'La fila del índice ya lo dice.',
    /** Barra de guardado cuando el fallo es de red (S8: sin prometer datos guardados). */
    offline: 'Sin conexión. Puedes reintentarlo sin volver a escribirlo.',
    /** Botón cuando el fallo es de red. */
    retry: 'Reintentar',
    /** Botón de guardado. */
    save: 'Guardar cambios',
    /** Aviso rojo del fallo de guardado: lo escrito sigue donde estaba. */
    saveFailed: 'No se ha podido guardar. Lo que has escrito sigue aquí.',
    /** Aviso verde: sólo aparece cuando de verdad se ha guardado (nota 5). */
    savedBanner: 'Cambios guardados',
    /** Error en línea del nombre, junto al campo. */
    nameInvalid: 'Escribe al menos 3 letras: es el nombre que verán tus grupos.',
    /** Barra de guardado mientras el nombre no vale. */
    nameFix: 'Corrige tu nombre para poder guardar.',
    /** Error en línea del cumpleaños a medias. */
    birthIncomplete: 'Completa el día, el mes y el año, o déjalo vacío.',
    /** Error en línea del santo a medias (sólo día y mes, S10). */
    santoIncomplete: 'Completa el día y el mes, o déjalo vacío.',
    /** Barra de guardado mientras una fecha está a medias: una fecha parcial no se guarda. */
    dateFix: 'Completa la fecha para poder guardar.',
    /** Barra de guardado cuando la fila no se ha podido leer: sin ella no hay nada que comparar. */
    loadFix: 'Reintenta la carga para poder guardar.',
    /** Fallo al leer la fila; misma frase que el índice para no hablar de dos maneras. */
    loadFailed: 'No hemos podido cargar tu perfil. Inténtalo otra vez.',
    /** El dibujo se guarda al elegirlo; si no llega, el brindis lo dice sin dejarlo cambiado. */
    avatarFailed: 'No hemos podido guardar tu dibujo. Inténtalo otra vez.',
} as const;

/** El nombre vale cuando, sin espacios de sobra, tiene al menos 3 letras. */
export const MIN_NAME_LENGTH = 3;

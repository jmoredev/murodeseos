/**
 * El texto y las reglas de «Unirme con un código» (07 · P4–P6, T6b · S4, S17).
 *
 * Vive fuera de la hoja porque lo que el tramo promete es **texto y una decisión**: qué se escribe,
 * qué cuenta como código, con qué palabras se dice que no existe y con cuáles se recibe a quien ya
 * está dentro. Todo eso se lee aquí, en un solo sitio, y la hoja sólo lo pinta.
 *
 * Las palabras están copiadas del artboard `design/rediseno-muro/07-personas.html`:
 * P4 (código vacío, línea ~1148), P5 («Ese código no existe», ~1215) y P6 («Ya estás en «X»», ~1280).
 */

/** P4: el título, que también es el nombre accesible de la hoja y la etiqueta de la acción. */
export const JOIN_SHEET_TITLE = 'Unirme con un código';
export const JOIN_SHEET_SUBTITLE = 'Pídeselo a quien te invita y escríbelo aquí.';
export const JOIN_CODE_LABEL = 'Código del grupo';
export const JOIN_CODE_PLACEHOLDER = 'Ej.: K7P2QX';
export const JOIN_CODE_HINT = '6 letras y números. No importan las mayúsculas.';
export const JOIN_SUBMIT = 'Unirme al grupo';
export const JOIN_PASTE = 'Pegar el código';
export const JOIN_LINK_NOTE = 'Si te han pasado un enlace, ábrelo: entras al grupo sin escribir nada.';

/** P5: el error de un código que no existe, y la nota que lo explica. */
export const JOIN_ERROR_TITLE = 'Ese código no existe';
export const JOIN_ERROR_BODY =
    'Revisa que esté bien copiado: son 6 letras y números. Si sigue sin funcionar, pide el código otra vez.';
export const JOIN_CODES_NOTE = 'Los códigos no llevan las letras que se confunden: nunca hay O, I ni L.';

/** D1: el campo en línea de la tarjeta «Crear o unirme» y su pista. */
export const JOIN_DESKTOP_LABEL = '¿Tienes un código?';
export const JOIN_DESKTOP_SUBMIT = 'Unirme con el código';
export const JOIN_DESKTOP_HINT = '6 letras y números. El código te lo pasa quien te invita.';
/** Lo que dice la tarjeta si se pulsa su botón con el campo vacío: no se manda nada. */
export const JOIN_DESKTOP_EMPTY_NOTICE = 'Escribe el código de 6 caracteres que te han pasado.';

/**
 * La invitación antes del acceso (11 · P6 y 02 · nota 6, T10b2 · S26). La franja del acceso va
 * encima del formulario en móvil y en escritorio; la bienvenida es la de abrir el enlace sin sesión.
 * Cuando el RPC no conoce al invitador se dice «Te han invitado a «<grupo>»», sin nombre.
 */
export function inviteBannerTitle(groupName: string): string {
    return `Al entrar te unirás a «${groupName}»`;
}

export function inviteBannerBody(inviterName: string | null): string {
    return inviterName
        ? `${inviterName} te ha invitado. Después podrás ver los deseos del grupo y reservar sin que lo sepa.`
        : 'Te han invitado. Después podrás ver los deseos del grupo y reservar sin que lo sepa.';
}

export function inviteFormLabel(groupName: string): string {
    return `Iniciar sesión y unirse a ${groupName}`;
}

export const INVITE_LOGIN_SUBTITLE = 'Entra con tu cuenta y el grupo se añade solo.';
export const INVITE_LOGIN_SUBMIT = 'Iniciar sesión y unirme';
export const INVITE_SIGNUP_ACTION = 'Crear mi cuenta y unirme';

export function invitedWelcomeTitle(groupName: string, inviterName: string | null): string {
    return inviterName
        ? `${inviterName} te ha invitado a «${groupName}»`
        : `Te han invitado a «${groupName}»`;
}

export const INVITED_WELCOME_BODY =
    'Crea tu cuenta o inicia sesión y entrarás directamente al grupo.';
export const INVITED_LOGIN_ACTION = 'Ya tengo cuenta · Iniciar sesión';

/**
 * T10b3 (S26): confirmar la cuenta antes de unir cuando ya había sesión al abrir el enlace.
 * «Vas a unirte a «<grupo>» como <nombre>», con «Unirme» y «No soy yo · Cerrar sesión».
 */
export const CONFIRM_JOIN_ACTION = 'Unirme';
export const CONFIRM_JOIN_SIGNOUT_ACTION = 'No soy yo · Cerrar sesión';
/** R3-002: si `signOut` falla en la confirmación, se dice y la cuenta sigue sin unirse. */
export const CONFIRM_JOIN_SIGNOUT_ERROR = 'No se pudo cerrar la sesión. Inténtalo de nuevo.';

export function confirmJoinTitle(
    groupName: string | null | undefined,
    userName: string,
): string {
    const group = groupName?.trim();

    return group
        ? `Vas a unirte a «${group}» como ${userName}`
        : `Vas a unirte a este grupo como ${userName}`;
}

export function confirmJoinUserName(
    displayName: string | null | undefined,
    email: string | null | undefined,
): string {
    const name = displayName?.trim();
    if (name) return name;

    const mail = email?.trim();
    if (mail) return mail;

    return 'tu cuenta';
}

export const INVITE_RETRY_ACTION = 'Volver a intentarlo';
export const INVITE_HOME_ACTION = 'Ir a Inicio';
export const INVITE_PREVIEW_ERROR = 'No se ha podido cargar la invitación. Inténtalo de nuevo.';

/** Lo que dura un código de grupo: 6 caracteres, los que dice la pista del artboard. */
export const JOIN_CODE_LENGTH = 6;

/**
 * Lo más largo que puede ser un código de verdad. `generateUniqueGroupCode` empieza en 6 y sube a 7
 * y 8 si el azar choca diez veces seguidas, así que un grupo antiguo puede tener 7 u 8: el campo los
 * admite (como el de `/groups/join`, con `maxLength={8}`) y el botón se enciende a partir de 6. Un
 * tope de 6 dejaría fuera, sin poder escribirla, una invitación perfectamente válida.
 */
export const MAX_CODE_LENGTH = 8;

/** El portapapeles no siempre se deja leer; las dos formas de decirlo sin romper nada. */
export const CLIPBOARD_UNAVAILABLE = 'Este navegador no deja leer el portapapeles. Escribe el código a mano.';
export const CLIPBOARD_WITHOUT_CODE =
    `El portapapeles no trae un código de ${JOIN_CODE_LENGTH} caracteres. Escribe el código a mano.`;

/**
 * Los caracteres que un código puede llevar. Es el alfabeto con el que se generan
 * (`lib/group-utils.ts`: sin O/0, I/1 ni l) y por eso es lo que se busca al pegar algo: la nota de P5
 * («nunca hay O, I ni L») deja de ser un adorno y pasa a decidir si lo pegado puede ser un código.
 */
const CODE_CHARS = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]+$/;

/**
 * Deja el código como lo espera el servidor (`joinGroup` hace `trim().toUpperCase()`): en mayúsculas,
 * sin espacios y sin pasar de 6. Así lo escrito y lo enviado son lo mismo, y lo que se lee en el
 * campo es lo que se va a buscar.
 */
export function normalizeGroupCode(raw: string): string {
    return sinEspaciosEnMayusculas(raw).slice(0, MAX_CODE_LENGTH);
}

/** Lo mismo sin el recorte: para lo pegado, donde un texto largo no es un código más corto. */
function sinEspaciosEnMayusculas(raw: string): string {
    return raw.replace(/\s+/g, '').toUpperCase();
}

/**
 * ¿Se puede mandar? De 6 a 8 caracteres alfanuméricos: el campo vacío o corto no manda nada, y un
 * código largo de los antiguos tampoco se queda sin poder enviarse.
 */
export function isJoinableCode(code: string): boolean {
    return new RegExp(`^[0-9A-Z]{${JOIN_CODE_LENGTH},${MAX_CODE_LENGTH}}$`).test(code);
}

/**
 * El código que hay dentro de lo pegado, o `null` si no hay ninguno.
 *
 * Se entienden las dos cosas que la gente copia: un enlace de invitación
 * (`…/groups/join?code=K7P2QX`) y el código a secas. Un texto cualquiera del portapapeles no se
 * escribe en el campo: se avisa y se deja el campo como estaba, en vez de mandar basura al servidor.
 */
export function extractCodeFromText(text: string): string | null {
    const enlace = /[?&]code=([^&\s]+)/i.exec(text);
    if (enlace) {
        let decodificado: string;

        try {
            decodificado = decodeURIComponent(enlace[1]);
        } catch {
            // Un `%` mal formado: no hay código que leer, y el pegado lo dice en vez de romperse.
            return null;
        }

        const delEnlace = sinEspaciosEnMayusculas(decodificado);

        return delEnlace.length <= MAX_CODE_LENGTH && CODE_CHARS.test(delEnlace) ? delEnlace : null;
    }

    const palabras = text.split(/[^A-Za-z0-9]+/).filter(Boolean);

    for (const palabra of palabras) {
        // Sin recortar: un token de 9 o más no se convierte en un código de 8 que nadie copió.
        const candidato = sinEspaciosEnMayusculas(palabra);

        if (
            candidato.length >= JOIN_CODE_LENGTH &&
            candidato.length <= MAX_CODE_LENGTH &&
            CODE_CHARS.test(candidato)
        ) {
            return candidato;
        }
    }

    return null;
}

/** El mensaje que `joinGroup` lanza cuando el grupo no existe (`lib/group-utils.ts`). */
export const UNKNOWN_GROUP_CODE_MESSAGE = 'Código incorrecto o grupo no encontrado';

/**
 * ¿El fallo es «ese código no existe» o cualquier otra cosa? Sólo el primero se cuenta con las
 * palabras de P5: disfrazar de «código no existe» un fallo de red mandaría a revisar un código que
 * estaba bien.
 */
export function isUnknownGroupCodeError(error: unknown): boolean {
    const mensaje = error instanceof Error ? error.message : String(error ?? '');

    return mensaje === UNKNOWN_GROUP_CODE_MESSAGE;
}

/** El texto del fallo tal y como se pinta: el del servidor, que es el que dice qué pasó. */
export function joinFailureMessage(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;

    return 'No se pudo unir al grupo. Por favor, intenta de nuevo.';
}

const COUNT_WORDS = [
    'Nadie',
    'Una persona',
    'Dos personas',
    'Tres personas',
    'Cuatro personas',
    'Cinco personas',
    'Seis personas',
    'Siete personas',
    'Ocho personas',
    'Nueve personas',
    'Diez personas',
] as const;

/** «Cuatro personas»: la cuenta del subtítulo de P6, en palabras como el artboard. */
export function peopleCountWords(count: number): string {
    if (count >= 0 && count < COUNT_WORDS.length) return COUNT_WORDS[count];

    return `${count} personas`;
}

/** «Cuatro personas, contigo dentro. Ya ves lo que quieren y nadie repetirá regalo.» (07 · P6). */
export function alreadyMemberLine(memberCount: number): string {
    return `${peopleCountWords(memberCount)}, contigo dentro. Ya ves lo que quieren y nadie repetirá regalo.`;
}

/** «Ya estás en «Pádel del martes»» (07 · P6). */
export function alreadyMemberTitle(groupName: string): string {
    return `Ya estás en «${groupName}»`;
}

/** «Quiénes están en Pádel del martes»: el nombre accesible de la lista de personas de P6. */
export function membersListLabel(groupName: string): string {
    return `Quiénes están en ${groupName}`;
}

/** «2 deseos» / «1 deseo» / «Sin deseos todavía»: los que puedes ver, como en la lista. */
export function wishesWords(count: number): string {
    if (count === 0) return 'Sin deseos todavía';

    return count === 1 ? '1 deseo' : `${count} deseos`;
}

/**
 * La fecha de una persona en la línea de P6, con las palabras del artboard: «cumpleaños el 21 de
 * mayo» y «su santo el 12 de febrero» (así, con el «su» delante del santo y sin él delante del
 * cumpleaños), o «sin fechas todavía».
 */
export function memberDateLine(celebration: { label: string } | null): string {
    if (!celebration) return 'sin fechas todavía';

    const partes = /^Su (cumpleaños|santo), el (.+)$/.exec(celebration.label);
    if (!partes) return celebration.label;

    const nombre = partes[1] === 'santo' ? 'su santo' : 'cumpleaños';

    return `${nombre} el ${partes[2]}`;
}

/** «2 deseos · cumpleaños el 21 de mayo»: la línea de cada persona en P6. */
export function memberLine(wishes: number, celebration: { label: string } | null): string {
    return `${wishesWords(wishes)} · ${memberDateLine(celebration)}`;
}

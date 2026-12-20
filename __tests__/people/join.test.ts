import { describe, expect, it } from 'vitest';
import {
    alreadyMemberLine,
    alreadyMemberTitle,
    extractCodeFromText,
    isJoinableCode,
    isUnknownGroupCodeError,
    joinFailureMessage,
    memberDateLine,
    memberLine,
    membersListLabel,
    normalizeGroupCode,
    peopleCountWords,
    wishesWords,
    CLIPBOARD_UNAVAILABLE,
    CLIPBOARD_WITHOUT_CODE,
    JOIN_CODE_HINT,
    JOIN_CODE_LENGTH,
    JOIN_CODE_PLACEHOLDER,
    JOIN_CODES_NOTE,
    JOIN_DESKTOP_EMPTY_NOTICE,
    JOIN_DESKTOP_HINT,
    JOIN_DESKTOP_LABEL,
    JOIN_DESKTOP_SUBMIT,
    JOIN_ERROR_BODY,
    JOIN_ERROR_TITLE,
    JOIN_LINK_NOTE,
    JOIN_PASTE,
    JOIN_SHEET_SUBTITLE,
    JOIN_SHEET_TITLE,
    JOIN_SUBMIT,
    MAX_CODE_LENGTH,
    INVITE_LOGIN_SUBTITLE,
    INVITE_LOGIN_SUBMIT,
    INVITE_SIGNUP_ACTION,
    INVITED_LOGIN_ACTION,
    INVITED_WELCOME_BODY,
    CONFIRM_JOIN_ACTION,
    CONFIRM_JOIN_SIGNOUT_ACTION,
    CONFIRM_JOIN_SIGNOUT_ERROR,
    confirmJoinTitle,
    confirmJoinUserName,
    inviteBannerBody,
    inviteBannerTitle,
    inviteFormLabel,
    invitedWelcomeTitle,
} from '@/lib/people/join';

/**
 * El texto y las reglas de «Unirme con un código» (07 · P4–P6, T6b · S4, S17).
 *
 * Las palabras se fijan aquí tal y como están en el artboard `design/rediseno-muro/07-personas.html`
 * (P4 ~:1148, P5 ~:1215, P6 ~:1280): si alguien las cambia, este fichero dice cuáles eran.
 */

describe('las palabras del artboard', () => {
    it('P4: el formulario vacío', () => {
        expect(JOIN_SHEET_TITLE).toBe('Unirme con un código');
        expect(JOIN_SHEET_SUBTITLE).toBe('Pídeselo a quien te invita y escríbelo aquí.');
        expect(JOIN_CODE_PLACEHOLDER).toBe('Ej.: K7P2QX');
        expect(JOIN_CODE_HINT).toBe('6 letras y números. No importan las mayúsculas.');
        expect(JOIN_SUBMIT).toBe('Unirme al grupo');
        expect(JOIN_PASTE).toBe('Pegar el código');
        expect(JOIN_LINK_NOTE).toBe('Si te han pasado un enlace, ábrelo: entras al grupo sin escribir nada.');
    });

    it('P5: el código que no existe', () => {
        expect(JOIN_ERROR_TITLE).toBe('Ese código no existe');
        expect(JOIN_ERROR_BODY).toBe(
            'Revisa que esté bien copiado: son 6 letras y números. Si sigue sin funcionar, pide el código otra vez.',
        );
        expect(JOIN_CODES_NOTE).toBe('Los códigos no llevan las letras que se confunden: nunca hay O, I ni L.');
    });

    it('D1: el campo en línea de la tarjeta «Crear o unirme»', () => {
        expect(JOIN_DESKTOP_LABEL).toBe('¿Tienes un código?');
        expect(JOIN_DESKTOP_SUBMIT).toBe('Unirme con el código');
        expect(JOIN_DESKTOP_HINT).toBe('6 letras y números. El código te lo pasa quien te invita.');
        expect(JOIN_DESKTOP_EMPTY_NOTICE).toBe('Escribe el código de 6 caracteres que te han pasado.');
    });

    it('el portapapeles que no se deja leer lo dice, en vez de callarse', () => {
        expect(CLIPBOARD_UNAVAILABLE).toBe('Este navegador no deja leer el portapapeles. Escribe el código a mano.');
        expect(CLIPBOARD_WITHOUT_CODE).toBe(
            'El portapapeles no trae un código de 6 caracteres. Escribe el código a mano.',
        );
    });
});

describe('T10b3: confirmar la cuenta antes de unir', () => {
    it('dice el grupo y el nombre de la cuenta con las palabras exactas de la tarea', () => {
        expect(confirmJoinTitle('Familia Martín', 'Lucía')).toBe(
            'Vas a unirte a «Familia Martín» como Lucía',
        );
        expect(CONFIRM_JOIN_ACTION).toBe('Unirme');
        expect(CONFIRM_JOIN_SIGNOUT_ACTION).toBe('No soy yo · Cerrar sesión');
    });

    it('sin nombre de grupo usa un texto genérico', () => {
        expect(confirmJoinTitle(null, 'Lucía')).toBe('Vas a unirte a este grupo como Lucía');
        expect(confirmJoinTitle('   ', 'Lucía')).toBe('Vas a unirte a este grupo como Lucía');
    });

    it('nombra la cuenta con su nombre y, si falta, con su correo', () => {
        expect(confirmJoinUserName('Lucía', 'lucia@example.com')).toBe('Lucía');
        expect(confirmJoinUserName('  ', 'lucia@example.com')).toBe('lucia@example.com');
        expect(confirmJoinUserName(null, ' lucia@example.com ')).toBe('lucia@example.com');
        expect(confirmJoinUserName(null, null)).toBe('tu cuenta');
    });

    it('si no se puede cerrar la sesión lo dice con las palabras exactas (R3-002)', () => {
        expect(CONFIRM_JOIN_SIGNOUT_ERROR).toBe('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    });
});

describe('normalizeGroupCode: lo escrito se manda como lo espera el servidor', () => {
    it('pasa a mayúsculas y quita los espacios', () => {
        // `joinGroup` hace `trim().toUpperCase()`; el campo hace lo mismo para que lo que se lee sea
        // lo que se busca («No importan las mayúsculas», 07 · P4).
        expect(normalizeGroupCode(' k7p2 qx ')).toBe('K7P2QX');
        expect(normalizeGroupCode('k7p2qx')).toBe('K7P2QX');
    });

    it('admite los códigos largos de los grupos antiguos (7 y 8)', () => {
        // `generateUniqueGroupCode` sube a 7 y 8 si el azar choca; un tope de 6 los dejaría fuera.
        expect(MAX_CODE_LENGTH).toBe(8);
        expect(normalizeGroupCode('k7p2qxy')).toBe('K7P2QXY');
    });
});

describe('isJoinableCode: el campo vacío no se manda', () => {
    it('pide al menos seis caracteres', () => {
        expect(JOIN_CODE_LENGTH).toBe(6);
        expect(isJoinableCode('')).toBe(false);
        expect(isJoinableCode('K7P2Q')).toBe(false);
        expect(isJoinableCode('K7P2QX')).toBe(true);
        expect(isJoinableCode('K7P2QXY')).toBe(true);
    });

    it('no deja pasar lo que no es alfanumérico', () => {
        expect(isJoinableCode('K7P2Q!')).toBe(false);
        expect(isJoinableCode('K7P2Q ')).toBe(false);
    });
});

describe('extractCodeFromText: lo que la gente copia', () => {
    it('entiende el código a secas, con espacios o en minúsculas', () => {
        expect(extractCodeFromText('K7P2QX')).toBe('K7P2QX');
        expect(extractCodeFromText(' k7p2qx ')).toBe('K7P2QX');
        expect(extractCodeFromText('Usa el código: K7P2QX')).toBe('K7P2QX');
    });

    it('entiende el enlace de invitación', () => {
        expect(extractCodeFromText('https://murodeseos.app/groups/join?code=K7P2QX')).toBe('K7P2QX');
        expect(extractCodeFromText('http://localhost:8081/groups/join?code=k7p2qx&otra=1')).toBe('K7P2QX');
    });

    it('no inventa un código donde no lo hay', () => {
        expect(extractCodeFromText('la lista de la compra')).toBeNull();
        expect(extractCodeFromText('')).toBeNull();
        // Las letras que la app nunca usa (O, I, L) no pueden formar un código: lo dice la nota de P5.
        expect(extractCodeFromText('PIL0OL')).toBeNull();
    });

    it('un enlace con el código mal codificado no rompe el pegado: no hay código', () => {
        expect(() => extractCodeFromText('https://murodeseos.app/groups/join?code=%')).not.toThrow();
        expect(extractCodeFromText('https://murodeseos.app/groups/join?code=%')).toBeNull();
        expect(extractCodeFromText('https://murodeseos.app/groups/join?code=K7%E0%A4%A')).toBeNull();
    });

    it('un token de 9 o más caracteres no se recorta a 8: no es un código', () => {
        expect(extractCodeFromText('K7P2QXABC')).toBeNull();
        expect(extractCodeFromText('https://murodeseos.app/groups/join?code=K7P2QXABC')).toBeNull();
        // Lo de antes sigue igual: de 6 a 8 caracteres, a secas o en el enlace, se entiende.
        expect(extractCodeFromText('K7P2QXAB')).toBe('K7P2QXAB');
        expect(extractCodeFromText('https://murodeseos.app/groups/join?code=k7p2qxab')).toBe('K7P2QXAB');
    });
});

describe('isUnknownGroupCodeError: sólo «ese código no existe» se cuenta con P5', () => {
    it('reconoce el mensaje de joinGroup', () => {
        expect(isUnknownGroupCodeError(new Error('Código incorrecto o grupo no encontrado'))).toBe(true);
    });

    it('un fallo de red no se disfraza de código inexistente', () => {
        // Mandar a revisar un código que estaba bien es peor que decir la verdad.
        expect(isUnknownGroupCodeError(new Error('No se pudo unir al grupo. Por favor, intenta de nuevo.'))).toBe(false);
        expect(isUnknownGroupCodeError(new Error('Failed to fetch'))).toBe(false);
        expect(isUnknownGroupCodeError(null)).toBe(false);
    });

    it('dice lo que pasó con el mensaje del servidor', () => {
        expect(joinFailureMessage(new Error('Failed to fetch'))).toBe('Failed to fetch');
        expect(joinFailureMessage(null)).toBe('No se pudo unir al grupo. Por favor, intenta de nuevo.');
    });
});

describe('P6: ya estás dentro', () => {
    it('dice el nombre del grupo y la cuenta en palabras', () => {
        expect(alreadyMemberTitle('Pádel del martes')).toBe('Ya estás en «Pádel del martes»');
        expect(membersListLabel('Pádel del martes')).toBe('Quiénes están en Pádel del martes');
        expect(peopleCountWords(4)).toBe('Cuatro personas');
        expect(peopleCountWords(1)).toBe('Una persona');
        expect(peopleCountWords(0)).toBe('Nadie');
        expect(peopleCountWords(12)).toBe('12 personas');
        expect(alreadyMemberLine(4)).toBe(
            'Cuatro personas, contigo dentro. Ya ves lo que quieren y nadie repetirá regalo.',
        );
    });

    it('cuenta los deseos con las mismas palabras que la lista', () => {
        expect(wishesWords(0)).toBe('Sin deseos todavía');
        expect(wishesWords(1)).toBe('1 deseo');
        expect(wishesWords(3)).toBe('3 deseos');
    });

    it('dice la fecha de cada persona como el artboard', () => {
        // P6: «cumpleaños el 21 de mayo», «su santo el 12 de febrero», «sin fechas todavía».
        expect(memberDateLine({ label: 'Su cumpleaños, el 21 de mayo' })).toBe('cumpleaños el 21 de mayo');
        expect(memberDateLine({ label: 'Su santo, el 12 de febrero' })).toBe('su santo el 12 de febrero');
        expect(memberDateLine(null)).toBe('sin fechas todavía');

        expect(memberLine(2, { label: 'Su cumpleaños, el 21 de mayo' })).toBe(
            '2 deseos · cumpleaños el 21 de mayo',
        );
        expect(memberLine(3, { label: 'Su santo, el 12 de febrero' })).toBe('3 deseos · su santo el 12 de febrero');
        expect(memberLine(1, null)).toBe('1 deseo · sin fechas todavía');
    });
});


describe('las palabras de la invitación antes del acceso (11 · P6 y 02, T10b2)', () => {
    it('P6: la franja del acceso', () => {
        expect(inviteBannerTitle('Familia Martín')).toBe('Al entrar te unirás a «Familia Martín»');
        expect(inviteBannerBody('Lucía')).toBe(
            'Lucía te ha invitado. Después podrás ver los deseos del grupo y reservar sin que lo sepa.',
        );
        expect(inviteBannerBody(null)).toBe(
            'Te han invitado. Después podrás ver los deseos del grupo y reservar sin que lo sepa.',
        );
        expect(inviteFormLabel('Familia Martín')).toBe('Iniciar sesión y unirse a Familia Martín');
        expect(INVITE_LOGIN_SUBTITLE).toBe('Entra con tu cuenta y el grupo se añade solo.');
        expect(INVITE_LOGIN_SUBMIT).toBe('Iniciar sesión y unirme');
        expect(INVITE_SIGNUP_ACTION).toBe('Crear mi cuenta y unirme');
    });

    it('02: la bienvenida sin sesión, con y sin nombre de quien invita', () => {
        expect(invitedWelcomeTitle('Familia Martín', 'Lucía')).toBe(
            'Lucía te ha invitado a «Familia Martín»',
        );
        expect(invitedWelcomeTitle('Familia Martín', null)).toBe(
            'Te han invitado a «Familia Martín»',
        );
        expect(INVITED_WELCOME_BODY).toBe(
            'Crea tu cuenta o inicia sesión y entrarás directamente al grupo.',
        );
        expect(INVITED_LOGIN_ACTION).toBe('Ya tengo cuenta · Iniciar sesión');
    });
});

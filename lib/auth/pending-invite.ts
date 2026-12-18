/**
 * La marca de «llego al acceso o al alta desde esta invitación» (T10b3 · S26).
 *
 * Vive en `sessionStorage` y no en la URL a propósito: un enlace no puede saltarse la pregunta
 * de «Vas a unirte a «<grupo>» como <nombre>» por llevar un parámetro. La escribe la ruta de
 * invitación justo antes de mandar a un invitado al acceso o al alta, y la consume una sola vez
 * la ruta de invitación al montar con sesión.
 *
 * Todo está protegido: si el almacenamiento no existe o lanza al leer (iframe de terceros,
 * cookies bloqueadas), no hay marca y la ruta pregunta antes de unir (fail closed).
 */

/** Clave del marcador pendiente de invitación. */
export const PENDING_INVITE_JOIN_KEY = 'murodeseos:pendingInviteJoin';

function normalizeCode(code: string): string {
    return code.replace(/\s+/g, '').toUpperCase();
}

/** Guarda la marca para la invitación que abre el acceso o el alta. */
export function markPendingInviteJoin(code: string): void {
    const value = normalizeCode(code);
    if (!value) return;

    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return;
        sessionStorage.setItem(PENDING_INVITE_JOIN_KEY, value);
    } catch {
        // Sin almacenamiento la marca se pierde y al volver se preguntará: nunca se une a ciegas.
    }
}

/** Lee la marca sin consumirla; `null` si no hay o si el almacenamiento no se deja leer. */
export function readPendingInviteJoin(): string | null {
    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return null;
        return sessionStorage.getItem(PENDING_INVITE_JOIN_KEY);
    } catch {
        return null;
    }
}

/**
 * Consume la marca sólo si es de este código. Devuelve `true` cuando coincide y la borra;
 * si es de otro código la deja intacta, y si no se puede leer devuelve `false`.
 */
export function consumePendingInviteJoin(code: string): boolean {
    const expected = normalizeCode(code);
    if (!expected) return false;

    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return false;
        const stored = sessionStorage.getItem(PENDING_INVITE_JOIN_KEY);
        if (stored === null || normalizeCode(stored) !== expected) return false;
        sessionStorage.removeItem(PENDING_INVITE_JOIN_KEY);
        return true;
    } catch {
        return false;
    }
}

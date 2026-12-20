/**
 * La marca de «llego al acceso o al alta desde esta invitación» (T10b3 · S26): vive en
 * `sessionStorage` y no en la URL para que un enlace no pueda saltarse la pregunta por llevar un
 * parámetro. La escribe la ruta de invitación antes de mandar al invitado al acceso o al alta y la
 * consume una sola vez, ya con sesión.
 *
 * Se guarda con su hora (`{ code, at }`) y sólo vale diez minutos (R1): lo caducado, lo roto y el
 * formato viejo (texto plano) cuentan como ausente y se borran; la bienvenida de invitado también la
 * borra al pintarse. Si el almacenamiento no existe o lanza, no hay marca y se pregunta (fail closed).
 */

/** Clave del marcador pendiente de invitación. */
export const PENDING_INVITE_JOIN_KEY = 'murodeseos:pendingInviteJoin';

/** Cuánto vale la marca desde que se escribe: diez minutos (R1). */
export const PENDING_INVITE_JOIN_TTL_MS = 10 * 60 * 1000;

function normalizeCode(code: string): string {
    return code.replace(/\s+/g, '').toUpperCase();
}

/** El valor guardado, o `null` si no es JSON válido, no tiene este formato o ya caducó. */
function parseMark(raw: string): { code: string; at: number } | null {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const { code, at } = parsed as { code?: unknown; at?: unknown };
    if (typeof code !== 'string' || typeof at !== 'number' || !Number.isFinite(at)) return null;
    const value = normalizeCode(code);
    const age = Date.now() - at;
    if (!value || age < 0 || age > PENDING_INVITE_JOIN_TTL_MS) return null;
    return { code: value, at };
}

/**
 * Lee la marca y descarta lo que no vale: caducada, rota o del formato viejo (texto plano).
 */
function readValidMark(): string | null {
    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return null;
        const raw = sessionStorage.getItem(PENDING_INVITE_JOIN_KEY);
        if (raw === null) return null;
        const mark = parseMark(raw);
        if (!mark) {
            sessionStorage.removeItem(PENDING_INVITE_JOIN_KEY);
            return null;
        }
        return mark.code;
    } catch {
        return null;
    }
}

/** Guarda la marca de esta invitación, con su hora, para el acceso o el alta. */
export function markPendingInviteJoin(code: string): void {
    const value = normalizeCode(code);
    if (!value) return;

    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return;
        sessionStorage.setItem(PENDING_INVITE_JOIN_KEY, JSON.stringify({ code: value, at: Date.now() }));
    } catch {
        // Sin almacenamiento la marca se pierde y al volver se preguntará: nunca se une a ciegas.
    }
}

/** Lee la marca sin consumirla; `null` si no hay, si caducó o si el almacenamiento no se deja leer. */
export function readPendingInviteJoin(): string | null {
    return readValidMark();
}

/**
 * Consume la marca sólo si es de este código y sigue valiendo. Devuelve `true` cuando coincide y
 * la borra; si es de otro código la deja intacta, y si no se puede leer devuelve `false`.
 */
export function consumePendingInviteJoin(code: string): boolean {
    const expected = normalizeCode(code);
    if (!expected) return false;
    if (readValidMark() !== expected) return false;
    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return false;
        sessionStorage.removeItem(PENDING_INVITE_JOIN_KEY);
        return true;
    } catch {
        return false;
    }
}

/**
 * Borra la marca sin consumirla: la bienvenida de invitado la descarta al pintarse porque volver
 * allí es señal de que el acceso o el alta se abandonaron (R1).
 */
export function clearPendingInviteJoin(): void {
    try {
        if (typeof sessionStorage === 'undefined' || !sessionStorage) return;
        sessionStorage.removeItem(PENDING_INVITE_JOIN_KEY);
    } catch {
        // Si no se puede borrar, caducará sola y la ruta preguntará (fail closed).
    }
}

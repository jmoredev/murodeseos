import { supabase } from '@/lib/supabase';

export class WishReservationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'WishReservationError';
    }
}

export type ReservationState = 'available' | 'reserved_by_me' | 'reserved_by_other' | 'unknown';

/**
 * Otra persona llegó antes: la clave primaria de `wishlist_reservations.item_id` rechazó la
 * inserción con `23505`.
 *
 * Es un caso **esperado**, no un fallo de la app, y la pantalla tiene que poder distinguirlo para
 * contar la verdad: el deseo pasa a «ya lo regala otra persona» en vez de quedarse como libre. Sin
 * este tipo, el `catch` sólo veía «ya no está disponible» y no podía afirmar nada del estado.
 */
export class WishAlreadyReservedError extends WishReservationError {
    constructor(message = 'Ese regalo ya lo regala otra persona.') {
        super(message);
        this.name = 'WishAlreadyReservedError';
    }
}

/**
 * La frase exacta que levanta el disparador `tr_lock_wish_received` cuando el deseo que se intenta
 * reservar ya lo tiene su dueño (T9a1,
 * `supabase/migrations/20261214130000_wish_received_reserve_lock.sql:22`).
 *
 * Es literal a propósito: `P0001` es el código **genérico** de `raise` en PL/pgSQL, así que
 * cualquier otro disparador lo usa para decir otra cosa (T9a3 · R1-P0001-GENERIC).
 */
const WISH_RECEIVED_TRIGGER_MESSAGE = 'Este deseo ya no está disponible.';

/**
 * El deseo dejó de estar disponible mientras lo reservabas: su dueño lo marcó **recibido** (T9a1),
 * así que el disparador `tr_lock_wish_received` rechaza la inserción con `P0001` y la frase «Este
 * deseo ya no está disponible.».
 *
 * Es un caso distinto de `WishAlreadyReservedError` (`23505`, la carrera de dos reservas) y de
 * `42501` (RLS: el deseo no es visible, o es tuyo): el deseo **ya no se puede regalar** y no tiene
 * sentido decirle a nadie que «ya lo regala otra persona».
 */
export class WishNotAvailableError extends WishReservationError {
    constructor(message = WISH_RECEIVED_TRIGGER_MESSAGE) {
        super(message);
        this.name = 'WishNotAvailableError';
    }
}

/**
 * Error de cliente desactualizado: el código servido ya no coincide con el
 * esquema (migación unidireccional de reservas). Conserva el error original en
 * `cause` para los logs y muestra un mensaje accionable al usuario.
 */
export class WishSchemaMismatchError extends Error {
    constructor(message: string, cause: unknown) {
        super(message, { cause });
        this.name = 'WishSchemaMismatchError';
    }
}

// 42703: columna inexistente; 42P01: tabla inexistente; 42883: función
// inexistente. PGRST202/PGRST204: sus equivalentes en PostgREST.
const SCHEMA_MISMATCH_CODES = new Set(['42703', '42P01', '42883', 'PGRST202', 'PGRST204']);

const SCHEMA_MISMATCH_MESSAGE = 'La aplicación no está actualizada. Recarga la página para continuar.';

/** Clasificador de errores "el cliente es más antiguo que el esquema". */
export function isWishSchemaMismatchError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const { code, message } = error as { code?: unknown; message?: unknown };
    if (typeof code === 'string' && SCHEMA_MISMATCH_CODES.has(code)) return true;
    // Solo si la forma no trae `code`: el código explícito dentro del mensaje.
    return (
        typeof message === 'string' &&
        Array.from(SCHEMA_MISMATCH_CODES).some((c) => message.includes(c))
    );
}

function throwIfSchemaMismatch(error: unknown): void {
    if (isWishSchemaMismatchError(error)) {
        throw new WishSchemaMismatchError(SCHEMA_MISMATCH_MESSAGE, error);
    }
}

/**
 * Reserva un deseo en la tabla dedicada. `item_id` es clave primaria, así que la
 * unicidad la garantiza la base: gana la primera reserva y la segunda falla.
 */
export async function reserveWishlistItem(itemId: string, userId: string): Promise<string> {
    const { error } = await supabase
        .from('wishlist_reservations')
        .insert({
            item_id: itemId,
            reserver_id: userId,
        });

    if (error) {
        throwIfSchemaMismatch(error);
        // 23505: ya existe una reserva para ese deseo (la clave primaria es `item_id`, así que la
        // unicidad la garantiza la base). 42501: RLS, el deseo no es visible para el viewer o es su
        // propio deseo — ahí no se puede afirmar que lo tenga otra persona.
        if (error.code === '23505') {
            throw new WishAlreadyReservedError();
        }
        // P0001: el disparador del deseo recibido (T9a1, R3-001). `P0001` es el código genérico de
        // `raise`, así que sólo es este caso con **su** frase (T9a3 · R1-P0001-GENERIC); cualquier
        // otro `P0001` sigue el camino de siempre y se relanza tal cual.
        if (error.code === 'P0001' && error.message === WISH_RECEIVED_TRIGGER_MESSAGE) {
            throw new WishNotAvailableError();
        }
        if (error.code === '42501') {
            throw new WishReservationError('Este regalo ya no está disponible.');
        }
        throw error;
    }

    return userId;
}

/**
 * Cancela la reserva propia de un deseo. `.maybeSingle()` sobre `item_id` hace
 * detectable un delete rechazado: sin fila devuelta no se puede afirmar que se
 * canceló.
 */
export async function cancelWishlistReservation(itemId: string, userId: string): Promise<void> {
    const { data, error } = await supabase
        .from('wishlist_reservations')
        .delete()
        .eq('item_id', itemId)
        .eq('reserver_id', userId)
        .select('item_id')
        .maybeSingle();

    if (error) {
        throwIfSchemaMismatch(error);
        throw error;
    }
    if (!data) {
        throw new WishReservationError('No se pudo cancelar la reserva.');
    }
}

/**
 * Estado de reserva visible para el viewer sobre los deseos del dueño indicado.
 * La función de la base solo devuelve `item_id` y si la reserva es mía, nunca la
 * autoría, y no devuelve nada de los deseos del propio dueño. El error se
 * propaga: un mapa vacío pintaría todos los deseos como disponibles.
 */
export async function getWishlistReservationStates(ownerUserId: string): Promise<Map<string, boolean>> {
    const { data, error } = await supabase.rpc('get_wishlist_reservation_states', {
        owner_uuid: ownerUserId,
    });

    if (error) throw error;

    const states = new Map<string, boolean>();
    for (const row of data ?? []) {
        states.set(row.item_id, row.reserved_by_me);
    }
    return states;
}

/**
 * Variante sin excepciones de `getWishlistReservationStates`: si la lectura
 * falla (RPC ausente, timeout, caída puntual), devuelve `degraded: true` con
 * un mapa vacío en lugar de abortar la pantalla completa. Un estado ausente
 * con `degraded` debe tratarse como desconocido, nunca como disponible.
 */
export async function getWishlistReservationStatesSafe(
    ownerUserId: string
): Promise<{ states: Map<string, boolean>; degraded: boolean }> {
    try {
        return { states: await getWishlistReservationStates(ownerUserId), degraded: false };
    } catch (err) {
        console.error('No se pudo leer el estado de reservas; se muestran como desconocidas:', err);
        return { states: new Map(), degraded: true };
    }
}

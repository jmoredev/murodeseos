/**
 * Lo que reparte la ficha de grupo (T7b · S18): el enlace de invitación y el código.
 *
 * Es a propósito **muy poco**: la hoja «Invita a alguien» común con la pestaña es T7e y aquí sólo
 * se reusan las dos piezas que ya existen en la app —el enlace de `/groups/join?code=…` que
 * construye `generateShareMessage`/`shareGroup` y la copia con `navigator.clipboard` que ya usan
 * «Grupos» y la hoja de unirse—, para que la tarjeta de escritorio del artboard no invente un
 * tercer camino de invitación.
 */

import { getSiteBaseUrl } from '@/lib/site-url';

/** El enlace que entra al grupo: el mismo que reparte `shareGroup` (04 · nota 4). */
export function inviteLink(code: string): string {
    return `${getSiteBaseUrl()}/groups/join?code=${code}`;
}

/**
 * Copia un texto al portapapeles. Devuelve si se pudo, sin lanzar: quien copia está en un botón y
 * un navegador sin permisos (o sin `clipboard`) no puede tumbar la ficha.
 */
export async function copyText(text: string): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return false;

    try {
        await navigator.clipboard.writeText(text);

        return true;
    } catch (err) {
        console.error('No se pudo copiar la invitación del grupo:', err);

        return false;
    }
}

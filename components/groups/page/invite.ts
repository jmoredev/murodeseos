/**
 * Lo que reparte una invitación de grupo (T7b · S18): el enlace y el código.
 *
 * Es a propósito **muy poco**: la tarjeta de escritorio (`InviteCard`) y la hoja común con la
 * pestaña (`components/groups/invite/`, T7e) dicen y copian **lo mismo** desde aquí —el enlace de
 * `/groups/join?code=…` que construye `generateShareMessage`/`shareGroup` y la copia con
 * `navigator.clipboard` que ya usaba «Grupos»—, para que la app no tenga un tercer camino de
 * invitación que se separe con el tiempo.
 */

import { buildInviteLink } from '@/lib/groups/invite-link';
import { shareGroup } from '@/lib/group-utils';
import { GROUP_PAGE_COPY } from './copy';

/**
 * El enlace que entra al grupo: el mismo que reparte `shareGroup` (04 · nota 4), con
 * `de=<invite_tag>` de quien comparte cuando se conoce (T10b2 · S26, L117).
 */
export function inviteLink(code: string, tag?: string | null): string {
    return buildInviteLink(code, tag);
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

/**
 * Un copiado de la invitación: el texto que deja en el portapapeles y lo que se dice al
 * conseguirlo.
 */
export interface InviteCopy {
    text: string;
    done: string;
}

/**
 * Los dos copiados de una invitación, con sus palabras: el enlace que entra al grupo y el código
 * que se escribe en «Personas › Unirme con un código» (04 · D, 02 · nota 5).
 *
 * Vive aquí y no en cada pieza porque la tarjeta de escritorio y la hoja común son la misma
 * invitación en dos formas (S18): lo que se copia y lo que se dice no puede separarse.
 */
export function inviteCopies(code: string, tag?: string | null): { link: InviteCopy; code: InviteCopy } {
    return {
        link: { text: inviteLink(code, tag), done: GROUP_PAGE_COPY.linkCopied },
        code: { text: code, done: GROUP_PAGE_COPY.codeCopied },
    };
}

/**
 * Copia y devuelve la confirmación que hay que dar: la del botón, o el aviso del fallo. Un botón
 * que copia no puede tumbar la pantalla, así que un navegador sin permisos se cuenta con palabras.
 */
export async function copyInvite({ text, done }: InviteCopy): Promise<string> {
    return (await copyText(text)) ? done : GROUP_PAGE_COPY.copyFailed;
}

/**
 * Lo que hay que decir tras «Compartir…» y de qué clase es (R2-001): la confirmación de una copia
 * (el portapapeles hizo el trabajo, porque el dispositivo no sabía compartir) o el fallo de verdad.
 *
 * La clase importa: son dos brindis distintos y no se pueden confundir. Un fallo al compartir no
 * es una copia, y una copia no es un fallo.
 */
export interface ShareInviteNotice {
    kind: 'copied' | 'failed';
    message: string;
}

/**
 * Comparte la invitación con el sistema (`shareGroup`, `lib/group-utils.ts`) y devuelve lo que hay
 * que decir, o `null` si no hay nada que decir (T7e · L64, R2-002).
 *
 * Cuatro salidas, y sólo dos hablan:
 *
 * - **Se compartió** (`shared`): la hoja del sistema ya lo confirma; un brindis encima sobra.
 * - **La persona cerró la hoja del sistema** (`cancelled`): no es un error y no se dice nada.
 * - **Cayó al portapapeles** (`copied`): no hubo compartir, así que se confirma la copia con las
 *   mismas palabras del botón «Copiar enlace» (`copied`, R2-002).
 * - **Falló de verdad** (`failed`, sin Web Share API y el portapapeles tampoco deja): se cuenta
 *   con las palabras de T6a y se ofrecen las dos copias que sí están en la hoja.
 */
export async function shareInvite(target: { name: string; code: string }): Promise<ShareInviteNotice | null> {
    const salida = await shareGroup(target.name, target.code);

    if (salida === 'copied') return { kind: 'copied', message: GROUP_PAGE_COPY.linkCopied };
    if (salida === 'failed') return { kind: 'failed', message: GROUP_PAGE_COPY.shareFailed };

    return null;
}

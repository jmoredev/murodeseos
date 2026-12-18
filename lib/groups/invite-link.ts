import { getSiteBaseUrl } from '@/lib/site-url';

/**
 * El enlace de invitación de un grupo (T7e, T10b2 · S26, L117).
 *
 * Conserva la ruta base del sitio (`getSiteBaseUrl`, para GitHub Pages) y suma `de=<invite_tag>`
 * cuando se conoce la etiqueta aleatoria de quien comparte. Sin etiqueta —porque no se pudo leer—
 * devuelve el enlace de siempre, sin bloquear nada.
 */
export function buildInviteLink(code: string, tag?: string | null): string {
    const cleanTag = tag?.trim();

    return `${getSiteBaseUrl()}/groups/join?code=${code}${cleanTag ? `&de=${encodeURIComponent(cleanTag)}` : ''}`;
}

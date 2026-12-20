/**
 * El destino interno tras el acceso (`next`, S26, T10b2).
 *
 * Vive en un solo sitio porque lo usan todas las puertas del flujo —`/groups/join`, acceso,
 * alta y alta de perfil— y todas tienen que aceptar exactamente lo mismo: una ruta interna de la
 * lista blanca. Se rechaza todo lo que pueda sacar de la app (`//evil`, `/\evil`, esquemas como
 * `https:` o `javascript:`) y cualquier ruta que no sea `/groups/join` (con sus parámetros) o `/`.
 */

const ALLOWED_PATHS = new Set(['/groups/join', '/']);

/** Un parámetro de `useLocalSearchParams`, que puede venir repetido, como valor único o `null`. */
export function firstParam(value: string | string[] | undefined | null): string | null {
    if (Array.isArray(value)) return value[0] ?? null;
    return typeof value === 'string' ? value : null;
}

/**
 * Devuelve la ruta interna sólo si es segura y está en la lista blanca; si no, `null`.
 *
 * No se construye una URL con ella: se comprueba a mano para no depender del parser del navegador
 * (`new URL` normalizaría `/\evil` a `//evil`, justo lo que hay que rechazar).
 */
export function sanitizeNext(raw: unknown): string | null {
    const value = Array.isArray(raw) ? raw[0] : raw;

    if (typeof value !== 'string' || value.length === 0) return null;
    if (value[0] !== '/') return null;
    if (value.startsWith('//') || value.startsWith('/\\')) return null;
    // Espacios, controles, barra invertida o dos puntos (esquema) no tienen sitio en una ruta
    // interna de esta lista blanca.
    if (value.includes('\\') || value.includes(':')) return null;
    if (/[\s\u0000-\u001f\u007f]/.test(value)) return null;

    const path = value.split('#')[0].split('?')[0];

    return ALLOWED_PATHS.has(path) ? value : null;
}

/** El `next` que devuelve a la invitación: `/groups/join?code=…&de=…` (con `de` sólo si lo hay). */
export function joinNextPath(code: string, tag?: string | null): string {
    const codePart = encodeURIComponent(code.trim());
    const tagPart = tag?.trim();

    return `/groups/join?code=${codePart}${tagPart ? `&de=${encodeURIComponent(tagPart)}` : ''}`;
}

/** Lee el código y la etiqueta de un `next` de invitación ya validado. */
export function joinTargetFromNext(next: string | null): { code: string; tag: string | null } | null {
    const safe = sanitizeNext(next);
    if (!safe) return null;

    const [path, query = ''] = safe.split('#')[0].split('?');
    if (path !== '/groups/join') return null;

    const params = new URLSearchParams(query);
    const code = params.get('code')?.trim() ?? '';
    if (!code) return null;

    const tag = params.get('de')?.trim() || null;

    return { code, tag };
}

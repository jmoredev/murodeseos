/**
 * Las pestañas de la pantalla principal y el parámetro de la URL que puede pedir una.
 *
 * El tipo se deriva de la lista para que no haya dos declaraciones que se separen: añadir
 * una pestaña aquí es añadirla en todas partes.
 *
 * T10a (S26): `inicio` es la pestaña por defecto; Perfil deja de ser pestaña y se abre desde el
 * saludo de Inicio o el chip de cuenta del escritorio, pero `profile` sigue en la lista porque
 * `?tab=profile` tiene que seguir funcionando (S7).
 */
export const TABS = ['inicio', 'wishlist', 'groups', 'avisos', 'profile'] as const;

export type Tab = (typeof TABS)[number];

/** La pestaña con la que se aterriza al entrar (S26). */
export const DEFAULT_TAB: Tab = 'inicio';

/**
 * La pestaña que pide la URL, o `null` si no es una de las reales. Un `?tab=` vacío, un
 * valor desconocido o un parámetro repetido no pueden dejar la pantalla sin pestaña activa.
 */
export function parseTabParam(value: string | string[] | undefined): Tab | null {
    const candidate = typeof value === 'string' ? value : '';

    return (TABS as readonly string[]).includes(candidate) ? (candidate as Tab) : null;
}

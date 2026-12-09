/**
 * El texto y las reglas del alias de persona (07 · P7, T6c · S4, S7, S17).
 *
 * Vive fuera de la hoja porque lo que el tramo promete es **texto y una decisión**: qué se escribe,
 * qué se guarda, qué se dice cuando falla y con qué palabras se avisa de que el alias es tuyo y de
 * que los grupos no tienen. Todo eso se lee aquí, en un solo sitio, y la hoja sólo lo pinta.
 *
 * Las palabras están copiadas del artboard `design/rediseno-muro/07-personas.html`, pantalla 7
 * («Alias de persona · «Abuela Carmen»», ~línea 1360):
 *
 * - Título «Alias de Carmen», subtítulo «Se abre desde su ficha, con «Editar alias». Así la llamas
 *   tú.», bloque de quién es («En Familia Martín · su santo, el 16 de julio»).
 * - «¿Cómo la llamas tú?», la pista «Solo lo ves tú: los demás siguen viendo «Carmen».» y la nota
 *   «Los grupos no tienen alias: «Familia Martín» se llama igual para todos.».
 * - «Guardar el alias» y «Quitar el alias».
 *
 * Lo que el artboard no dibuja lo decide el agente (el propietario puede cambiarlo):
 *
 * - **Sin grupos en común**, la nota no inventa un nombre de grupo: «Los grupos no tienen alias: se
 *   llaman igual para todos.».
 * - **Un alias vacío no se guarda**: para dejarlo sin alias está «Quitar el alias», que llama a
 *   `setUserAlias(targetUserId, '')` —el camino que ya usa `lib/aliases.ts` para borrar la fila—.
 * - **El fallo se cuenta con sus palabras**: el mensaje del error si lo trae y, si no, el de siempre.
 */

import type { PersonCelebration } from './personas';

/** Lo que dice el botón de la ficha: es lo que el subtítulo de la hoja nombra. */
export const ALIAS_EDIT_ACTION = 'Editar alias';

/** P7: el subtítulo de la hoja. */
export const ALIAS_SHEET_SUBTITLE = 'Se abre desde su ficha, con «Editar alias». Así la llamas tú.';

/** P7: la etiqueta del campo y sus dos botones. */
export const ALIAS_LABEL = '¿Cómo la llamas tú?';
export const ALIAS_SAVE = 'Guardar el alias';
export const ALIAS_REMOVE = 'Quitar el alias';

/** Lo que se dice cuando la escritura no se pudo hacer. */
export const ALIAS_SAVE_ERROR = 'No se pudo guardar el alias. Inténtalo otra vez.';
export const ALIAS_REMOVE_ERROR = 'No se pudo quitar el alias. Inténtalo otra vez.';

/** «Alias de Carmen»: el título de P7 y el nombre accesible de la hoja. */
export function aliasSheetTitle(publicName: string): string {
    return `Alias de ${publicName}`;
}

/** «Solo lo ves tú: los demás siguen viendo «Carmen».» (07 · P7). */
export function aliasHint(publicName: string): string {
    return `Solo lo ves tú: los demás siguen viendo «${publicName}».`;
}

/**
 * «Los grupos no tienen alias: «Familia Martín» se llama igual para todos.» (07 · P7, S17: el alias
 * de grupo desaparece). Sin grupos en común no hay nombre que poner, y la frase sigue siendo cierta.
 */
export function aliasGroupsNote(groupName?: string | null): string {
    const nombre = typeof groupName === 'string' ? groupName.trim() : '';

    return nombre
        ? `Los grupos no tienen alias: «${nombre}» se llama igual para todos.`
        : 'Los grupos no tienen alias: se llaman igual para todos.';
}

/** La primera letra en minúscula: «Su santo, el 16 de julio» detrás de un «·». */
function enMinuscula(texto: string): string {
    return `${texto.charAt(0).toLowerCase()}${texto.slice(1)}`;
}

/**
 * La línea de quién es de P7: «En Familia Martín · su santo, el 16 de julio». Con varios grupos los
 * nombra todos, y sin grupos la fecha empieza la frase. Sin grupos ni fecha devuelve `null`: lo que
 * no existe no deja un hueco.
 */
export function aliasWhoMetaLine(
    groups: readonly { name: string }[] | null | undefined,
    celebration: PersonCelebration | null,
): string | null {
    const nombres = (groups ?? [])
        .map((grupo) => (typeof grupo?.name === 'string' ? grupo.name.trim() : ''))
        .filter((nombre) => nombre !== '');

    const piezas: string[] = [];
    if (nombres.length > 0) piezas.push(`En ${nombres.join(', ')}`);

    if (celebration) {
        const fecha = enMinuscula(celebration.label);
        // Detrás de los grupos la fecha va en minúscula (como en el artboard); si abre la frase, en
        // mayúscula, que es como se escribe una línea.
        piezas.push(piezas.length > 0 ? fecha : `${fecha.charAt(0).toUpperCase()}${fecha.slice(1)}`);
    }

    return piezas.length > 0 ? piezas.join(' · ') : null;
}

/** El alias que se guarda: sin los espacios de los extremos (`setUserAlias` ya recorta también). */
export function normalizarAlias(raw: string): string {
    return (raw ?? '').trim();
}

/** ¿Hay algo que guardar? El vacío y los espacios no son un alias. */
export function puedeGuardarAlias(raw: string): boolean {
    return normalizarAlias(raw) !== '';
}

/** El fallo tal y como se pinta: el del error si lo trae, el de siempre si no. */
export function aliasFailureMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message) return error.message;

    return fallback;
}

/**
 * ¿El avatar guardado es una **foto**? Es la misma regla con la que «Personas» pinta a cada persona
 * (`components/people/PersonRow.tsx`): un `http(s)://` es una imagen y lo demás es el glifo que se
 * guardó (los emoji de toda la vida). Sin esto la dirección de la foto se pintaba como si fuera el
 * dibujo (R2-001).
 */
export function esFotoDeAvatar(avatar: string | null | undefined): boolean {
    return /^https?:\/\//.test((avatar ?? '').trim());
}

/**
 * Lo que va escrito en el círculo cuando no hay foto: el glifo guardado o, si el perfil no tiene
 * ninguno, su inicial. Es el respaldo de siempre, no un avatar inventado.
 */
export function avatarTextual(avatar: string | null | undefined, publicName: string): string {
    const glifo = (avatar ?? '').trim();

    return glifo || publicName.trim().charAt(0).toUpperCase();
}

/**
 * Lo que un dispositivo puede hacer con una invitación (T7e · L64).
 *
 * Vive en `lib/` y no en la hoja por una razón de contrato: hay **dos** sitios que necesitan la
 * misma respuesta —el botón «Compartir…» de la hoja (`components/groups/invite/InviteSheet.tsx`)
 * y el fallback de `shareGroup` (`lib/group-utils.ts`)— y la respuesta tiene que ser la misma en la
 * ficha y en la pestaña, que es lo que el propietario aprobó en L64: el botón aparece en el móvil y
 * «donde el dispositivo lo permita».
 */

/**
 * ¿Este navegador puede abrir el compartir del sistema?
 *
 * Web Share API: `true` en los navegadores móviles (Safari iOS, Chrome Android) y en algunos de
 * escritorio; `false` en el resto, donde la hoja sólo ofrece las dos copias. Se comprueba que sea
 * una **función** y no sólo que exista: un `navigator.share` que no se puede llamar rompería el
 * botón en vez de esconderlo.
 */
export function canShareNatively(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/**
 * Los resúmenes de las dos filas del índice del perfil (10 · P3, nota 3 del artboard):
 *
 * - «Lucía · 14 de marzo · santo 13 dic»
 * - «Camiseta L · Pantalón 42 · Calzado 39»
 *
 * La regla es la de la ficha: **la fila dice lo que hay**. Si no hay fecha o talla se dice
 * («Sin fechas», «Sin tallas») en vez de dejar la línea vacía, y la fila sigue llevando a su
 * pantalla. Se omiten las piezas vacías sin dejar separadores sueltos.
 *
 * Vive fuera de la pantalla porque el contrato es el texto, y así se prueba sin render.
 */

import { formatDayMonth, formatDayMonthShort } from './dates';

/** Lo que la fila necesita del perfil: nada más, para que valga también con la fila a medias. */
export interface ProfileSummarySource {
    display_name?: string | null;
    birth_date?: string | null;
    name_day?: string | null;
    shirt_size?: string | null;
    pants_size?: string | null;
    shoe_size?: string | null;
}

function limpio(value: string | null | undefined): string {
    return typeof value === 'string' ? value.trim() : '';
}

/** «Lucía · 14 de marzo · santo 13 dic» o «Sin fechas». */
export function formatDatesSummary(profile: ProfileSummarySource): string {
    const cumple = formatDayMonth(profile.birth_date);

    if (!cumple && !formatDayMonthShort(profile.name_day)) return 'Sin fechas';

    const santo = formatDayMonthShort(profile.name_day);

    return [limpio(profile.display_name), cumple, santo ? `santo ${santo}` : '']
        .filter(Boolean)
        .join(' · ');
}

/** «Camiseta L · Pantalón 42 · Calzado 39» o «Sin tallas». */
export function formatSizesSummary(profile: ProfileSummarySource): string {
    const tallas = [
        ['Camiseta', limpio(profile.shirt_size)],
        ['Pantalón', limpio(profile.pants_size)],
        ['Calzado', limpio(profile.shoe_size)],
    ];

    const piezas = tallas.filter(([, valor]) => valor).map(([etiqueta, valor]) => `${etiqueta} ${valor}`);

    return piezas.length > 0 ? piezas.join(' · ') : 'Sin tallas';
}

import { avisosCountLabel } from './copy';
import { daysBetween, parseAvisoDate } from './time';

/**
 * Los días del hilo de avisos (09 · P1/P2 · T8a · S4).
 *
 * El artboard agrupa por el **día del calendario**, no por «hace cuánto»: «Hoy», «Ayer» y «Esta
 * semana». Los bordes son los que un aviso cruza solo mientras nadie toca nada:
 *
 * 1. **La medianoche.** A las 00:05, un aviso de las 23:59 ya es «Ayer»: la sección manda sobre la
 *    resta de horas, y por eso la hora de la fila se calcula con la misma regla (`./time`).
 * 2. **«Esta semana» son siete días contando hoy**, que es la ventana que usa el resto de la app
 *    para «lo que se acerca»: seis días atrás sigue dentro y siete ya no.
 * 3. **El cajón de lo más viejo** no lo dibuja el artboard. Se dice «Hace más de una semana»: es
 *    cierto, es lo que el lector necesita saber y no se inventa un día concreto.
 *
 * Lo que no se puede leer como fecha cae en ese último cajón en vez de romper la lista: un aviso
 * con la fecha corrupta sigue contando y sigue leyéndose.
 */

export type DaySectionKey = 'today' | 'yesterday' | 'week' | 'older';

/** Las palabras de cada tramo, en el orden en el que se pintan. */
export const DAY_SECTION_LABELS: Record<DaySectionKey, string> = {
    today: 'Hoy',
    yesterday: 'Ayer',
    week: 'Esta semana',
    older: 'Hace más de una semana',
};

/** El orden del hilo: de lo más reciente a lo más viejo. */
export const DAY_SECTION_ORDER: readonly DaySectionKey[] = ['today', 'yesterday', 'week', 'older'];

/** ¿En qué tramo cae este aviso, mirando el calendario local de `now`? */
export function daySectionFor(createdAt: string | Date | null | undefined, now: Date): DaySectionKey {
    const date = parseAvisoDate(createdAt);
    if (!date) return 'older';

    const dias = daysBetween(date, now);

    if (dias <= 0) return 'today'; // Incluye un desfase de reloj: lo de hoy no es «del futuro».
    if (dias === 1) return 'yesterday';
    if (dias <= 6) return 'week';
    return 'older';
}

export interface AvisoDaySection<T> {
    key: DaySectionKey;
    label: string;
    /** Cuántos avisos hay en el tramo. */
    count: number;
    /** «3 avisos» / «1 aviso» (09 · `.av-day-n`). */
    countLabel: string;
    items: T[];
}

/**
 * Agrupa los avisos en las secciones del artboard, en su orden y sin secciones vacías.
 *
 * Respeta el orden en el que llegan las filas dentro de cada tramo: la consulta ya las pide de la
 * más nueva a la más vieja, y volver a ordenarlas aquí sólo podría contradecirla.
 */
export function groupAvisosByDay<T extends { created_at: string }>(
    items: readonly T[],
    now: Date,
): AvisoDaySection<T>[] {
    const porTramo = new Map<DaySectionKey, T[]>();

    for (const item of items) {
        const key = daySectionFor(item.created_at, now);
        const tramo = porTramo.get(key);
        if (tramo) tramo.push(item);
        else porTramo.set(key, [item]);
    }

    return DAY_SECTION_ORDER.filter((key) => porTramo.has(key)).map((key) => {
        const tramo = porTramo.get(key) as T[];

        return {
            key,
            label: DAY_SECTION_LABELS[key],
            count: tramo.length,
            countLabel: avisosCountLabel(tramo.length),
            items: tramo,
        };
    });
}

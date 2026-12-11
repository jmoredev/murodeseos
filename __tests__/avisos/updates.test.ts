import { describe, expect, it } from 'vitest';
import {
    HEADLINE_MAX,
    UPDATES_COPY,
    buildNovedadesRow,
    novedadesRowLabel,
    releaseDate,
    updateHeadline,
} from '@/lib/avisos/updates';
import type { AppUpdate } from '@/lib/updates';

/**
 * La fila sintética de Novedades (09 · P2 · T8e · S9, S20, S21).
 *
 * El artboard la dibuja así: «**Novedades de la app**: ya eliges qué avisos te llegan de cada
 * grupo.» con la meta «Nuevo» · «Versión 2026.11.26» · «el lunes». Lo que se fija aquí es lo que
 * el modelo decide sin render:
 *
 * - la frase sale de la **primera línea** de la última entrada de `lib/updates.ts`, recortada a su
 *   primera cláusula y sin el emoji delante;
 * - «Nuevo» existe **sólo mientras el dispositivo no vio esa entrada** (misma regla que el modal:
 *   `shouldAnnounceUpdate`), nunca como decoración;
 * - la versión es la `release` de la entrada y la hora son las palabras de `lib/avisos/time.ts`
 *   sobre la **fecha de la entrada** (que sí existe: `AppUpdate.date`, ISO);
 * - sin entrada no hay fila (`null`), para que la pantalla no invente una novedad.
 */

const ENTRADA: AppUpdate = {
    id: '2026-10-26-tour-completo',
    release: '2026.10.26',
    date: '2026-10-26',
    changes: [
        '🧭 El tour de bienvenida se lee de un vistazo: oscurece el resto de la pantalla y ninguna página obliga a desplazar el texto',
        '👥 Y entra de verdad en el grupo de bienvenida',
    ],
};

/** Miércoles 28 de octubre de 2026: la entrada es del lunes 26. */
const AHORA = new Date(2026, 9, 28, 12, 0);

describe('buildNovedadesRow', () => {
    it('compone la frase del artboard con la primera línea de la última entrada', () => {
        const row = buildNovedadesRow({ update: ENTRADA, now: AHORA, lastSeenId: null });

        expect(row).not.toBeNull();
        expect(row?.id).toBe(ENTRADA.id);
        expect(row?.title).toBe('Novedades de la app');
        expect(row?.rest).toBe(': el tour de bienvenida se lee de un vistazo.');
        expect(row?.sentence).toBe('Novedades de la app: el tour de bienvenida se lee de un vistazo.');
    });

    it('escribe la frase del artboard tal cual cuando la entrada la trae así', () => {
        const row = buildNovedadesRow({
            update: { ...ENTRADA, changes: ['🔔 Ya eliges qué avisos te llegan de cada grupo'] },
            now: AHORA,
            lastSeenId: null,
        });

        expect(row?.sentence).toBe(
            'Novedades de la app: ya eliges qué avisos te llegan de cada grupo.',
        );
    });

    it('sólo dice «Nuevo» mientras el dispositivo no haya visto esta entrada', () => {
        const sinVer = buildNovedadesRow({ update: ENTRADA, now: AHORA, lastSeenId: null });
        const otraVista = buildNovedadesRow({
            update: ENTRADA,
            now: AHORA,
            lastSeenId: '2025-12-11-lanzamiento',
        });
        const vista = buildNovedadesRow({
            update: ENTRADA,
            now: AHORA,
            lastSeenId: ENTRADA.id,
        });

        expect(sinVer?.isNew).toBe(true);
        expect(otraVista?.isNew).toBe(true);
        expect(vista?.isNew).toBe(false);
        // Lo demás no cambia al marcarse vista: la fila sigue contando la misma novedad.
        expect(vista?.sentence).toBe(sinVer?.sentence);
        expect(vista?.versionLabel).toBe(sinVer?.versionLabel);
        expect(vista?.timeLabel).toBe(sinVer?.timeLabel);
    });

    it('lleva la versión de la entrada y la hora relativa de su fecha', () => {
        const row = buildNovedadesRow({ update: ENTRADA, now: AHORA, lastSeenId: null });

        expect(row?.versionLabel).toBe('Versión 2026.10.26');
        expect(row?.timeLabel).toBe('el lunes');
        // La fecha que coloca la fila en el hilo es la de la entrada, sin inventar horas.
        expect(row?.createdAt).toBe('2026-10-26');
    });

    it('no hay fila cuando no hay ninguna entrada que anunciar', () => {
        expect(
            buildNovedadesRow({ update: null, now: AHORA, lastSeenId: null }),
        ).toBeNull();
    });

    it('sin `update`, toma la última entrada de `lib/updates.ts`', () => {
        const row = buildNovedadesRow({ now: AHORA, lastSeenId: null });

        expect(row).not.toBeNull();
        expect(row?.sentence.startsWith(`${UPDATES_COPY.title}: `)).toBe(true);
        expect(row?.versionLabel.startsWith(`${UPDATES_COPY.versionPrefix} `)).toBe(true);
    });
});

describe('updateHeadline', () => {
    it('quita el emoji del principio y se queda con la primera cláusula', () => {
        expect(updateHeadline(ENTRADA)).toBe('el tour de bienvenida se lee de un vistazo');
    });

    it('recorta por palabra y avisa con puntos suspensivos, sin espacios sueltos', () => {
        const largo = 'Una novedad que se explica con muchísimas palabras y ninguna pausa hasta el final de la frase entera y completa';

        const headline = updateHeadline({ ...ENTRADA, changes: [largo] });

        expect(headline.length).toBeLessThanOrEqual(HEADLINE_MAX + 1);
        expect(headline.endsWith('…')).toBe(true);
        expect(headline).not.toMatch(/\s…$/);
        expect(headline.startsWith('una novedad')).toBe(true);
    });

    it('no rompe una sigla al pasar la primera letra a minúscula', () => {
        expect(updateHeadline({ ...ENTRADA, changes: ['EUR entra en la app'] })).toBe(
            'EUR entra en la app',
        );
    });

    it('sin cambios legibles devuelve cadena vacía y la fila sigue teniendo frase', () => {
        const vacia: AppUpdate = { ...ENTRADA, changes: [] };
        const row = buildNovedadesRow({ update: vacia, now: AHORA, lastSeenId: null });

        expect(updateHeadline(vacia)).toBe('');
        expect(row?.sentence).toBe('Novedades de la app.');
        expect(row?.isNew).toBe(true);
    });
});

describe('releaseDate', () => {
    it('lee la fecha de la entrada como el día del calendario local, no como UTC', () => {
        const date = releaseDate('2026-10-26');

        expect(date).not.toBeNull();
        expect(date?.getFullYear()).toBe(2026);
        expect(date?.getMonth()).toBe(9);
        expect(date?.getDate()).toBe(26);
        // Mediodía local: en cualquier huso cae dentro del mismo día del calendario.
        expect(date?.getHours()).toBe(12);
    });

    it('devuelve null cuando no hay fecha legible', () => {
        expect(releaseDate('')).toBeNull();
        expect(releaseDate(null)).toBeNull();
        expect(releaseDate('sin fecha')).toBeNull();
    });

    it('una entrada sin fecha legible se queda sin hora en vez de decir una falsa', () => {
        const row = buildNovedadesRow({
            update: { ...ENTRADA, date: 'sin fecha' },
            now: AHORA,
            lastSeenId: null,
        });

        expect(row?.timeLabel).toBe('');
    });
});

describe('novedadesRowLabel', () => {
    it('es la etiqueta que dibuja el artboard: estado, frase, versión y día', () => {
        const row = buildNovedadesRow({ update: ENTRADA, now: AHORA, lastSeenId: null });

        expect(row && novedadesRowLabel(row)).toBe(
            'Nuevo. Novedades de la app: el tour de bienvenida se lee de un vistazo, versión 2026.10.26, el lunes.',
        );
    });

    it('no dice «Nuevo» cuando la entrada ya se vio', () => {
        const row = buildNovedadesRow({
            update: ENTRADA,
            now: AHORA,
            lastSeenId: ENTRADA.id,
        });

        expect(row && novedadesRowLabel(row)).toBe(
            'Novedades de la app: el tour de bienvenida se lee de un vistazo, versión 2026.10.26, el lunes.',
        );
    });
});

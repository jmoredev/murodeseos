import { describe, expect, it } from 'vitest';
import {
    ASK_AGAIN_LABEL,
    RECEIVED_COPY,
    alreadyHaveLabel,
    backToPendingToast,
    deleteForeverLabel,
    receivedDateLine,
    receivedSegmentLabel,
    receivedToast,
    sortReceivedWishes,
    type ReceivedWish,
} from '@/lib/wishlist/received';

/**
 * Recibidos (T9a2 · artboard 05 · S23, S24).
 *
 * Las palabras son **literales de S24** y no se reformulan: el segmentado, el aviso con «Deshacer»,
 * la intro, el vacío, la fecha de la fila y los nombres accesibles de sus dos acciones. Viven en
 * `lib/wishlist/received.ts` para que la pantalla y sus pruebas citen lo mismo.
 */

const NOVIEMBRE_2026 = new Date(2026, 10, 26, 9, 41);
const dias = (iso: string) => new Date(iso).toISOString();

describe('el segmentado de Mi lista (S24)', () => {
    it('dice la cuenta en cada lado y su nombre accesible', () => {
        expect(RECEIVED_COPY.tablistLabel).toBe('Deseos pendientes o recibidos');
        expect(receivedSegmentLabel('pendientes', 5)).toBe('Pendientes · 5');
        expect(receivedSegmentLabel('recibidos', 2)).toBe('Recibidos · 2');
        // Cero también se dice: el segmentado nunca esconde el lado vacío.
        expect(receivedSegmentLabel('pendientes', 0)).toBe('Pendientes · 0');
        expect(receivedSegmentLabel('recibidos', 0)).toBe('Recibidos · 0');
        expect(receivedSegmentLabel('pendientes', 1)).toBe('Pendientes · 1');
    });
});

describe('«Ya lo tengo» mueve a Recibidos con «Deshacer» (S23, S24)', () => {
    it('el botón se anuncia con el deseo y dice a dónde lo lleva', () => {
        expect(alreadyHaveLabel('Auriculares')).toBe('Ya lo tengo: mover a Recibidos Auriculares');
    });

    it('el aviso dice el título entre comillas angulares y ofrece «Deshacer»', () => {
        expect(receivedToast('Auriculares')).toBe('«Auriculares» se ha movido a Recibidos.');
        // Con un título que ya lleva comillas angulares, se anidan como en el artboard.
        expect(receivedToast('Libro «El infinito en un junco»')).toBe(
            '«Libro «El infinito en un junco»» se ha movido a Recibidos.',
        );
        expect(RECEIVED_COPY.undo).toBe('Deshacer');
    });

    it('deshacer lo cuenta sin prometer nada más', () => {
        expect(backToPendingToast('Auriculares')).toBe('«Auriculares» vuelve a Pendientes.');
    });
});

describe('la fila de Recibidos (S24)', () => {
    it('fecha el día y el mes en español', () => {
        expect(receivedDateLine(dias('2026-11-26T10:00:00'), NOVIEMBRE_2026)).toBe(
            'Recibido el 26 de noviembre',
        );
    });

    it('añade el año sólo cuando no es el año en curso', () => {
        expect(receivedDateLine(dias('2025-11-26T10:00:00'), NOVIEMBRE_2026)).toBe(
            'Recibido el 26 de noviembre de 2025',
        );
    });

    it('sin fecha legible no inventa una línea', () => {
        expect(receivedDateLine(null, NOVIEMBRE_2026)).toBeNull();
        expect(receivedDateLine('no es una fecha', NOVIEMBRE_2026)).toBeNull();
    });

    it('las dos acciones se anuncian con lo que hacen', () => {
        expect(RECEIVED_COPY.askAgain).toBe('Volver a pedirlo');
        expect(ASK_AGAIN_LABEL).toBe('Vuelve a Pendientes con su precio, su nota y su enlace.');
        expect(RECEIVED_COPY.delete).toBe('Borrar');
        expect(deleteForeverLabel('Bufanda de lana gris')).toBe(
            'Borrar para siempre: Bufanda de lana gris',
        );
    });

    it('la intro y el vacío son los del artboard', () => {
        expect(RECEIVED_COPY.intro).toBe('Aquí guardamos lo que ya tienes. Tus grupos ya no lo ven.');
        expect(RECEIVED_COPY.empty).toBe('Todavía no has marcado nada como recibido.');
    });
});

describe('el orden de Recibidos (S24: lo más reciente primero)', () => {
    const fila = (id: string, receivedAt: string | null): ReceivedWish => ({
        id,
        title: id,
        receivedAt,
    });

    it('ordena por la fecha de recepción, de la más nueva a la más vieja', () => {
        const orden = sortReceivedWishes([
            fila('viejo', '2026-10-03T10:00:00.000Z'),
            fila('nuevo', '2026-11-26T10:00:00.000Z'),
            fila('medio', '2026-11-12T10:00:00.000Z'),
        ]);

        expect(orden.map((f) => f.id)).toEqual(['nuevo', 'medio', 'viejo']);
    });

    it('no toca la lista que recibe y desempata por título', () => {
        const original = [fila('b', '2026-11-12T10:00:00.000Z'), fila('a', '2026-11-12T10:00:00.000Z')];
        const orden = sortReceivedWishes(original);

        expect(orden.map((f) => f.id)).toEqual(['a', 'b']);
        expect(original.map((f) => f.id)).toEqual(['b', 'a']);
    });
});

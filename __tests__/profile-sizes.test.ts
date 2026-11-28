import { describe, expect, it } from 'vitest';
import {
    OTHER_SIZE,
    PANTS_SIZES,
    SHIRT_SIZES,
    SHOE_SIZES,
    SIZE_OPTIONS,
    sizeValue,
    toSizeChoice,
} from '@/lib/profile/sizes';

/**
 * Las tallas del perfil (10 · P2, S10): listas cortas y «Otra…» para lo que no esté.
 *
 * La regla que importa es la de la decisión del propietario: una talla guardada de antes que no
 * esté en la lista («42 larga») **no se pierde**; se enseña como «Otra…» con su texto y se sigue
 * guardando tal cual hasta que el usuario la cambie.
 */

describe('las listas cortas del artboard', () => {
    it('son las de la ficha, en su orden', () => {
        expect(SHIRT_SIZES).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
        expect(PANTS_SIZES).toEqual(['36', '38', '40', '42', '44', '46', '48']);
        expect(SHOE_SIZES).toEqual(['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46']);
        expect(SIZE_OPTIONS).toEqual({
            shirt_size: SHIRT_SIZES,
            pants_size: PANTS_SIZES,
            shoe_size: SHOE_SIZES,
        });
    });

    it('el valor de «Otra…» no puede ser una talla de la lista', () => {
        for (const lista of Object.values(SIZE_OPTIONS)) {
            expect(lista).not.toContain(OTHER_SIZE);
        }
    });
});

describe('toSizeChoice', () => {
    it('una talla de la lista se elige tal cual', () => {
        expect(toSizeChoice('L', SHIRT_SIZES)).toEqual({ choice: 'L', other: '' });
    });

    it('una talla fuera de la lista se enseña como «Otra…» con su texto', () => {
        expect(toSizeChoice('42 larga', PANTS_SIZES)).toEqual({
            choice: OTHER_SIZE,
            other: '42 larga',
        });
    });

    it('lo vacío es «sin talla»', () => {
        for (const valor of [null, undefined, '', '   ']) {
            expect(toSizeChoice(valor, SHOE_SIZES)).toEqual({ choice: '', other: '' });
        }
    });
});

describe('sizeValue', () => {
    it('devuelve la talla de la lista', () => {
        expect(sizeValue('XL', '')).toBe('XL');
    });

    it('devuelve el texto de «Otra…» sin espacios de sobra', () => {
        expect(sizeValue(OTHER_SIZE, '  42 larga  ')).toBe('42 larga');
    });

    it('sin talla o con «Otra…» vacía devuelve null (Postgres espera NULL, no cadena vacía)', () => {
        expect(sizeValue('', '')).toBeNull();
        expect(sizeValue(OTHER_SIZE, '   ')).toBeNull();
    });
});

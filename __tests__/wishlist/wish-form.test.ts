import { describe, expect, it } from 'vitest';
import {
    MAX_WISH_LINKS,
    WISH_PRICE_ERROR,
    groupVisibilityWord,
    prefilledDomain,
    visibilityHint,
    wishFormCanAddLink,
    wishFormLinkHost,
    wishFormLinksForSave,
} from '@/lib/wishlist/wish-form';

describe('enlaces del formulario del deseo (S13)', () => {
    it('normaliza, quita repetidos y descarta las filas vacías', () => {
        expect(
            wishFormLinksForSave([
                'amazon.es/dp/1',
                '   ',
                'https://amazon.es/dp/1',
                'https://tienda.example/p/2',
            ]),
        ).toEqual(['https://amazon.es/dp/1', 'https://tienda.example/p/2']);
    });

    it(`no guarda más de ${MAX_WISH_LINKS} enlaces aunque lleguen más`, () => {
        const seis = Array.from({ length: 6 }, (_, i) => `https://tienda.example/p/${i + 1}`);
        const guardados = wishFormLinksForSave(seis);

        expect(guardados).toHaveLength(MAX_WISH_LINKS);
        expect(guardados[0]).toBe('https://tienda.example/p/1');
        expect(guardados).not.toContain('https://tienda.example/p/6');
    });

    it('cuenta las filas del formulario para decidir si cabe otro enlace', () => {
        expect(wishFormCanAddLink([])).toBe(true);
        expect(wishFormCanAddLink(['', '  '])).toBe(true);
        expect(wishFormCanAddLink(Array.from({ length: MAX_WISH_LINKS }, (_, i) => `https://x.es/${i}`))).toBe(false);
        // Una fila vacía abierta con «Añadir otra tienda» sí ocupa su sitio: si no contara, el
        // botón se podría pulsar sin límite y el formulario acabaría con veinte campos vacíos.
        expect(
            wishFormCanAddLink([...Array.from({ length: MAX_WISH_LINKS }, (_, i) => `https://x.es/${i}`), '']),
        ).toBe(false);
    });

    it('el nombre del enlace es el dominio, no la URL', () => {
        expect(wishFormLinkHost('https://www.amazon.es/dp/B09')).toBe('amazon.es');
        expect(wishFormLinkHost('')).toBe('');
    });
});

describe('quién puede verlo (S12)', () => {
    it('dice «Lo verá» y «No lo verá», que es lo que lee cada fila de grupo', () => {
        expect(groupVisibilityWord(true)).toBe('Lo verá');
        expect(groupVisibilityWord(false)).toBe('No lo verá');
    });

    it('resume los grupos con las palabras del artboard', () => {
        expect(
            visibilityHint([
                { id: '1', name: 'Familia Martín' },
                { id: '2', name: 'Amigos de la Uni' },
            ]),
        ).toBe('Lo verán Familia Martín y Amigos de la Uni: tus dos grupos.');
        expect(visibilityHint([{ id: '1', name: 'Familia Martín' }])).toBe(
            'Lo verá Familia Martín: tu grupo.',
        );
    });

    it('sin grupos no resume nada', () => {
        expect(visibilityHint([])).toBeNull();
    });
});

describe('aviso de rellenado (artboard 06)', () => {
    it('sólo aparece si algo se leyó de verdad', () => {
        expect(prefilledDomain(['https://www.amazon.es/dp/B09'], true)).toBe('amazon.es');
        // Un enlace escrito a mano no rellena nada: decir que se leyó sería mentira.
        expect(prefilledDomain(['https://www.amazon.es/dp/B09'], false)).toBeNull();
        expect(prefilledDomain([], true)).toBeNull();
    });
});

describe('el error del precio', () => {
    it('dice qué escribir y usa la coma decimal española', () => {
        expect(WISH_PRICE_ERROR).toBe('Escribe solo el número, por ejemplo 25,90.');
    });
});

import { describe, expect, it } from 'vitest';
import {
    MAX_WISH_LINKS,
    WISH_PRICE_ERROR,
    groupVisibilityWord,
    prefilledDomain,
    WISH_CATEGORY_CHANGE,
    WISH_CATEGORY_GUESSED_HELP,
    WISH_CATEGORY_LABEL,
    categoryAfterTitleChange,
    wishCategoryHelp,
    wishCategorySelectLabel,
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

describe('el selector de categoría (T9b2 · S23, S24, S25)', () => {
    it('dice las palabras del artboard: «Categoría», «Cambiar» y la ayuda de la adivinanza', () => {
        expect(WISH_CATEGORY_LABEL).toBe('Categoría');
        expect(WISH_CATEGORY_CHANGE).toBe('Cambiar');
        expect(WISH_CATEGORY_GUESSED_HELP).toBe('Elegida a partir del título');
    });

    // T9b3 · R2-002: el nombre accesible tiene que anunciar la acción, no sólo describir el campo.
    describe('el nombre accesible del selector (T9b3 · R2-002)', () => {
        it('anuncia «Cambiar» y el nombre de la categoría', () => {
            const etiqueta = wishCategorySelectLabel({ name: 'Calzado', help: null });

            expect(etiqueta).toContain('Cambiar');
            expect(etiqueta).toContain('Calzado');
        });

        it('y suma la ayuda cuando la adivinó el título', () => {
            const etiqueta = wishCategorySelectLabel({
                name: 'Calzado',
                help: WISH_CATEGORY_GUESSED_HELP,
            });

            expect(etiqueta).toContain('Cambiar');
            expect(etiqueta).toContain(WISH_CATEGORY_GUESSED_HELP);
        });
    });

    describe('mientras el selector no se toca, el título adivina (deseo nuevo)', () => {
        const nuevo = (title: string) =>
            categoryAfterTitleChange({
                title,
                initialTitle: '',
                initialCategory: 'other',
                picked: false,
                chosen: 'other',
            });

        it('adivina al escribir el título', () => {
            expect(nuevo('Zapatillas de running')).toBe('shoes');
            expect(nuevo('Cafetera italiana de 6 tazas')).toBe('home');
        });

        it('y vuelve a «Otro regalo» si el título se queda sin nada que encaje', () => {
            expect(nuevo('Una cosa muy rara')).toBe('other');
            expect(nuevo('')).toBe('other');
        });
    });

    it('con el selector tocado manda lo elegido, diga lo que diga el título', () => {
        expect(
            categoryAfterTitleChange({
                title: 'Zapatillas de running',
                initialTitle: '',
                initialCategory: 'other',
                picked: true,
                chosen: 'books',
            }),
        ).toBe('books');
    });

    describe('al editar, la categoría guardada se conserva', () => {
        it('con el título intacto se queda la que estaba, aunque el título adivine otra', () => {
            // «Otro regalo» elegido a mano en T9b1b sobre un título que adivinaría «Calzado».
            expect(
                categoryAfterTitleChange({
                    title: 'Zapatillas de running',
                    initialTitle: 'Zapatillas de running',
                    initialCategory: 'other',
                    picked: false,
                    chosen: 'other',
                }),
            ).toBe('other');
        });

        it('si el título cambia, el título vuelve a adivinar', () => {
            expect(
                categoryAfterTitleChange({
                    title: 'Cafetera italiana',
                    initialTitle: 'Zapatillas de running',
                    initialCategory: 'shoes',
                    picked: false,
                    chosen: 'shoes',
                }),
            ).toBe('home');
        });

        it('y deja de adivinar en cuanto se toca el selector', () => {
            expect(
                categoryAfterTitleChange({
                    title: 'Cafetera italiana',
                    initialTitle: 'Zapatillas de running',
                    initialCategory: 'shoes',
                    picked: true,
                    chosen: 'games',
                }),
            ).toBe('games');
        });
    });

    describe('la ayuda dice de dónde salió la categoría (S25)', () => {
        it('«Elegida a partir del título» cuando la dijo el título', () => {
            expect(
                wishCategoryHelp({ title: 'Auriculares Sony', category: 'tech', picked: false }),
            ).toBe(WISH_CATEGORY_GUESSED_HELP);
        });

        it('sin línea cuando la eligió el usuario', () => {
            expect(wishCategoryHelp({ title: 'Auriculares Sony', category: 'tech', picked: true })).toBeNull();
        });

        it('sin línea cuando es «Otro regalo», que no adivina nunca', () => {
            expect(wishCategoryHelp({ title: 'Auriculares Sony', category: 'other', picked: false })).toBeNull();
            expect(wishCategoryHelp({ title: 'Una cosa rara', category: 'other', picked: false })).toBeNull();
        });

        it('sin línea cuando la guardada no es la que dice el título', () => {
            expect(wishCategoryHelp({ title: 'Zapatillas', category: 'books', picked: false })).toBeNull();
        });
    });
});

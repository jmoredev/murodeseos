import React, { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WishListTab } from '@/components/WishListTab';
import { supabase } from '@/lib/supabase';
import { savePendingDraft } from '@/lib/share-draft';
import { WISH_CATEGORIES } from '@/lib/wishlist/category';


/**
 * El selector de categoría del formulario (T9b2 · S23, S24, S25 · artboards `06` y `02`).
 *
 * Se prueba a través de `WishListTab`, como el resto del formulario: la pantalla es la dueña de los
 * datos y de lo que se escribe en `wishlist_items`, y la regla de «mientras no se toque, el título
 * la adivina» es una regla de estado, no de pintado.
 *
 * Lo que se fija: el sitio del selector (entre el título y el precio, S25), sus palabras
 * («Categoría», el nombre, «Cambiar»), la ayuda que dice de dónde salió la categoría, que «Cambiar»
 * abre las doce, que con el selector tocado el título ya no la mueve, que al editar se conserva la
 * guardada y que la clave —no el nombre— es lo que viaja al insert.
 */

vi.mock('expo-router', () => {
    function useFocusEffectEnfocado(callback: any) {
        useEffect(callback, [callback]);
    }

    return {
        useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
        useLocalSearchParams: () => ({}),
        useGlobalSearchParams: () => ({}),
        Link: ({ children }: any) => children,
        useFocusEffect: useFocusEffectEnfocado,
        useSegments: () => [],
        usePathname: () => '/',
    };
});

function createChain(data: any = [], error: any = null) {
    const chain: any = {
        select: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        single: vi.fn().mockImplementation(() =>
            Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error }),
        ),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        then(resolve: any) {
            return Promise.resolve({ data, error }).then(resolve);
        },
    };
    return chain;
}

/** Una fila de `wishlist_items` con la forma que devuelve PostgREST. */
function fila(parcial: Record<string, unknown> = {}) {
    return {
        id: '1',
        title: 'Auriculares',
        links: [],
        image_url: null,
        price_numeric: null,
        currency: null,
        notes: null,
        priority: 'medium',
        excluded_group_ids: [],
        category: 'other',
        ...parcial,
    };
}

function conDeseos(filas: Record<string, unknown>[]) {
    (supabase.from as any).mockImplementation((table: string) => {
        if (table === 'wishlist_items') return createChain(filas);
        return createChain([]);
    });
}

async function montarNuevo(borrador: Record<string, unknown> = {}) {
    savePendingDraft(borrador);
    await act(async () => {
        render(<WishListTab userId="u-1" />);
    });
}

async function montarEdicion(parcial: Record<string, unknown> = {}) {
    conDeseos([fila(parcial)]);
    await act(async () => {
        render(<WishListTab userId="u-1" />);
    });
    fireEvent.click(await screen.findByLabelText(/^Editar: /));
    await waitFor(() => expect(screen.getByPlaceholderText('¿Qué te gustaría?')).toBeVisible());
}

/** La cadena que recibe el guardado, para mirar lo que la app **envía**. */
function cadenaDelGuardado(devuelta: Record<string, unknown> = {}) {
    const chain = createChain({ id: 'nuevo', title: 'x', priority: 'medium', category: 'other', ...devuelta });
    vi.mocked(supabase.from).mockReturnValueOnce(chain as any);
    return chain;
}

const selector = () => screen.getByTestId('wish-category-select');
const nombreDeLaCategoria = () => screen.getByTestId('wish-category-name');

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    conDeseos([]);
});

describe('el sitio y las palabras del selector (S25 · artboard 06)', () => {
    it('va entre el título y el precio', async () => {
        await montarNuevo();

        const titulo = screen.getByPlaceholderText('¿Qué te gustaría?');
        const precio = screen.getByPlaceholderText('0,00');

        // `compareDocumentPosition`: el selector está **después** del título y **antes** del precio.
        expect(titulo.compareDocumentPosition(selector()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(selector().compareDocumentPosition(precio) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('se anuncia como «Categoría», dice el nombre y ofrece «Cambiar»', async () => {
        await montarNuevo();

        expect(screen.getByText('Categoría')).toBeInTheDocument();
        expect(nombreDeLaCategoria()).toHaveTextContent('Otro regalo');
        expect(selector()).toHaveTextContent('Cambiar');
        expect(selector()).toHaveAttribute('aria-label', 'Categoría: Otro regalo');
    });
});

describe('la ayuda dice de dónde salió la categoría (S25)', () => {
    it('un deseo nuevo con el título de unas zapatillas la adivina y lo dice', async () => {
        await montarNuevo();

        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Zapatillas de running' },
        });

        expect(nombreDeLaCategoria()).toHaveTextContent('Calzado');
        expect(screen.getByTestId('wish-category-help')).toHaveTextContent('Elegida a partir del título');
    });

    it('sin línea cuando es «Otro regalo», que no adivina nunca', async () => {
        await montarNuevo();

        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Una cosa muy rara' },
        });

        expect(nombreDeLaCategoria()).toHaveTextContent('Otro regalo');
        expect(screen.queryByTestId('wish-category-help')).not.toBeInTheDocument();
    });
});

describe('«Cambiar» abre las doce categorías (S25 · artboard 02)', () => {
    it('las abre como opciones grandes, con la de ahora marcada', async () => {
        await montarNuevo();

        fireEvent.click(selector());

        expect(screen.getByRole('radiogroup', { name: 'Categoría del deseo' })).toBeInTheDocument();
        // Las doce del grupo, no los radios del formulario que quedan debajo.
        const grupo = screen.getByRole('radiogroup', { name: 'Categoría del deseo' });
        expect(within(grupo).getAllByRole('radio')).toHaveLength(WISH_CATEGORIES.length);
        expect(screen.getByTestId('wish-category-option-other')).toHaveAttribute('aria-checked', 'true');
    });

    it('elegir una la pone, quita la ayuda y el título ya no la mueve', async () => {
        await montarNuevo();

        fireEvent.click(selector());
        fireEvent.click(screen.getByTestId('wish-category-option-books'));

        expect(nombreDeLaCategoria()).toHaveTextContent('Libros');
        expect(screen.queryByTestId('wish-category-help')).not.toBeInTheDocument();

        // El título diría «Calzado», pero la eligió el usuario: se queda «Libros».
        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Zapatillas de running' },
        });
        expect(nombreDeLaCategoria()).toHaveTextContent('Libros');
    });
});

describe('lo que se guarda', () => {
    it('guarda la clave de la categoría adivinada, no su nombre', async () => {
        await montarNuevo();

        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Cafetera italiana de 6 tazas' },
        });

        const chain = cadenaDelGuardado({ id: 'z', title: 'Cafetera italiana de 6 tazas' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ category: 'home' });
    });

    it('guarda la que el usuario eligió con «Cambiar»', async () => {
        await montarNuevo();

        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Auriculares Sony' },
        });
        fireEvent.click(selector());
        fireEvent.click(screen.getByTestId('wish-category-option-games'));

        const chain = cadenaDelGuardado({ id: 'z', title: 'Auriculares Sony' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ category: 'games' });
    });
});

describe('al editar (S25, decisión del agente)', () => {
    it('se conserva la categoría guardada aunque el título adivine otra', async () => {
        // Un «Otro regalo» de T9b1b sobre un título que adivinaría «Calzado».
        await montarEdicion({ title: 'Zapatillas de running', category: 'other' });

        expect(nombreDeLaCategoria()).toHaveTextContent('Otro regalo');
        // Y sin ayuda: la guardada no es la que dice el título.
        expect(screen.queryByTestId('wish-category-help')).not.toBeInTheDocument();
    });

    it('si el título cambia y el selector sigue sin tocar, el título vuelve a adivinar', async () => {
        await montarEdicion({ title: 'Zapatillas de running', category: 'shoes' });

        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Cafetera italiana' },
        });

        expect(nombreDeLaCategoria()).toHaveTextContent('Hogar y cocina');
        expect(screen.getByTestId('wish-category-help')).toHaveTextContent('Elegida a partir del título');
    });

    it('con el selector tocado, cambiar el título ya no la mueve', async () => {
        await montarEdicion({ title: 'Zapatillas de running', category: 'shoes' });

        fireEvent.click(selector());
        fireEvent.click(screen.getByTestId('wish-category-option-beauty'));

        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), {
            target: { value: 'Cafetera italiana' },
        });

        expect(nombreDeLaCategoria()).toHaveTextContent('Belleza y cuidado');
    });

    it('guarda la categoría elegida en la fila que se edita', async () => {
        await montarEdicion({ title: 'Zapatillas de running', category: 'shoes' });

        fireEvent.click(selector());
        fireEvent.click(screen.getByTestId('wish-category-option-experiences'));

        const chain = cadenaDelGuardado({ id: '1' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        });

        expect(chain.update.mock.calls[0][0]).toMatchObject({ category: 'experiences' });
    });
});

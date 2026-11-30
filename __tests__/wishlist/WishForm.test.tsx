import React, { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WishListTab } from '@/components/WishListTab';
import { supabase } from '@/lib/supabase';
import { savePendingDraft } from '@/lib/share-draft';

/**
 * El formulario del deseo (artboard `06`): lo que se ve y lo que se guarda.
 *
 * Se prueba a través de `WishListTab` a propósito: el formulario es una pieza presentacional y
 * quien tiene el contrato de lo que se escribe en `wishlist_items` es la pantalla. Un test que
 * montase sólo el componente no probaría que «Sin moneda» llega como `NULL`, que la exclusión de
 * grupos sigue siendo `excluded_group_ids` o que la foto del producto (S14) se conserva al editar
 * sin tocarla y se vacía al quitarla.
 */

// La tarjeta de la vista previa y la de la lista: la de la lista se pulsa (abre la edición) y la
// de la vista previa no, así que se distinguen sin ambigüedad de nombre accesible.
vi.mock('@/components/wishlist/MyWishCard', () => ({
    WishHearts: ({ llenos }: { llenos: number }) => <span data-testid="hearts">{llenos}</span>,
    MyWishCard: ({ item, onEdit, visibility }: any) =>
        onEdit ? (
            <button
                type="button"
                aria-label={`Editar: ${item.title}`}
                data-testid={`wishlist-card-${item.id}`}
                onClick={() => onEdit(item)}
            >
                {item.title}
                {visibility ? <span> {visibility}</span> : null}
            </button>
        ) : (
            <div data-testid="wish-preview">
                <span data-testid="wish-preview-title">{item.title}</span>
                <span data-testid="wish-preview-links">{item.links.length}</span>
                {visibility ? <span data-testid="wish-preview-visibility">{visibility}</span> : null}
            </div>
        ),
}));

// El solape del teclado en web móvil (S15, R3-003): se fija desde cada test; 0 = sin teclado.
const teclado = vi.hoisted(() => ({ solape: 0 }));
vi.mock('@/lib/use-keyboard-inset', () => ({ useKeyboardInset: () => teclado.solape }));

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

const GRUPOS = [
    { id: 'g1', nombre: 'Familia Martín' },
    { id: 'g2', nombre: 'Amigos de la Uni' },
];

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

/** La lista con un deseo propio, y los dos grupos del usuario. */
function withOneWish(row: Record<string, unknown> = {}) {
    const deseo = {
        id: '1',
        title: 'Auriculares',
        links: ['https://www.amazon.es/dp/B09'],
        image_url: null,
        price_numeric: null,
        currency: null,
        notes: null,
        priority: 'medium',
        excluded_group_ids: [],
        ...row,
    };

    (supabase.from as any).mockImplementation((table: string) => {
        if (table === 'wishlist_items') return createChain([deseo]);
        if (table === 'group_members') {
            return createChain(
                GRUPOS.map((grupo) => ({
                    group_id: grupo.id,
                    groups: { id: grupo.id, name: grupo.nombre, icon: '🎁' },
                })),
            );
        }
        return createChain([]);
    });

    return deseo;
}

async function montarNuevo(borrador: Record<string, unknown> = {}) {
    savePendingDraft(borrador);
    await act(async () => {
        render(<WishListTab userId="u-1" />);
    });
}

async function montarEdicion(fila: Record<string, unknown> = {}) {
    withOneWish(fila);
    await act(async () => {
        render(<WishListTab userId="u-1" />);
    });
    fireEvent.click(await screen.findByLabelText(/^Editar: /));
    await waitFor(() => expect(screen.getByPlaceholderText('¿Qué te gustaría?')).toBeVisible());
}

/** La cadena que recibe el guardado, para mirar lo que la app **envía**. */
function cadenaDelGuardado(devuelta: Record<string, unknown> = {}) {
    const chain = createChain({ id: 'nuevo', title: 'x', priority: 'medium', ...devuelta });
    vi.mocked(supabase.from).mockReturnValueOnce(chain as any);
    return chain;
}

/**
 * La subida a `wishlist-images` (S14): devuelve el `upload` para mirar qué se subió y con qué
 * tipo, y la URL pública que la app tiene que dejar en `image_url`. Con `pendiente` la subida no
 * termina nunca, que es como se observa el «mientras sube».
 */
function subidaDeFoto(
    publicUrl = 'https://cdn.example/subida.png',
    pendiente?: Promise<unknown>,
) {
    const upload = vi.fn((..._args: unknown[]) =>
        pendiente ?? Promise.resolve({ data: { path: 'x' }, error: null }),
    );
    const getPublicUrl = vi.fn((..._args: unknown[]) => ({ data: { publicUrl } }));
    (supabase.storage.from as any).mockReturnValue({ upload, getPublicUrl });
    return { upload, getPublicUrl };
}

const archivoDeImagen = (nombre = 'foto.png') => new File(['x'], nombre, { type: 'image/png' });

const campo = {
    title: () => screen.getByPlaceholderText('¿Qué te gustaría?'),
    price: () => screen.getByPlaceholderText('0,00'),
    notes: () => screen.getByPlaceholderText('Talla, color, detalles…'),
};

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    withOneWish();
});

describe('cabecera y barra del formulario (artboard 06)', () => {
    it('al añadir dice «Nuevo deseo» y el botón es «Guardar deseo»', async () => {
        (supabase.from as any).mockImplementation(() => createChain([]));
        await montarNuevo();

        expect(screen.getByText('Nuevo deseo')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Guardar deseo' })).toBeVisible();
        expect(screen.queryByRole('button', { name: 'Borrar este deseo' })).not.toBeInTheDocument();
    });

    it('al editar dice «Editar deseo», el botón es «Guardar cambios» y aparece «Borrar este deseo»', async () => {
        await montarEdicion();

        expect(screen.getByText('Editar deseo')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeVisible();
        expect(screen.getByRole('button', { name: 'Borrar este deseo' })).toBeVisible();
    });

    it('«Borrar este deseo» abre la confirmación de borrado (T4a) y no borra al primer toque', async () => {
        await montarEdicion();

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Borrar este deseo' }));
        });

        expect(screen.getByText('¿Borrar «Auriculares» para siempre?')).toBeInTheDocument();
        // Nada se ha borrado todavía: la fila sigue en la lista.
        expect(screen.getByLabelText('Editar: Auriculares')).toBeInTheDocument();
    });

    it('el título se pide con la etiqueta y la pista del artboard', async () => {
        await montarNuevo();

        expect(screen.getByText('¿Qué te gustaría?')).toBeInTheDocument();
        expect(campo.title()).toHaveValue('');
    });
});

describe('precio y moneda', () => {
    it('el selector de moneda ofrece «Sin moneda» y elegirla guarda NULL', async () => {
        await montarNuevo();

        fireEvent.change(campo.title(), { target: { value: 'Lámpara' } });
        fireEvent.change(campo.price(), { target: { value: '50' } });

        fireEvent.click(screen.getByTestId('wish-currency'));
        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-currency-option-none'));
        });

        const chain = cadenaDelGuardado({ id: 'z', title: 'Lámpara', price_numeric: 50, currency: null });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ price_numeric: 50, currency: null });
    });

    it('un deseo nuevo arranca en EUR', async () => {
        await montarNuevo();
        expect(screen.getByTestId('wish-currency')).toHaveAttribute('aria-label', 'Moneda: € EUR');
    });

    it('un precio que no se puede leer no se guarda y se avisa con el texto del artboard', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Lámpara' } });
        // `1.23,45` es lo que deja el filtro al pegar un punto que no agrupa junto a una coma,
        // y no es un precio: ni se adivina ni se guarda en silencio.
        fireEvent.change(campo.price(), { target: { value: '1.23,45' } });

        const chain = cadenaDelGuardado();
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(screen.getByText('Escribe solo el número, por ejemplo 25,90.')).toBeInTheDocument();
        expect(chain.insert).not.toHaveBeenCalled();
        // El formulario sigue abierto con lo escrito: no se pierde nada.
        expect(campo.title()).toHaveValue('Lámpara');
    });
});

describe('ilusión (palabras sobre `priority`)', () => {
    it.each([
        ['Un detalle', 'low'],
        ['Me gustaría', 'medium'],
        ['Me hace mucha ilusión', 'high'],
    ])('«%s» guarda la prioridad %s', async (palabra, prioridad) => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Regalo' } });

        await act(async () => {
            fireEvent.click(screen.getByRole('radio', { name: palabra }));
        });

        const chain = cadenaDelGuardado({ id: 'p', title: 'Regalo', priority: prioridad });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ priority: prioridad });
    });

    it('un deseo nuevo arranca en «Me gustaría»', async () => {
        await montarNuevo();
        expect(screen.getByRole('radio', { name: 'Me gustaría' })).toHaveAttribute('aria-checked', 'true');
    });
});

describe('«¿Quién puede verlo?» (S12)', () => {
    it('por defecto lo ven todos los grupos y se guarda sin exclusiones', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Regalo' } });

        expect(screen.getByRole('radio', { name: 'Todos mis grupos' })).toHaveAttribute(
            'aria-checked',
            'true',
        );
        // Y lo dice con las palabras del artboard, sin listar casillas.
        expect(
            screen.getByText('Lo verán Familia Martín y Amigos de la Uni: tus dos grupos.'),
        ).toBeInTheDocument();

        const chain = cadenaDelGuardado({ id: 'v', title: 'Regalo', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ excluded_group_ids: [] });
    });

    it('«Solo algunos grupos» deja excluir uno y se guarda en `excluded_group_ids`', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Regalo' } });

        await act(async () => {
            fireEvent.click(screen.getByRole('radio', { name: 'Solo algunos grupos' }));
        });

        // Cada grupo dice lo suyo: se ve el estado, no sólo la casilla.
        const familia = screen.getByRole('checkbox', { name: /Familia Martín/ });
        expect(familia).toHaveAttribute('aria-checked', 'true');
        expect(screen.getAllByText('Lo verá')).toHaveLength(2);

        await act(async () => {
            fireEvent.click(familia);
        });

        expect(screen.getByRole('checkbox', { name: /Familia Martín/ })).toHaveAttribute(
            'aria-checked',
            'false',
        );
        expect(screen.getByText('No lo verá')).toBeInTheDocument();

        const chain = cadenaDelGuardado({ id: 'v2', title: 'Regalo', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ excluded_group_ids: ['g1'] });
    });

    it('un deseo guardado con exclusiones vuelve en «Solo algunos grupos» y sin esa exclusión', async () => {
        await montarEdicion({ excluded_group_ids: ['g1'] });

        expect(screen.getByRole('radio', { name: 'Solo algunos grupos' })).toHaveAttribute(
            'aria-checked',
            'true',
        );
        expect(screen.getByRole('checkbox', { name: /Familia Martín/ })).toHaveAttribute(
            'aria-checked',
            'false',
        );
        expect(screen.getByRole('checkbox', { name: /Amigos de la Uni/ })).toHaveAttribute(
            'aria-checked',
            'true',
        );

        // Volver a «Todos mis grupos» limpia las exclusiones.
        await act(async () => {
            fireEvent.click(screen.getByRole('radio', { name: 'Todos mis grupos' }));
        });

        const chain = cadenaDelGuardado({ id: '1', title: 'Auriculares', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        });

        expect(chain.update.mock.calls[0][0]).toMatchObject({ excluded_group_ids: [] });
    });
});

describe('varios enlaces (S13)', () => {
    it('añade una segunda tienda, la quita y guarda sólo las que quedan', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Auriculares' } });
        fireEvent.change(screen.getByTestId('wish-link-input-0'), {
            target: { value: 'amazon.es/dp/B09' },
        });

        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-link-add'));
        });

        fireEvent.change(screen.getByTestId('wish-link-input-1'), {
            target: { value: 'https://www.mediamarkt.es/es/product/auriculares/3245678.html' },
        });

        const chain = cadenaDelGuardado({ id: 'l', title: 'Auriculares', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({
            links: [
                'https://amazon.es/dp/B09',
                'https://www.mediamarkt.es/es/product/auriculares/3245678.html',
            ],
        });
    });

    it('no guarda enlaces repetidos', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Auriculares' } });
        fireEvent.change(screen.getByTestId('wish-link-input-0'), {
            target: { value: 'https://amazon.es/dp/B09' },
        });
        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-link-add'));
        });
        fireEvent.change(screen.getByTestId('wish-link-input-1'), {
            target: { value: 'amazon.es/dp/B09' },
        });

        const chain = cadenaDelGuardado({ id: 'd', title: 'Auriculares', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({ links: ['https://amazon.es/dp/B09'] });
    });

    it('«Quitar» se lleva su fila y deja las demás', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Auriculares' } });
        fireEvent.change(screen.getByTestId('wish-link-input-0'), {
            target: { value: 'https://amazon.es/dp/B09' },
        });
        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-link-add'));
        });
        fireEvent.change(screen.getByTestId('wish-link-input-1'), {
            target: { value: 'https://tienda.example/p/2' },
        });

        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-link-remove-0'));
        });

        expect(screen.getByTestId('wish-link-input-0')).toHaveValue('https://tienda.example/p/2');
        expect(screen.queryByTestId('wish-link-input-1')).not.toBeInTheDocument();
    });

    it('no deja pasar del quinto enlace y lo dice sin un botón muerto', async () => {
        await montarNuevo();

        // La primera fila ya está puesta (el campo existe sin pulsar nada): cuatro toques dejan
        // las cinco, y entonces el botón desaparece en vez de quedarse ahí sin hacer nada.
        for (let i = 0; i < 4; i += 1) {
            await act(async () => {
                fireEvent.click(screen.getByTestId('wish-link-add'));
            });
        }

        expect(screen.getByTestId('wish-link-input-4')).toBeInTheDocument();
        expect(screen.queryByTestId('wish-link-add')).not.toBeInTheDocument();
        expect(screen.getByText('Máximo 5 enlaces: quita uno para añadir otra tienda.')).toBeInTheDocument();
    });

    it('al editar un deseo con dos enlaces se ven los dos y el aviso de la vista previa', async () => {
        await montarEdicion({
            links: ['https://www.amazon.es/dp/B09', 'https://www.mediamarkt.es/es/product/x.html'],
        });

        expect(screen.getByTestId('wish-link-input-0')).toHaveValue('https://www.amazon.es/dp/B09');
        expect(screen.getByTestId('wish-link-input-1')).toHaveValue(
            'https://www.mediamarkt.es/es/product/x.html',
        );
        expect(
            screen.getByText(
                'En la tarjeta se ve un solo icono de enlace; al abrir el deseo se ven los 2 enlaces.',
            ),
        ).toBeInTheDocument();
    });
});

describe('avisos de T4 (S15)', () => {
    afterEach(() => {
        teclado.solape = 0;
    });

    it('R3-002: la nota de la vista previa cuenta los enlaces que se guardan, como mucho cinco', async () => {
        await montarEdicion({
            links: [1, 2, 3, 4, 5, 6].map((n) => `https://tienda${n}.example/p`),
        });

        expect(screen.getByTestId('wish-preview-links')).toHaveTextContent('5');
        expect(screen.getByTestId('wish-preview-links-note')).toHaveTextContent('se ven los 5 enlaces.');
    });

    it('R3-002: dos enlaces iguales son uno solo, y entonces no hay nota', async () => {
        await montarEdicion({
            links: ['https://www.amazon.es/dp/B09', 'https://www.amazon.es/dp/B09'],
        });

        expect(screen.getByTestId('wish-preview-links')).toHaveTextContent('1');
        expect(screen.queryByTestId('wish-preview-links-note')).not.toBeInTheDocument();
    });

    it('A4: la vista previa lleva la línea del ojo cuando sólo lo ven algunos grupos', async () => {
        await montarEdicion({ excluded_group_ids: ['g1'] });

        expect(screen.getByTestId('wish-preview-visibility')).toHaveTextContent('Solo lo ve Amigos de la Uni');
    });

    it('A4: con todos los grupos la vista previa no lleva línea del ojo', async () => {
        await montarEdicion({ excluded_group_ids: [] });

        expect(screen.queryByTestId('wish-preview-visibility')).not.toBeInTheDocument();
    });

    it('R3-003: en móvil, con el teclado abierto, el hueco final crece lo mismo que la barra', async () => {
        const descriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
        Object.defineProperty(window, 'innerWidth', { value: 360, configurable: true, writable: true });
        teclado.solape = 300;

        try {
            await montarNuevo();

            const contenido = screen.getByTestId('wish-form-scroll').firstElementChild as HTMLElement;
            expect(window.getComputedStyle(contenido).paddingBottom).toBe('420px');
        } finally {
            if (descriptor) Object.defineProperty(window, 'innerWidth', descriptor);
        }
    });

    it('R3-003: sin teclado el hueco final sigue en 120 px', async () => {
        const descriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
        Object.defineProperty(window, 'innerWidth', { value: 360, configurable: true, writable: true });

        try {
            await montarNuevo();

            const contenido = screen.getByTestId('wish-form-scroll').firstElementChild as HTMLElement;
            expect(window.getComputedStyle(contenido).paddingBottom).toBe('120px');
        } finally {
            if (descriptor) Object.defineProperty(window, 'innerWidth', descriptor);
        }
    });
});

describe('la foto del producto (S14)', () => {
    it('al editar un deseo con foto se ve la vista previa, «Cambiar» y «Quitar»', async () => {
        await montarEdicion({ image_url: 'https://tienda.example/foto.jpg' });

        expect(screen.getByText('Foto del producto')).toBeInTheDocument();
        expect(screen.getByTestId('wish-photo-preview')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Cambiar la foto del deseo' })).toBeVisible();
        expect(screen.getByRole('button', { name: 'Quitar la foto del deseo' })).toBeVisible();
        // El campo del enlace es el mismo dato: lo que se ve es lo que se guarda.
        expect(screen.getByLabelText('Enlace de la foto (opcional)')).toHaveValue(
            'https://tienda.example/foto.jpg',
        );
    });

    it('sin foto no hay vista previa: se ofrece «Añadir foto» y el bloque dice que es opcional', async () => {
        await montarNuevo();

        expect(screen.getByText('Foto del producto')).toBeInTheDocument();
        expect(screen.queryByTestId('wish-photo-preview')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Añadir foto del deseo' })).toBeVisible();
    });

    it('el enlace de la foto escrito a mano se guarda tal cual', async () => {
        await montarNuevo();
        fireEvent.change(campo.title(), { target: { value: 'Lámpara' } });
        await act(async () => {
            fireEvent.change(screen.getByLabelText('Enlace de la foto (opcional)'), {
                target: { value: 'https://tienda.example/manual.jpg' },
            });
        });

        // Lo escrito se ve en la vista previa antes de guardar.
        expect(screen.getByTestId('wish-photo-preview')).toBeInTheDocument();

        const chain = cadenaDelGuardado({ id: 'm', title: 'Lámpara', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({
            image_url: 'https://tienda.example/manual.jpg',
        });
    });

    it('«Quitar» se lleva la foto y se guarda vacía', async () => {
        await montarEdicion({ image_url: 'https://tienda.example/foto.jpg' });

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Quitar la foto del deseo' }));
        });

        expect(screen.queryByTestId('wish-photo-preview')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Añadir foto del deseo' })).toBeVisible();

        const chain = cadenaDelGuardado({ id: '1', title: 'Auriculares', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        });

        expect(chain.update.mock.calls[0][0].image_url).toBe('');
    });

    it('editar un deseo sin precio NO borra la moneda que ya tenía (S15, A2)', async () => {
        await montarEdicion({ price_numeric: null, currency: 'USD' });

        fireEvent.change(campo.notes(), { target: { value: 'Talla M.' } });

        const chain = cadenaDelGuardado({ id: '1', title: 'Auriculares', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        });

        expect(chain.update.mock.calls[0][0]).toMatchObject({ price_numeric: null, currency: 'USD' });
    });

    it('guardar una edición NO borra la foto que el deseo ya tenía', async () => {
        await montarEdicion({ image_url: 'https://tienda.example/foto.jpg' });

        fireEvent.change(campo.notes(), { target: { value: 'Mejor en negro.' } });

        const chain = cadenaDelGuardado({ id: '1', title: 'Auriculares', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        });

        expect(chain.update.mock.calls[0][0]).toMatchObject({
            image_url: 'https://tienda.example/foto.jpg',
            notes: 'Mejor en negro.',
        });
    });

    it('la foto que trajo la extracción de un enlace se ve en la vista previa y se guarda', async () => {
        await montarNuevo({
            title: 'Lámpara de pie',
            links: ['https://tienda.example/p/1'],
            imageUrl: 'https://tienda.example/img.jpg',
        });

        expect(screen.getByTestId('wish-photo-preview')).toBeInTheDocument();
        expect(screen.getByLabelText('Enlace de la foto (opcional)')).toHaveValue(
            'https://tienda.example/img.jpg',
        );

        const chain = cadenaDelGuardado({ id: 'f', title: 'Lámpara de pie', priority: 'medium' });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({
            image_url: 'https://tienda.example/img.jpg',
        });
    });

    it('una foto elegida de la galería (web) se sube a wishlist-images y queda en la vista previa', async () => {
        await montarNuevo();
        const { upload, getPublicUrl } = subidaDeFoto('https://cdn.example/subida.png');

        await act(async () => {
            fireEvent.change(screen.getByTestId('wish-image-file-input'), {
                target: { files: [archivoDeImagen()] },
            });
        });

        expect(supabase.storage.from).toHaveBeenCalledWith('wishlist-images');
        expect(upload).toHaveBeenCalledTimes(1);
        // El destino es el de siempre: `<usuario>/<marca>-<azar>.<ext>`, en el bucket de la app.
        expect(upload.mock.calls[0][0]).toMatch(/^u-1\/\d+-[a-z0-9]+\.png$/);
        expect(upload.mock.calls[0][2]).toEqual({ contentType: 'image/png', upsert: true });
        expect(getPublicUrl).toHaveBeenCalledWith(upload.mock.calls[0][0]);

        // El brindis del artboard y la vista previa con la URL pública recién subida.
        expect(screen.getByText('Imagen añadida')).toBeInTheDocument();
        expect(screen.getByLabelText('Enlace de la foto (opcional)')).toHaveValue(
            'https://cdn.example/subida.png',
        );

        const chain = cadenaDelGuardado({ id: 's', title: 'Regalo', priority: 'medium' });
        await act(async () => {
            fireEvent.change(campo.title(), { target: { value: 'Regalo' } });
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
        });

        expect(chain.insert.mock.calls[0][0]).toMatchObject({
            image_url: 'https://cdn.example/subida.png',
        });
    });

    it('si la subida falla avisa y no deja la foto a medias', async () => {
        await montarNuevo();
        const { upload } = subidaDeFoto();
        upload.mockResolvedValue({ data: null, error: { message: 'boom' } });

        await act(async () => {
            fireEvent.change(screen.getByTestId('wish-image-file-input'), {
                target: { files: [archivoDeImagen()] },
            });
        });

        expect(screen.getByText('No se pudo subir la imagen.')).toBeInTheDocument();
        expect(screen.queryByTestId('wish-photo-preview')).not.toBeInTheDocument();
    });

    it('mientras la foto se sube, guardar está deshabilitado', async () => {
        await montarNuevo();
        // Una subida que no termina: es el único momento en el que guardar debe esperar.
        subidaDeFoto('https://cdn.example/lenta.png', new Promise(() => {}));

        await act(async () => {
            fireEvent.change(screen.getByTestId('wish-image-file-input'), {
                target: { files: [archivoDeImagen()] },
            });
        });

        expect(screen.getByTestId('wish-form-save')).toBeDisabled();
    });
});

describe('aviso de rellenado (artboard 06)', () => {
    it('dice de qué dominio se rellenó cuando el borrador viene de una lectura', async () => {
        await montarNuevo({
            title: 'Auriculares Sony',
            priceText: '349,00',
            currency: 'EUR',
            links: ['https://www.amazon.es/dp/B09'],
            read: true,
        });

        expect(screen.getByText(/Rellenado a partir de/)).toHaveTextContent('amazon.es');
    });

    it('no aparece si el borrador trae campos pero la app no ha leído el enlace (S15, R3-001)', async () => {
        // Un compartir con título de página, o un borrador con foto, no es una lectura: el aviso
        // «informa de lo que acaba de leer la app» (artboard 06).
        await montarNuevo({
            title: 'Producto de prueba',
            imageUrl: 'https://tienda.example/img.jpg',
            links: ['https://www.amazon.es/dp/B09'],
        });

        expect(screen.queryByText(/Rellenado a partir de/)).not.toBeInTheDocument();
    });

    it('no aparece cuando el deseo se escribe a mano', async () => {
        await montarNuevo();
        expect(screen.queryByText(/Rellenado a partir de/)).not.toBeInTheDocument();
    });

    it('no aparece al editar: ahí no se acaba de leer nada', async () => {
        await montarEdicion();
        expect(screen.queryByText(/Rellenado a partir de/)).not.toBeInTheDocument();
    });
});


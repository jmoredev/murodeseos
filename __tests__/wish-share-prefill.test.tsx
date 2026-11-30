import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WishListTab } from '@/components/WishListTab';
import { supabase } from '@/lib/supabase';
import { takePendingShare } from '@/lib/share-draft';
import { requestProductDraft } from '@/lib/extract-product-client';

// La tarjeta no hace falta para probar el formulario, y montarla traería medio árbol de la app.
// Pero sí tiene que ser **pulsable**: abrir otro deseo —la carrera que aquí se prueba— pasa por
// su `onEdit`, que es lo que llama a `openForm(item)` en modo edición. Es la tarjeta de Mi lista
// (`components/wishlist/MyWishCard.tsx`), no la de los deseos de otras personas.
vi.mock('@/components/wishlist/MyWishCard', () => ({
    // El formulario (06) pinta los mismos corazones que la tarjeta: sin este export, montarlo
    // falla. Aquí sólo hace falta que exista.
    WishHearts: () => null,
    MyWishCard: ({ item, onEdit }: any) =>
        onEdit ? (
            <button type="button" data-testid={`wishlist-card-${item.id}`} onClick={() => onEdit?.(item)}>
                {item.title}
            </button>
        ) : (
            // La vista previa del formulario (06) es la tarjeta **sin** manejadores: es donde se
            // ve lo que se está escribiendo, incluida la foto que trajo la extracción.
            <div data-testid="wish-preview" data-image={item.imageUrl ?? ''}>
                {item.title}
            </div>
        ),
}));

// El pendiente se dobla por el módulo (lo escribe la ruta `/compartir`, que no está en juego
// acá); la construcción del borrador y la regla de no pisar al usuario se usan **de verdad**.
vi.mock('@/lib/share-draft', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/share-draft')>();
    return { ...actual, takePendingShare: vi.fn() };
});

vi.mock('@/lib/extract-product-client', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/extract-product-client')>();
    return { ...actual, requestProductDraft: vi.fn() };
});

const takePendingShareMock = vi.mocked(takePendingShare);
const requestProductDraftMock = vi.mocked(requestProductDraft);

const QUERY = {
    title: '¿Qué te gustaría?',
    price: '0,00',
    link: 'https://tienda.com/articulo',
    notes: 'Talla, color, detalles…',
};

/** La foto que trae la extracción se ve en el bloque de la foto y en la vista previa (S14). */
const previewImage = () => screen.getByTestId('wish-preview').getAttribute('data-image');

const sharePayload = {
    url: 'https://www.amazon.es/dp/B09B8X9RGM',
    title: 'Producto de prueba',
    text: 'Mira esto https://www.amazon.es/dp/B09B8X9RGM',
    createdAt: 1_760_000_000_000,
};

function createMockChain(data: any = [], error: any = null) {
    const chain: any = {
        select: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data, error }),
        maybeSingle: vi.fn().mockResolvedValue({ data, error }),
        then(resolve: any) {
            return Promise.resolve({ data, error }).then(resolve);
        },
    };
    return chain;
}

beforeEach(() => {
    vi.clearAllMocks();
    (supabase.from as any).mockImplementation(() => createMockChain([]));
});

describe('formulario prellenado desde un compartir', () => {
    it('abre el deseo con lo que leyó la extracción', async () => {
        takePendingShareMock.mockReturnValue(sharePayload);
        requestProductDraftMock.mockResolvedValue({
            status: 'ok',
            draft: {
                title: 'Lámpara de pie',
                priceText: '89,99',
                imageUrl: 'https://tienda.example/img.jpg',
                currency: 'EUR',
            },
        });

        render(<WishListTab userId="user-1" />);

        await waitFor(() => expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Lámpara de pie'));
        expect(screen.getByPlaceholderText(QUERY.price)).toHaveValue('89,99');
        expect(screen.getByTestId('wish-link-input-0')).toHaveValue(sharePayload.url);
        expect(previewImage()).toBe('https://tienda.example/img.jpg');
        // La descripción de la página no es una nota: las notas las escribe el usuario.
        expect(screen.getByPlaceholderText(QUERY.notes)).toHaveValue('');
        expect(requestProductDraftMock).toHaveBeenCalledWith(sharePayload.url);
    });

    it('abre el formulario al instante, sin esperar a la red', async () => {
        takePendingShareMock.mockReturnValue(sharePayload);
        // Promesa que no se resuelve: es lo que pasa mientras el servidor lee la página.
        requestProductDraftMock.mockReturnValue(new Promise(() => {}));

        render(<WishListTab userId="user-1" />);

        // El enlace y el título del share ya están; el resto se completará cuando llegue.
        expect(screen.getByTestId('wish-link-input-0')).toHaveValue(sharePayload.url);
        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Producto de prueba');
        // El título lo puso el compartir, no una lectura: todavía no hay aviso (S15, R3-001).
        expect(screen.queryByText(/Rellenado a partir de/)).not.toBeInTheDocument();
    });

    it('si la extracción falla, el deseo se puede crear igual y se explica por qué', async () => {
        // S2 y S5: una tienda que bloquea no puede impedir crear el deseo. El enlace es el dato
        // que nunca se pierde, y el aviso evita que el usuario crea que la app no hizo nada.
        takePendingShareMock.mockReturnValue(sharePayload);
        requestProductDraftMock.mockResolvedValue({ status: 'unavailable', reason: 'dns-failed' });

        render(<WishListTab userId="user-1" />);

        expect(screen.getByTestId('wish-link-input-0')).toHaveValue(sharePayload.url);
        await waitFor(() => expect(screen.getByText(/no pudimos leer/i)).toBeInTheDocument());
        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Producto de prueba');
    });

    it('no pisa lo que el usuario escribió mientras la extracción viajaba', async () => {
        takePendingShareMock.mockReturnValue(sharePayload);
        let resolverExtraccion: (value: any) => void = () => {};
        requestProductDraftMock.mockReturnValue(
            new Promise((resolve) => {
                resolverExtraccion = resolve;
            }) as any,
        );

        render(<WishListTab userId="user-1" />);

        const titleInput = screen.getByPlaceholderText(QUERY.title);
        fireEvent.change(titleInput, { target: { value: 'Mi título' } });

        await act(async () => {
            resolverExtraccion({
                status: 'ok',
                draft: { title: 'Lámpara de pie', priceText: '89,99', imageUrl: null, notes: null },
            });
        });

        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Mi título');
        // El precio no lo tocó nadie, así que entra.
        expect(screen.getByPlaceholderText(QUERY.price)).toHaveValue('89,99');
    });

    it('la respuesta tardía no se cuela en el deseo que el usuario abrió después', async () => {
        // R3-001: la extracción tarda, y mientras tanto el usuario puede cerrar el deseo del
        // compartir y abrir **otro**. La respuesta pertenece al formulario que abrió el
        // compartir; aplicarla a este otro escribiría el producto compartido en un deseo que
        // estaba bien, y guardarlo persistiría datos que nadie pidió.
        takePendingShareMock.mockReturnValue(sharePayload);
        let resolverExtraccion: (value: any) => void = () => {};
        requestProductDraftMock.mockReturnValue(
            new Promise((resolve) => {
                resolverExtraccion = resolve;
            }) as any,
        );

        // El deseo propio: título y notas suyos, y ni precio ni foto. Justo los campos que la
        // extracción rellenaría sin preguntar si el formulario fuera el suyo.
        (supabase.from as any).mockImplementation((table: string) =>
            table === 'wishlist_items'
                ? createMockChain([
                      {
                          id: 'deseo-propio',
                          title: 'Auriculares viejos',
                          links: [],
                          image_url: null,
                          price_numeric: null,
                          notes: 'Notas propias',
                          priority: 'medium',
                          excluded_group_ids: [],
                      },
                  ])
                : createMockChain([]),
        );

        render(<WishListTab userId="user-1" />);

        // El compartir abrió su propio deseo con el borrador instantáneo.
        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Producto de prueba');
        const tarjeta = await screen.findByTestId('wishlist-card-deseo-propio');

        // Se cierra ese formulario y se abre el otro deseo.
        fireEvent.click(screen.getByLabelText('Cerrar formulario'));
        fireEvent.click(tarjeta);

        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Auriculares viejos');
        expect(screen.getByPlaceholderText(QUERY.notes)).toHaveValue('Notas propias');

        // Y ahora, tarde, llega la respuesta de la red.
        await act(async () => {
            resolverExtraccion({
                status: 'ok',
                draft: {
                    title: 'Lámpara de pie',
                    priceText: '89,99',
                    imageUrl: 'https://tienda.example/img.jpg',
                    notes: 'Una descripción',
                },
            });
        });

        // Este formulario sigue siendo el del deseo propio: nada del producto compartido.
        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Auriculares viejos');
        expect(screen.getByPlaceholderText(QUERY.notes)).toHaveValue('Notas propias');
        expect(screen.getByPlaceholderText(QUERY.price)).toHaveValue('');
        expect(previewImage()).toBe('');
    });

    it('sin compartir pendiente no abre nada ni llama a la extracción', async () => {
        takePendingShareMock.mockReturnValue(null);

        await act(async () => {
            render(<WishListTab userId="user-1" />);
        });

        expect(screen.queryByPlaceholderText(QUERY.title)).not.toBeInTheDocument();
        expect(requestProductDraftMock).not.toHaveBeenCalled();
    });

    it('un compartir sin enlace abre el formulario con el texto como título', async () => {
        takePendingShareMock.mockReturnValue({ ...sharePayload, url: null, title: '', text: 'Una lámpara' });

        render(<WishListTab userId="user-1" />);

        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Una lámpara');
        expect(screen.getByTestId('wish-link-input-0')).toHaveValue('');
        expect(requestProductDraftMock).not.toHaveBeenCalled();
    });

    it('mientras la lista todavía carga no afirma que esté vacía', async () => {
        // El formulario abierto durante la carga es un estado que este feature hace alcanzable:
        // antes, el «Cargando deseos…» tapaba todo hasta que la lista llegaba. Al dejarlo ver, la
        // lista de atrás no puede decir «Tu lista está vacía» —no lo sabe todavía— y menos con el
        // modal transparente del escritorio.
        takePendingShareMock.mockReturnValue(sharePayload);
        requestProductDraftMock.mockReturnValue(new Promise(() => {}));
        const neverResolving = createMockChain([]);
        neverResolving.then = () => new Promise(() => {});
        (supabase.from as any).mockImplementation(() => neverResolving);

        render(<WishListTab userId="user-1" />);

        expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Producto de prueba');
        expect(screen.queryByText('Tu lista está vacía')).not.toBeInTheDocument();
    });

    it('el compartir se consume una sola vez: volver a montar la pestaña no reabre el deseo', async () => {
        let pendiente: typeof sharePayload | null = sharePayload;
        takePendingShareMock.mockImplementation(() => {
            const actual = pendiente;
            pendiente = null;
            return actual;
        });
        requestProductDraftMock.mockResolvedValue({
            status: 'ok',
            draft: { title: 'Lámpara', priceText: null, imageUrl: null, currency: null },
        });

        const first = render(<WishListTab userId="user-1" />);
        await waitFor(() => expect(screen.getByPlaceholderText(QUERY.title)).toHaveValue('Lámpara'));
        first.unmount();

        render(<WishListTab userId="user-1" />);

        await waitFor(() => expect(takePendingShareMock).toHaveBeenCalledTimes(2));
        expect(screen.queryByPlaceholderText(QUERY.title)).not.toBeInTheDocument();
        expect(requestProductDraftMock).toHaveBeenCalledTimes(1);
    });
});

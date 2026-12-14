import React, { useEffect } from 'react';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { WishListTab } from '@/components/WishListTab';
import { supabase } from '@/lib/supabase';
import { savePendingDraft, takePendingDraft } from '@/lib/share-draft';
import { RECEIVED_ASK_AGAIN_ERROR, RECEIVED_MOVE_ERROR } from '@/lib/wishlist/received';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// El «+» navega en vez de abrir el modal, así que el push se controla desde el test.
const push = vi.fn();

/**
 * El foco de la pantalla, que el test tiene que poder disparar a mano.
 *
 * Volver de `/wishlist/add` **no** vuelve a montar la lista, así que «volver» solo se puede
 * probar si el doble de `useFocusEffect` deja emitir un foco: con un `useEffect` de montaje
 * (o con un no-op) «regresa el foco» y «montar» serían indistinguibles desde un test.
 */
const foco = vi.hoisted(() => {
    const oyentes = new Set<() => void>();
    return {
        oyentes,
        emitir: () => {
            Array.from(oyentes).forEach((oyente) => oyente());
        },
    };
});

// `vi.mock` se eleva por encima de los imports, así que el componente recibe estos dobles aunque
// el import esté arriba. El `push` se lee de forma diferida (al renderizar), no al registrar el
// mock.
vi.mock('expo-router', () => {
    /**
     * `useFocusEffect` de verdad: corre el callback al montar y **también** cada vez que la
     * pantalla recupera el foco, con la limpieza del callback anterior entre medias. Un no-op
     * aquí convertiría cualquier efecto de foco en nada.
     */
    function useFocusEffectEnfocado(callback: any) {
        useEffect(() => {
            let limpiar = callback();
            const alEnfocar = () => {
                if (typeof limpiar === 'function') limpiar();
                limpiar = callback();
            };
            foco.oyentes.add(alEnfocar);
            return () => {
                foco.oyentes.delete(alEnfocar);
                if (typeof limpiar === 'function') limpiar();
            };
        }, [callback]);
    }

    return {
        useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
        useLocalSearchParams: () => ({}),
        useGlobalSearchParams: () => ({}),
        Link: ({ children }: any) => children,
        useFocusEffect: useFocusEffectEnfocado,
        useSegments: () => [],
        usePathname: () => '/',
    };
});

// La tarjeta de Mi lista (05) se dobla: las pruebas del formulario solo necesitan poder pulsar
// una tarjeta para editar, y las del orden, leer el orden en que se pintan los títulos.
vi.mock('@/components/wishlist/MyWishCard', () => ({
    // El formulario (06) pinta los mismos corazones que la tarjeta: sin este export, montarlo
    // falla. Aquí sólo hace falta que exista.
    WishHearts: () => null,
    MyWishCard: ({
        item,
        onEdit,
        onOpen,
        onAlreadyHave,
    }: {
        item: any;
        onEdit?: (item: any) => void;
        onOpen?: (item: any) => void;
        onAlreadyHave?: (item: any) => void;
    }) =>
        onEdit || onAlreadyHave ? (
            <div data-testid={`wishlist-card-${item.id}`} onClick={() => onEdit?.(item)}>
                <span>{item.title}</span>
                <span>{item.price}</span>
                {/* Tocar la tarjeta abre el detalle propio (T5c). */}
                {onOpen ? (
                    <button
                        data-testid={`wish-open-${item.id}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            onOpen(item);
                        }}
                    />
                ) : null}
                {/* «Ya lo tengo» de la tarjeta (T9a2): mueve el deseo a Recibidos. */}
                {onAlreadyHave ? (
                    <button
                        data-testid={`wish-already-have-${item.id}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            onAlreadyHave(item);
                        }}
                    />
                ) : null}
            </div>
        ) : (
            // La vista previa del formulario de escritorio (06) es la tarjeta **sin** manejadores:
            // se distingue para que sus textos no compitan con los de la lista.
            <div data-testid="wish-preview">{item.title}</div>
        ),
}));

// El esqueleto y la barra lateral se montan de verdad (se prueban en sus propios ficheros): aquí
// lo único que se comprueba de la barra es que aparece solo en escritorio.

// Mock WishlistCard to simplify testing
vi.mock('@/components/WishlistCard', () => ({
    WishlistCard: ({ item, onClick, isOwner }: { item: any, onClick: (item: any) => void, isOwner: boolean }) => (
        <div data-testid="wishlist-card" onClick={() => onClick(item)}>
            <span>{item.title}</span>
            <span>{item.price}</span>
            {isOwner && <span>Owner</span>}
        </div>
    ),
    // Export mock enums/types if needed by the component
    Priority: { LOW: 'low', MEDIUM: 'medium', HIGH: 'high' }
}));

// Mocks handled globally in vitest.setup.ts

/** Un `eq` de una escritura del doble de la lista (T9a3 · R1). */
type FiltroDeEscritura = {
    operacion: 'update' | 'delete';
    columna: string;
    valor: unknown;
};

/** Lo que el doble de la lista apunta **aparte** de sus escrituras (T9a3 · R3-001, R1). */
interface OpcionesDelDoble {
    /** Los ids que la base todavía tiene: una escritura sobre otro devuelve 0 filas. */
    enLaBase?: readonly string[];
    filtros?: FiltroDeEscritura[];
    /** `total` sube con cada lectura de la lista. */
    lecturas?: { total: number };
}

describe('WishListTab', () => {
    const userId = 'user-123';

    const createMockChain = (data: any = [], error: any = null) => {
        const chain: any = {
            select: vi.fn().mockReturnThis(),
            insert: vi.fn().mockReturnThis(),
            update: vi.fn().mockReturnThis(),
            delete: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnThis(),
            single: vi.fn().mockImplementation(() => Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error })),
            maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error })),
            then(resolve: any) {
                return Promise.resolve({ data, error }).then(resolve)
            }
        };
        chain.select.mockReturnValue(chain);
        chain.insert.mockReturnValue(chain);
        chain.update.mockReturnValue(chain);
        chain.delete.mockReturnValue(chain);
        return chain;
    };

    /**
     * La lista con las filas dadas y las **escrituras** apuntadas: lo que «Ya lo tengo», «Volver a
     * pedirlo» y «Borrar» mandan de verdad a `wishlist_items` (T9a2 · S23, S24). Las lecturas
     * siguen devolviendo `filas`; las escrituras resuelven `{ data, error }`.
     *
     * Una escritura devuelve las filas que la base **todavía tiene** —`opciones.enLaBase`, por
     * defecto los ids de `filas`— que además pasen su `eq('id', …)`, como un `update … returning` de
     * verdad (T9a3 · R3-001): así un deseo borrado en otra pestaña, o una escritura que la RLS
     * rechaza en silencio, devuelve 0 filas. Los `eq` se apuntan en `opciones.filtros` y las
     * lecturas se cuentan en `opciones.lecturas`, para no cambiar la forma de `escrituras`, que las
     * pruebas comparan con `toEqual`.
     */
    const filasPropias = (
        filas: any[],
        errorDeEscritura: any = null,
        opciones: OpcionesDelDoble = {},
    ) => {
        const escrituras: { operacion: 'update' | 'delete'; payload?: any }[] = [];
        const enLaBase = opciones.enLaBase ?? filas.map((fila) => String(fila.id));

        (supabase.from as any).mockImplementation((tabla: string) => {
            if (tabla !== 'wishlist_items') return createMockChain([]);

            /** Las filas que devuelve una escritura: la que su `eq('id')` pide, si sigue ahí. */
            const filasEscritas = (filtros: FiltroDeEscritura[]) => {
                const id = filtros.find((filtro) => filtro.columna === 'id')?.valor;
                return enLaBase.includes(String(id)) ? [{ id }] : [];
            };

            const escritura = (operacion: 'update' | 'delete') => {
                const filtros: FiltroDeEscritura[] = [];
                const cadena: any = {
                    eq: (columna: string, valor: unknown) => {
                        const filtro = { operacion, columna, valor };
                        filtros.push(filtro);
                        opciones.filtros?.push(filtro);
                        return cadena;
                    },
                    select: () => cadena,
                    then: (resolve: any) =>
                        Promise.resolve(
                            errorDeEscritura
                                ? { data: null, error: errorDeEscritura }
                                : { data: filasEscritas(filtros), error: null },
                        ).then(resolve),
                };
                return cadena;
            };

            const cadena: any = {
                select: () => cadena,
                order: () => cadena,
                insert: () => cadena,
                eq: () => cadena,
                update: (payload: any) => {
                    escrituras.push({ operacion: 'update', payload });
                    return escritura('update');
                },
                delete: () => {
                    escrituras.push({ operacion: 'delete' });
                    return escritura('delete');
                },
                then: (resolve: any) => {
                    if (opciones.lecturas) opciones.lecturas.total += 1;
                    return Promise.resolve({ data: filas, error: null }).then(resolve);
                },
            };

            return cadena;
        });

        return escrituras;
    };

    beforeEach(() => {
        vi.clearAllMocks();
        // El borrador pendiente vive en `sessionStorage` (el del setup), que no se limpia solo.
        sessionStorage.clear();
        // Los oyentes de foco del test anterior, si alguno quedó, no tienen a quién avisar.
        foco.oyentes.clear();

        // Default success for fetches
        (supabase.from as any).mockImplementation((table: string) => {
            if (table === 'wishlist_items') {
                return createMockChain([
                    { id: '1', title: 'Item 1', price_numeric: 10, priority: 'medium' },
                    { id: '2', title: 'Item 2', price_numeric: 20, priority: 'high' }
                ]);
            }
            return createMockChain([]);
        });

        (supabase.storage.from as any).mockReturnValue({
            upload: vi.fn().mockResolvedValue({ data: { path: 'test.png' }, error: null }),
            getPublicUrl: vi.fn().mockReturnValue({ data: { publicUrl: 'http://example.com/test.png' } })
        });
    });

    it('renders empty state when no items', async () => {
        // La lista vacía, y también las demás consultas de la pantalla (los grupos).
        (supabase.from as any).mockImplementation(() => createMockChain([]));

        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        await waitFor(() => {
            expect(screen.getByText('Tu lista está vacía')).toBeInTheDocument();
            expect(screen.getByTestId('wishlist-empty-icon')).toBeInTheDocument();
        });

        // El vacío del artboard no repite la acción principal: solo hay un «Añadir un deseo».
        expect(screen.getAllByLabelText('Añadir un deseo')).toHaveLength(1);
        expect(
            screen.getByText('Apunta lo primero que te gustaría recibir: así tu familia acertará.'),
        ).toBeInTheDocument();
    });

    it('fetches and displays items', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        await waitFor(() => {
            expect(screen.getByText('Mi lista')).toBeInTheDocument();
            expect(screen.getByTestId('wishlist-card-1')).toBeInTheDocument();
            expect(screen.getByText('Item 2')).toBeInTheDocument();
            expect(screen.getAllByTestId(/^wishlist-card-/)).toHaveLength(2);
        });

        // La cabecera cuenta los deseos y dice quién los ve.
        expect(screen.getByTestId('wishlist-subtitle')).toHaveTextContent(
            '2 deseos · aún no estás en ningún grupo',
        );
    });

    it('«Añadir un deseo» lleva a la pantalla del enlace en vez de abrir el formulario', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        fireEvent.click(screen.getByLabelText('Añadir un deseo'));

        // El formulario no se abre acá: la pantalla del enlace decide **si hay enlace** y qué se
        // pudo leer antes de abrirlo.
        expect(push).toHaveBeenCalledWith('/wishlist/add');
        expect(screen.queryByPlaceholderText('¿Qué te gustaría?')).not.toBeInTheDocument();
    });

    it('mientras carga pinta el esqueleto de la lista y no afirma que esté vacía', async () => {
        // Una consulta que no responde: es el único estado en el que se ve el esqueleto.
        const pendiente: any = {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnThis(),
            then: () => new Promise(() => {}),
        };
        (supabase.from as any).mockImplementation((tabla: string) =>
            tabla === 'wishlist_items' ? pendiente : createMockChain([]),
        );

        render(<WishListTab userId={userId} />);

        expect(screen.getByTestId('wishlist-loading')).toBeInTheDocument();
        // Un solo anuncio, y oculto: los bloques son decorativos.
        expect(screen.getByRole('status')).toHaveTextContent('Cargando tu lista');
        expect(screen.queryByText('Tu lista está vacía')).not.toBeInTheDocument();
    });

    it('adds a new wish successfully', async () => {
        // El formulario se abre desde un borrador pendiente, que es como lo deja la pantalla del
        // enlace. Se escribe con el módulo real (`savePendingDraft`), sin doblarlo.
        savePendingDraft({ title: 'Borrador inicial', links: ['https://tienda.example/p/1'] });

        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        // El borrador abre el formulario con lo que traía.
        expect(screen.getByPlaceholderText('¿Qué te gustaría?')).toHaveValue('Borrador inicial');

        // Fill form
        fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), { target: { value: 'New Wish' } });
        fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '50' } });

        // Setup mock for insert
        const chain = createMockChain();
        chain.single = vi.fn().mockResolvedValue({ data: { id: '3', title: 'New Wish', price_numeric: 50, priority: 'medium' }, error: null });
        vi.mocked(supabase.from).mockReturnValueOnce(chain as any);

        // Save
        const saveButton = screen.getByRole('button', { name: 'Guardar deseo' });
        await act(async () => {
            fireEvent.click(saveButton);
        });

        // La tarjeta nueva está en la lista (la vista previa del formulario, ya cerrado, sigue
        // montada en jsdom hasta que termina su animación de salida: se busca la de la lista).
        expect(screen.getByTestId('wishlist-card-3')).toHaveTextContent('New Wish');
    });

    it('un borrador vacío abre el formulario vacío, como el «+» de antes', async () => {
        // `{}` es lo que deja «No tengo enlace»: es un borrador válido, no «no hay nada», y el
        // formulario tiene que abrirse igual que siempre.
        savePendingDraft({});

        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        expect(screen.getByText('Nuevo deseo')).toBeInTheDocument();
        expect(screen.getByPlaceholderText('¿Qué te gustaría?')).toHaveValue('');
        expect(screen.getByTestId('wish-link-input-0')).toHaveValue('');
    });

    it('al volver a una lista ya montada se consume el borrador que dejó la pantalla del enlace', async () => {
        // Ir a `/wishlist/add` y volver **no** vuelve a montar la lista: si el borrador solo se
        // leyera al montar, el deseo que esa pantalla acaba de preparar se quedaría sin abrir.
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        expect(screen.queryByPlaceholderText('¿Qué te gustaría?')).not.toBeInTheDocument();

        // Es lo que deja `/wishlist/add` justo antes de volver.
        savePendingDraft({ title: 'Vuelto del enlace', links: ['https://tienda.example/p/2'] });

        await act(async () => {
            foco.emitir();
        });

        expect(screen.getByPlaceholderText('¿Qué te gustaría?')).toHaveValue('Vuelto del enlace');
        expect(screen.getByTestId('wish-link-input-0')).toHaveValue('https://tienda.example/p/2');
        // Se consume una sola vez: un segundo foco sin borrador no vuelve a abrir nada.
        expect(takePendingDraft()).toBeNull();
    });

    it('edits a wish successfully', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        // Click on "Item 1" card
        fireEvent.click(screen.getByText('Item 1'));

        expect(screen.getByText('Editar deseo')).toBeInTheDocument();
        const titleInput = screen.getByDisplayValue('Item 1');

        fireEvent.change(titleInput, { target: { value: 'Item 1 Updated' } });

        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        });

        expect(screen.getByTestId('wishlist-card-1')).toHaveTextContent('Item 1 Updated');
    });

    it('deletes a wish successfully', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        // Click to edit
        fireEvent.click(screen.getByText('Item 1'));

        // Click delete button in form («Borrar este deseo», sólo al editar)
        const deleteBtn = screen.getByLabelText('Borrar este deseo');

        await act(async () => {
            fireEvent.click(deleteBtn);
        });

        // Verify ConfirmModal appears
        expect(screen.getByText('¿Borrar «Item 1» para siempre?')).toBeInTheDocument();
        expect(screen.getByText('Se quitará de tu lista y dejarán de verlo tus grupos.')).toBeInTheDocument();
        expect(screen.getByText('No se puede deshacer.')).toBeInTheDocument();

        // Click confirm in modal
        const confirmBtn = screen.getByRole('button', { name: 'Borrar' });
        await act(async () => {
            fireEvent.click(confirmBtn);
        });

        // Verify item is gone de la lista
        expect(screen.queryByTestId('wishlist-card-1')).not.toBeInTheDocument();

        // El borrado va contra wishlist_items y no inserta aviso: lo hace el trigger de la base.
        expect(vi.mocked(supabase.from)).toHaveBeenCalledWith('wishlist_items');
        expect(vi.mocked(supabase.from).mock.calls.map(([table]) => table)).not.toContain('notifications');
    });

    it('tocar la tarjeta abre el detalle propio, sin reservas (T5c)', async () => {
        // El estado de reserva se lee por el RPC, no sólo por la tabla: se vigilan los dos caminos.
        const rpc = vi.fn().mockResolvedValue({ data: [], error: null });
        (supabase as any).rpc = rpc;
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        fireEvent.click(screen.getByTestId('wish-open-1'));

        expect(screen.getByTestId('wish-detail-modal')).toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-title')).toHaveTextContent('Item 1');
        expect(screen.getByTestId('wish-detail-surprise')).toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-visibility')).toHaveTextContent('Aún no estás en ningún grupo');
        expect(screen.queryByTestId('wish-detail-reservation')).not.toBeInTheDocument();
        expect(vi.mocked(supabase.from).mock.calls.map(([table]) => table)).not.toContain('wishlist_reservations');
        expect(rpc.mock.calls.map(([nombre]) => nombre)).not.toContain('get_wishlist_reservation_states');
    });

    it('«Editar» desde el detalle lo cierra y abre el formulario de ese deseo (T5c)', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        fireEvent.click(screen.getByTestId('wish-open-1'));
        fireEvent.click(screen.getByTestId('wish-detail-edit'));

        expect(screen.queryByTestId('wish-detail-modal')).not.toBeInTheDocument();
        expect(screen.getByDisplayValue('Item 1')).toBeInTheDocument();
    });

    it('«Ya lo tengo» desde el detalle lo cierra y lo mueve a Recibidos (T5c, T9a2)', async () => {
        const escrituras = filasPropias([
            { id: '1', title: 'Item 1', price_numeric: 10, priority: 'medium', received_at: null },
        ]);

        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        fireEvent.click(screen.getByTestId('wish-open-1'));
        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-detail-already-have'));
        });

        // Sin confirmación: el deseo no se borra, se mueve (S23, S24).
        expect(screen.queryByTestId('wish-detail-modal')).not.toBeInTheDocument();
        expect(screen.queryByText('¿Borrar «Item 1» para siempre?')).not.toBeInTheDocument();
        expect(escrituras).toEqual([
            { operacion: 'update', payload: { received_at: expect.any(String) } },
        ]);
        expect(screen.queryByTestId('wishlist-card-1')).not.toBeInTheDocument();
        expect(await screen.findByText('«Item 1» se ha movido a Recibidos.')).toBeInTheDocument();
    });

    it('cancelar la confirmación deja el deseo donde estaba', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        fireEvent.click(screen.getByText('Item 1'));
        await act(async () => {
            fireEvent.click(screen.getByLabelText('Borrar este deseo'));
        });

        // El «Cancelar» de la confirmación, acotado a la hoja: el del formulario (que sigue
        // montado en jsdom mientras dura su animación de salida) se llama igual.
        await act(async () => {
            fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
        });

        expect(screen.getByTestId('wishlist-card-1')).toBeInTheDocument();
    });

    it('ordena por «Más ilusión» y deja cambiar el orden', async () => {
        (supabase.from as any).mockImplementation((table: string) => {
            if (table === 'wishlist_items') {
                return createMockChain([
                    { id: '1', title: 'A', priority: 'low', price_numeric: 12, created_at: '2026-11-03T10:00:00Z' },
                    { id: '2', title: 'B', priority: 'high', price_numeric: 30, created_at: '2026-11-01T10:00:00Z' },
                    { id: '3', title: 'C', priority: 'medium', price_numeric: 5, created_at: '2026-11-02T10:00:00Z' },
                ]);
            }
            return createMockChain([]);
        });

        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        const orden = () =>
            screen
                .getAllByTestId(/^wishlist-card-/)
                .map((tarjeta) => (tarjeta.textContent ?? '').replace(/\d+/g, ''));

        // Por defecto, «Más ilusión»: Alta > Media > Baja.
        await waitFor(() => expect(orden()).toEqual(['B', 'C', 'A']));
        expect(screen.getByTestId('wishlist-sort')).toHaveAttribute(
            'aria-label',
            'Ordenar los deseos: Ordenar: Más ilusión primero',
        );

        fireEvent.click(screen.getByTestId('wishlist-sort'));
        fireEvent.click(screen.getByTestId('wishlist-sort-option-recientes'));

        // Lo último creado, primero.
        await waitFor(() => expect(orden()).toEqual(['A', 'C', 'B']));

        fireEvent.click(screen.getByTestId('wishlist-sort'));
        fireEvent.click(screen.getByTestId('wishlist-sort-option-precio'));

        // De menor a mayor precio: 5, 12 y 30.
        await waitFor(() => expect(orden()).toEqual(['C', 'A', 'B']));
    });

    it('en escritorio monta la barra lateral «Quién ve tu lista»', async () => {
        await act(async () => {
            render(<WishListTab userId={userId} />);
        });

        // jsdom mide 1024 px de ancho: la pantalla está en su forma de escritorio.
        expect(screen.getByTestId('wishlist-sidebar')).toBeInTheDocument();
        expect(screen.getByText('Quién ve tu lista')).toBeInTheDocument();
        expect(screen.getByText('Tus tallas y gustos')).toBeInTheDocument();
    });

    it('en móvil no monta la barra lateral', async () => {
        const descriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
        Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true, writable: true });

        try {
            await act(async () => {
                render(<WishListTab userId={userId} />);
            });

            expect(screen.queryByTestId('wishlist-sidebar')).not.toBeInTheDocument();
            // Y la pista del enlace, que en escritorio no se pinta.
            expect(
                screen.getByText('Pega el enlace de la tienda o escríbelo tú'),
            ).toBeInTheDocument();
        } finally {
            if (descriptor) Object.defineProperty(window, 'innerWidth', descriptor);
        }
    });

    describe('la moneda del precio (T7)', () => {
        const cadenaDelGuardado = (fila: Record<string, unknown>) => {
            const chain = createMockChain();
            chain.single = vi.fn().mockResolvedValue({ data: fila, error: null });
            vi.mocked(supabase.from).mockReturnValueOnce(chain as any);
            return chain;
        };

        it('con precio y sin elegir moneda guarda EUR, que es el valor por defecto', async () => {
            savePendingDraft({});
            await act(async () => {
                render(<WishListTab userId={userId} />);
            });

            fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), { target: { value: 'Regalo' } });
            fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '50' } });

            const chain = cadenaDelGuardado({ id: '9', title: 'Regalo', price_numeric: 50, currency: 'EUR', priority: 'medium' });
            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
            });

            expect(chain.insert.mock.calls[0][0]).toMatchObject({ price_numeric: 50, currency: 'EUR' });
        });

        it('guarda la moneda que elige el usuario en el selector', async () => {
            savePendingDraft({});
            await act(async () => {
                render(<WishListTab userId={userId} />);
            });

            fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), { target: { value: 'Regalo' } });
            fireEvent.change(screen.getByPlaceholderText('0,00'), { target: { value: '50' } });
            // El selector de moneda es el mismo control que el del perfil (`ProfileSelect`).
            fireEvent.click(screen.getByTestId('wish-currency'));
            await act(async () => {
                fireEvent.click(screen.getByTestId('wish-currency-option-USD'));
            });

            const chain = cadenaDelGuardado({ id: '9', title: 'Regalo', price_numeric: 50, currency: 'USD', priority: 'medium' });
            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
            });

            expect(chain.insert.mock.calls[0][0]).toMatchObject({ currency: 'USD' });
        });

        it('sin precio guarda la moneda del selector, que arranca en EUR (S15, A2)', async () => {
            savePendingDraft({});
            await act(async () => {
                render(<WishListTab userId={userId} />);
            });

            fireEvent.change(screen.getByPlaceholderText('¿Qué te gustaría?'), { target: { value: 'Solo titulo' } });

            const chain = cadenaDelGuardado({ id: '10', title: 'Solo titulo', priority: 'medium' });
            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: 'Guardar deseo' }));
            });

            expect(chain.insert.mock.calls[0][0]).toMatchObject({ price_numeric: null, currency: 'EUR' });
        });

        it('el selector arranca en EUR al abrir un deseo nuevo', async () => {
            savePendingDraft({});
            await act(async () => {
                render(<WishListTab userId={userId} />);
            });

            expect(screen.getByTestId('wish-currency')).toHaveAttribute('aria-label', 'Moneda: € EUR');
        });
    });

    /**
     * Recibidos (T9a2 · artboard 05 · S23, S24).
     *
     * Un deseo **pendiente** es el que tiene `received_at` vacío; uno **recibido**, el que lo tiene
     * puesto. El segmentado no es un filtro de vista: lo que no está en Pendientes no cuenta en el
     * subtítulo, no se ordena y no se pinta con la tarjeta de los pendientes.
     */
    describe('Recibidos (T9a2 · S23, S24)', () => {
        const PENDIENTE = {
            id: '1',
            title: 'Pendiente',
            price_numeric: 10,
            priority: 'medium',
            received_at: null,
        };
        const RECIBIDO = {
            id: '2',
            title: 'Recibido',
            price_numeric: 20,
            priority: 'high',
            received_at: new Date(2026, 10, 26, 10, 0).toISOString(),
        };

        async function abrir(
            filas: any[] = [PENDIENTE, RECIBIDO],
            errorDeEscritura: any = null,
            opciones: OpcionesDelDoble = {},
        ) {
            const escrituras = filasPropias(filas, errorDeEscritura, opciones);
            await act(async () => {
                render(<WishListTab userId={userId} />);
            });
            return escrituras;
        }

        /** El segmentado, por su nombre accesible (el del artboard). */
        const segmentado = () => screen.getByRole('tablist', { name: 'Deseos pendientes o recibidos' });

        it('el segmentado cuenta los dos lados y abre en Pendientes (regla 1)', async () => {
            await abrir();

            expect(segmentado()).toBeInTheDocument();
            expect(screen.getByRole('tab', { name: 'Pendientes · 1' })).toHaveAttribute(
                'aria-selected',
                'true',
            );
            expect(screen.getByRole('tab', { name: 'Recibidos · 1' })).toHaveAttribute(
                'aria-selected',
                'false',
            );

            // Pendientes es la vista por defecto: el recibido no se pinta con la tarjeta propia.
            expect(screen.getByTestId('wishlist-card-1')).toBeInTheDocument();
            expect(screen.queryByTestId('wishlist-card-2')).not.toBeInTheDocument();
            expect(screen.queryByTestId('wish-received-2')).not.toBeInTheDocument();

            // Y la cabecera cuenta sólo lo pendiente.
            expect(screen.getByTestId('wishlist-subtitle')).toHaveTextContent(
                '1 deseo · aún no estás en ningún grupo',
            );
        });

        it('Recibidos enseña su intro, la fecha en español y las dos acciones (regla 3)', async () => {
            await abrir();

            fireEvent.click(screen.getByRole('tab', { name: 'Recibidos · 1' }));

            expect(
                screen.getByText('Aquí guardamos lo que ya tienes. Tus grupos ya no lo ven.'),
            ).toBeInTheDocument();
            expect(screen.getByText('Recibido')).toBeInTheDocument();
            expect(screen.getByText(/^Recibido el \d+ de [a-z]+/)).toBeInTheDocument();
            expect(screen.getByLabelText('Vuelve a Pendientes con su precio, su nota y su enlace.')).toBeInTheDocument();
            expect(screen.getByLabelText('Borrar para siempre: Recibido')).toBeInTheDocument();
            // La fila de Recibidos no es la tarjeta de los pendientes: no lleva «Editar».
            expect(screen.queryByTestId('wishlist-card-2')).not.toBeInTheDocument();
            expect(screen.queryByTestId('wishlist-sort')).not.toBeInTheDocument();
        });

        it('«Ya lo tengo» mueve el deseo, sin confirmar, con «Deshacer» (regla 2)', async () => {
            const escrituras = await abrir();

            await act(async () => {
                fireEvent.click(screen.getByTestId('wish-already-have-1'));
            });

            // No borra: escribe la fecha de recepción en la misma fila.
            expect(escrituras).toEqual([
                { operacion: 'update', payload: { received_at: expect.any(String) } },
            ]);
            expect(screen.queryByText(/¿Borrar «Pendiente» para siempre\?/)).not.toBeInTheDocument();
            expect(screen.queryByTestId('wishlist-card-1')).not.toBeInTheDocument();

            // El aviso dice el título y ofrece deshacerlo.
            expect(await screen.findByText('«Pendiente» se ha movido a Recibidos.')).toBeInTheDocument();
            const deshacer = screen.getByRole('button', { name: 'Deshacer' });

            await act(async () => {
                fireEvent.click(deshacer);
            });

            // Deshacer limpia la fecha: vuelve a Pendientes y su cuenta lo dice.
            expect(escrituras[1]).toEqual({ operacion: 'update', payload: { received_at: null } });
            expect(screen.getByTestId('wishlist-card-1')).toBeInTheDocument();
            expect(screen.getByTestId('wishlist-subtitle')).toHaveTextContent(
                '1 deseo · aún no estás en ningún grupo',
            );
        });

        it('si la base rechaza «Ya lo tengo», el deseo se queda y se dice (regla 2)', async () => {
            await abrir([PENDIENTE], { message: 'la base dijo que no' });

            await act(async () => {
                fireEvent.click(screen.getByTestId('wish-already-have-1'));
            });

            // Sigue en Pendientes y la cuenta no cambia.
            expect(screen.getByTestId('wishlist-card-1')).toBeInTheDocument();
            expect(screen.getByTestId('wishlist-subtitle')).toHaveTextContent(
                '1 deseo · aún no estás en ningún grupo',
            );
            // Y no se calla: el error lo dice.
            expect(await screen.findByText(/No se pudo mover .* a Recibidos/)).toBeInTheDocument();
        });

        it('«Volver a pedirlo» limpia la fecha de la misma fila (regla 3)', async () => {
            const escrituras = await abrir();
            fireEvent.click(screen.getByRole('tab', { name: 'Recibidos · 1' }));

            await act(async () => {
                fireEvent.click(
                    screen.getByLabelText('Vuelve a Pendientes con su precio, su nota y su enlace.'),
                );
            });

            expect(escrituras).toEqual([{ operacion: 'update', payload: { received_at: null } }]);
            expect(screen.queryByTestId('wish-received-2')).not.toBeInTheDocument();

            // Vuelve a Pendientes con sus datos, no como un deseo nuevo.
            fireEvent.click(screen.getByRole('tab', { name: 'Pendientes · 2' }));
            expect(screen.getByTestId('wishlist-card-2')).toBeInTheDocument();
        });

        /**
         * R3-001 y R1-RECEIVED-UPDATE-RLS-RELIANCE (T9a3): las dos escrituras de `received_at`
         * filtran por `id` **y** por `user_id` y piden `.select('id')`. Una escritura que la base no
         * confirma con una fila —el deseo se borró en otra pestaña, o la RLS la rechaza sin error—
         * es un fallo: brindis de error, el deseo no se mueve y la lista se vuelve a leer, porque lo
         * que la pantalla creía ya no es lo que hay.
         */
        it('«Ya lo tengo» sobre un deseo que la base ya no tiene no lo mueve, lo dice y relee (R3-001, R1)', async () => {
            const filtros: FiltroDeEscritura[] = [];
            const lecturas = { total: 0 };
            const escrituras = await abrir([PENDIENTE], null, { enLaBase: [], filtros, lecturas });
            expect(lecturas.total).toBe(1);

            await act(async () => {
                fireEvent.click(screen.getByTestId('wish-already-have-1'));
            });

            // La fila es suya: las dos condiciones, en la misma escritura.
            expect(filtros).toEqual([
                { operacion: 'update', columna: 'id', valor: '1' },
                { operacion: 'update', columna: 'user_id', valor: userId },
            ]);
            expect(escrituras).toEqual([
                { operacion: 'update', payload: { received_at: expect.any(String) } },
            ]);

            // No hay brindis de éxito: la escritura no ocurrió.
            expect(await screen.findByText(RECEIVED_MOVE_ERROR)).toBeInTheDocument();
            expect(
                screen.queryByText('«Pendiente» se ha movido a Recibidos.'),
            ).not.toBeInTheDocument();
            // Sigue en Pendientes y sin «Deshacer» que ofrecer.
            expect(screen.getByTestId('wishlist-card-1')).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeInTheDocument();
            // Y la lista se ha vuelto a leer, que es lo único que puede decir qué hay ahora.
            expect(lecturas.total).toBe(2);
        });

        it('«Volver a pedirlo» sobre un deseo que la base ya no tiene tampoco lo mueve (R3-001, R1)', async () => {
            const filtros: FiltroDeEscritura[] = [];
            const lecturas = { total: 0 };
            await abrir([RECIBIDO], null, { enLaBase: [], filtros, lecturas });
            fireEvent.click(screen.getByRole('tab', { name: 'Recibidos · 1' }));

            await act(async () => {
                fireEvent.click(
                    screen.getByLabelText('Vuelve a Pendientes con su precio, su nota y su enlace.'),
                );
            });

            expect(filtros).toEqual([
                { operacion: 'update', columna: 'id', valor: '2' },
                { operacion: 'update', columna: 'user_id', valor: userId },
            ]);
            // Su frase, no la del «Deshacer»: es la puerta que se pulsó.
            expect(await screen.findByText(RECEIVED_ASK_AGAIN_ERROR)).toBeInTheDocument();
            // Sigue en Recibidos y la lista se ha vuelto a leer.
            expect(screen.getByTestId('wish-received-2')).toBeInTheDocument();
            expect(lecturas.total).toBe(2);
        });

        it('«Borrar» desde Recibidos pide la confirmación de T4a y borra (regla 3)', async () => {
            const escrituras = await abrir();
            fireEvent.click(screen.getByRole('tab', { name: 'Recibidos · 1' }));

            fireEvent.click(screen.getByLabelText('Borrar para siempre: Recibido'));

            expect(screen.getByText('¿Borrar «Recibido» para siempre?')).toBeInTheDocument();
            expect(
                screen.getByText('Se quitará de tu lista y dejarán de verlo tus grupos.'),
            ).toBeInTheDocument();
            expect(screen.getByText('No se puede deshacer.')).toBeInTheDocument();

            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: 'Borrar' }));
            });

            expect(escrituras).toEqual([{ operacion: 'delete' }]);
            expect(screen.queryByTestId('wish-received-2')).not.toBeInTheDocument();
        });

        it('el vacío de Recibidos es su frase, sin cuerpo ni botón (regla 3)', async () => {
            await abrir([PENDIENTE]);

            fireEvent.click(screen.getByRole('tab', { name: 'Recibidos · 0' }));

            expect(
                screen.getByText('Todavía no has marcado nada como recibido.'),
            ).toBeInTheDocument();
            // Sin cuerpo y sin botón: la única acción de añadir sigue siendo la de la cabecera.
            expect(screen.queryByText('Tu lista está vacía')).not.toBeInTheDocument();
            expect(screen.getAllByLabelText('Añadir un deseo')).toHaveLength(1);
        });

        it('el vacío de Pendientes sigue siendo el de siempre con Recibidos lleno', async () => {
            await abrir([RECIBIDO]);

            expect(screen.getByText('Tu lista está vacía')).toBeInTheDocument();
            expect(
                screen.getByText('Apunta lo primero que te gustaría recibir: así tu familia acertará.'),
            ).toBeInTheDocument();
            expect(screen.getByRole('tab', { name: 'Recibidos · 1' })).toBeInTheDocument();
        });
    });
});

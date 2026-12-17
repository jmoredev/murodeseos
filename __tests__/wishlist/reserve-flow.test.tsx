import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserWishlistPage from '@/app/wishlist/[id]/index';
import { supabase } from '@/lib/supabase';

/**
 * Reservar con palabras y confirmación (08 · P1–P4, T5b · S4, S7, S16).
 *
 * Lo que se fija aquí, por la interfaz y por las llamadas a Supabase —nunca por el estado interno—:
 *
 * 1. Reservar **pide confirmación** en los dos sitios que lo ofrecen: la tarjeta de la lista y la
 *    barra fija del detalle (decisión del propietario en S16). Cancelar la hoja **no inserta**.
 * 2. Dejar de reservarlo **no** pide confirmación y borra la reserva propia.
 * 3. La **carrera** de dos reservas (`23505`, la clave primaria de `wishlist_reservations.item_id`)
 *    deja el deseo como *reservado por otra persona* y lo dice con la verdad; no se reintenta.
 * 4. El estado de reserva se lee **sólo** por el RPC `get_wishlist_reservation_states`: ninguna
 *    consulta nueva a `wishlist_reservations`, y de ella nunca sale quién reservó.
 */

let mockParams: Record<string, string> = {};

vi.mock('expo-router', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
    useLocalSearchParams: () => mockParams,
    useGlobalSearchParams: () => mockParams,
    Link: ({ children }: any) => children,
    useFocusEffect: (cb: any) => React.useEffect(cb, [cb]),
    useSegments: () => [],
    usePathname: () => '/wishlist/u-2',
}));

const DESEO = {
    id: 'i-1',
    title: 'Cafetera',
    links: [],
    image_url: null,
    price_numeric: 25,
    currency: 'EUR',
    notes: null,
    priority: 'high',
    excluded_group_ids: [],
};

/** Las dos escrituras de la reserva, para afirmar qué se pide y cuántas veces. */
const insertar = vi.fn();
const borrar = vi.fn();
/** Las tablas que se consultan con `select`: ninguna debe ser `wishlist_reservations`. */
const tablasLeidas: string[] = [];
/**
 * Lo que devuelve la lista del amigo. Es una variable y no una constante porque un deseo que su
 * dueño marca recibido **deja de estar** en la siguiente lectura (T9a2 · S24).
 */
let filasDelDueno: Record<string, unknown>[] = [DESEO];

const rpc = vi.fn();

function cadenas(reservaPropia: boolean) {
    vi.mocked(supabase.from).mockImplementation((tabla: string) => {
        if (tabla === 'wishlist_reservations') {
            const cadena: any = {
                insert: insertar,
                delete: () => cadena,
                select: () => {
                    tablasLeidas.push(tabla);
                    return cadena;
                },
                eq: () => cadena,
                maybeSingle: borrar,
            };
            return cadena;
        }

        const filas = tabla === 'wishlist_items' ? filasDelDueno : [];
        if (tabla !== 'profiles') tablasLeidas.push(tabla);

        const cadena: any = {
            select: vi.fn().mockImplementation(() => cadena),
            insert: vi.fn().mockImplementation(() => cadena),
            delete: vi.fn().mockImplementation(() => cadena),
            update: vi.fn().mockImplementation(() => cadena),
            eq: vi.fn().mockImplementation(() => cadena),
            order: vi.fn().mockImplementation(() => cadena),
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
            maybeSingle: vi
                .fn()
                .mockResolvedValue({ data: tabla === 'profiles' ? { display_name: 'Ana' } : null, error: null }),
            then: (resolve: any) => Promise.resolve({ data: filas, error: null }).then(resolve),
        };
        return cadena;
    });

    rpc.mockResolvedValue({
        data: reservaPropia ? [{ item_id: DESEO.id, reserved_by_me: true }] : [],
        error: null,
    });
    (supabase as any).rpc = rpc;
}

async function abrirLista() {
    render(<UserWishlistPage />);
    const tarjeta = await screen.findByTestId(`wishlist-card-${DESEO.id}`, {}, { timeout: 4000 });
    return tarjeta;
}

async function abrirDetalle(tarjeta: HTMLElement) {
    fireEvent.click(within(tarjeta).getByText(DESEO.title));
    await screen.findByTestId('wish-detail-modal');
}

beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { id: 'u-2', name: 'Ana' };
    tablasLeidas.length = 0;
    filasDelDueno = [DESEO];

    insertar.mockResolvedValue({ error: null });
    borrar.mockResolvedValue({ data: { item_id: DESEO.id }, error: null });

    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'u-1' } }, error: null } as any);
    (supabase as any).channel = vi.fn(() => {
        const ch: any = { on: () => ch, subscribe: () => ch, unsubscribe: () => ch };
        return ch;
    });
    (supabase as any).removeChannel = vi.fn();

    cadenas(false);
});

describe('reservar pide confirmación (08 · P2)', () => {
    it('desde la tarjeta: la hoja «¿Lo regalas tú?» sale antes de insertar', async () => {
        const tarjeta = await abrirLista();

        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));

        expect(await screen.findByTestId('reserve-sheet')).toBeInTheDocument();
        expect(screen.getByText('¿Lo regalas tú?')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();

        // Cancelar la hoja no reserva nada y deja el deseo como estaba.
        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));

        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        expect(insertar).not.toHaveBeenCalled();
        expect(within(tarjeta).getByTestId('wish-reserve-button')).toBeInTheDocument();
    });

    it('desde la barra del detalle: también confirma, y al confirmar inserta una sola vez', async () => {
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        expect(await screen.findByTestId('reserve-sheet')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();

        await act(async () => {
            fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        });

        expect(insertar).toHaveBeenCalledTimes(1);
        expect(insertar).toHaveBeenCalledWith({ item_id: DESEO.id, reserver_id: 'u-1' });
        // El detalle abierto pasa al estado reservado por ti, con sus palabras.
        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú'),
        );
        expect(await screen.findByText('Regalo reservado')).toBeInTheDocument();
    });
});

describe('dejar de reservarlo no pide confirmación (S16)', () => {
    it('borra la reserva propia de una vez y vuelve a dejarlo libre', async () => {
        cadenas(true);
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú');

        await act(async () => {
            fireEvent.click(screen.getByTestId('wish-detail-cancel-reserve-button'));
        });

        expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument();
        expect(borrar).toHaveBeenCalledTimes(1);
        await waitFor(() =>
            expect(screen.queryByTestId('wish-detail-reserved-by-me')).not.toBeInTheDocument(),
        );
        expect(screen.getByTestId('wish-detail-reserve-button')).toBeInTheDocument();
        expect(await screen.findByText('Reserva cancelada')).toBeInTheDocument();
    });
});

describe('la carrera de dos reservas (23505) deja el deseo reservado por otra persona', () => {
    it('lo dice con la verdad, sin reintentar y sin dejar el deseo como libre', async () => {
        insertar.mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await act(async () => {
            fireEvent.click(await screen.findByTestId('reserve-sheet-confirm'));
        });

        // Una sola petición: la carrera no se reintenta.
        expect(insertar).toHaveBeenCalledTimes(1);

        // El detalle abierto pasa al estado real: lo regala otra persona, y no hay botón.
        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-other')).toHaveTextContent(
                'Ya lo regala otra persona',
            ),
        );
        expect(screen.queryByTestId('wish-detail-reserve-button')).not.toBeInTheDocument();
        expect(screen.getByText('No puedes reservarlo')).toBeInTheDocument();
        // Y se dice también con un aviso: no se queda en un estado mudo.
        expect(await screen.findByText('Ese regalo ya lo regala otra persona.')).toBeInTheDocument();

        // La tarjeta de la lista ya no ofrece reservar: el estado no vuelve a «libre».
        await waitFor(() =>
            expect(within(tarjeta).queryByTestId('wish-reserve-button')).not.toBeInTheDocument(),
        );
    });
});

describe('el estado de reserva se lee sólo por el RPC (S16, seguridad)', () => {
    it('montar la lista no consulta `wishlist_reservations` y usa `get_wishlist_reservation_states`', async () => {
        await abrirLista();

        await waitFor(() => expect(rpc).toHaveBeenCalledWith('get_wishlist_reservation_states', { owner_uuid: 'u-2' }));
        expect(tablasLeidas).not.toContain('wishlist_reservations');
    });
});

describe('el atrás de la hoja no cierra el detalle a la vez (S16, forma)', () => {
    it('un gesto de atrás cierra sólo la confirmación; el detalle sigue abierto', async () => {
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');

        await act(async () => {
            window.history.replaceState(null, '');
            window.dispatchEvent(new PopStateEvent('popstate'));
        });

        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        expect(screen.getByTestId('wish-detail-modal')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();
    });
});

// R1 / R3-003 / R4-002: un 23505 no siempre es «otra persona».
describe('un 23505 se contrasta con el estado real del deseo (R3-003)', () => {
    it('si el RPC dice que la reserva es mía, el deseo queda como mío con su mensaje honesto', async () => {
        insertar.mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        // La reserva que choca es **mía** (otra pestaña, otra sesión, una respuesta perdida).
        rpc.mockResolvedValue({ data: [{ item_id: DESEO.id, reserved_by_me: true }], error: null });

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await act(async () => {
            fireEvent.click(await screen.findByTestId('reserve-sheet-confirm'));
        });

        // Una sola inserción, y el estado se vuelve a preguntar por el RPC de siempre: ninguna
        // consulta nueva a `wishlist_reservations` y ninguna autoría.
        expect(insertar).toHaveBeenCalledTimes(1);
        const lecturas = () =>
            rpc.mock.calls.filter(([nombre]) => nombre === 'get_wishlist_reservation_states');
        await waitFor(() => expect(lecturas()).toHaveLength(2));
        expect(lecturas()[1]).toEqual(['get_wishlist_reservation_states', { owner_uuid: 'u-2' }]);
        expect(tablasLeidas).not.toContain('wishlist_reservations');

        // «Lo regalas tú», con «Dejar de reservarlo» y un mensaje que no miente.
        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú'),
        );
        expect(screen.getByTestId('wish-detail-cancel-reserve-button')).toHaveTextContent(
            'Dejar de reservarlo',
        );
        expect(await screen.findByText('Ya lo tenías reservado.')).toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserved-by-other')).not.toBeInTheDocument();
        expect(screen.queryByText('Ese regalo ya lo regala otra persona.')).not.toBeInTheDocument();
    });

    it('si el RPC dice que la reserva es de otra persona, se cuenta como hoy', async () => {
        insertar.mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        rpc.mockResolvedValue({ data: [{ item_id: DESEO.id, reserved_by_me: false }], error: null });

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await act(async () => {
            fireEvent.click(await screen.findByTestId('reserve-sheet-confirm'));
        });

        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-other')).toHaveTextContent(
                'Ya lo regala otra persona',
            ),
        );
        expect(screen.getByText('No puedes reservarlo')).toBeInTheDocument();
        expect(await screen.findByText('Ese regalo ya lo regala otra persona.')).toBeInTheDocument();
        expect(screen.queryByText('Ya lo tenías reservado.')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-cancel-reserve-button')).not.toBeInTheDocument();
    });

    it('si el RPC falla, se queda el mapa de hoy: reservado por otra persona', async () => {
        insertar.mockResolvedValue({
            error: { code: '23505', message: 'duplicate key value violates unique constraint' },
        });

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        rpc.mockRejectedValue(new Error('la lectura de estados se cayó'));

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await act(async () => {
            fireEvent.click(await screen.findByTestId('reserve-sheet-confirm'));
        });

        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-other')).toHaveTextContent(
                'Ya lo regala otra persona',
            ),
        );
        expect(await screen.findByText('Ese regalo ya lo regala otra persona.')).toBeInTheDocument();
        expect(screen.queryByText('Ya lo tenías reservado.')).not.toBeInTheDocument();
        expect(within(tarjeta).queryByTestId('wish-reserve-button')).not.toBeInTheDocument();
    });
});

// R3-002 / R4-001: la hoja no puede atrapar a nadie mientras la reserva está en vuelo.
describe('la hoja se puede cerrar con la reserva en vuelo (R3-002)', () => {
    it('«Ahora no» la cierra, no cancela ni repite la inserción, y el resultado llega después', async () => {
        let resolver: (v: any) => void = () => {};
        insertar.mockImplementation(() => new Promise((res) => { resolver = res; }));

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');

        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        expect(insertar).toHaveBeenCalledTimes(1);

        // Con la inserción en vuelo, «Ahora no» sigue cerrando: nadie se queda encerrado si la
        // petición se cuelga.
        fireEvent.click(screen.getByTestId('reserve-sheet-cancel'));
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());

        // Cerrar no cancela la petición (no hay delete) ni la repite.
        expect(borrar).not.toHaveBeenCalled();
        expect(insertar).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolver({ error: null });
        });

        // El resultado real llega a la lista y al detalle, y la hoja no se reabre sola.
        await waitFor(() =>
            expect(screen.getByTestId('wish-detail-reserved-by-me')).toHaveTextContent('Lo regalas tú'),
        );
        expect(await screen.findByText('Regalo reservado')).toBeInTheDocument();
        expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-cancel-reserve-button')).toBeInTheDocument();
        expect(within(tarjeta).getByTestId('wish-cancel-reserve-button')).toBeInTheDocument();
    });

    it('Escape también la cierra en vuelo, y el fallo posterior cuenta su aviso sin reabrirla', async () => {
        let resolver: (v: any) => void = () => {};
        insertar.mockImplementation(() => new Promise((res) => { resolver = res; }));

        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');

        fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        });
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());

        await act(async () => {
            resolver({ error: { code: '42501', message: 'row-level security', details: null, hint: null } });
        });

        expect(await screen.findByText('Este regalo ya no está disponible.')).toBeInTheDocument();
        expect(insertar).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument();
        // El deseo sigue libre: el fallo no inventa un estado.
        expect(screen.getByTestId('wish-detail-reserve-button')).toBeInTheDocument();
    });
});

// Casos límite del verificador independiente de T5b (S16).
describe('reservar: casos límite (S16)', () => {
    it('42501 dice «ya no está disponible» y NO «otra persona»', async () => {
        insertar.mockResolvedValue({
            error: { code: '42501', message: 'new row violates row-level security policy for table "wishlist_reservations"', details: null, hint: null },
        });
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        await act(async () => {
            fireEvent.click(screen.getByTestId('reserve-sheet-confirm'));
        });
        expect(insertar).toHaveBeenCalledTimes(1);
        expect(await screen.findByText('Este regalo ya no está disponible.')).toBeInTheDocument();
        expect(screen.queryByText('Ese regalo ya lo regala otra persona.')).not.toBeInTheDocument();
        expect(within(tarjeta).getByTestId('wish-reserve-button')).toBeInTheDocument();
    });

    it('dos toques en «Sí, lo regalo yo» insertan una sola vez', async () => {
        let resolver: (v: any) => void = () => {};
        insertar.mockImplementation(() => new Promise((res) => { resolver = res; }));
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));
        const confirmar = await screen.findByTestId('reserve-sheet-confirm');
        fireEvent.click(confirmar);
        fireEvent.click(confirmar);
        await act(async () => {
            resolver({ error: null });
        });
        expect(insertar).toHaveBeenCalledTimes(1);
    });

    it('Escape cierra la hoja y deja el detalle abierto', async () => {
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByText(DESEO.title));
        await screen.findByTestId('wish-detail-modal');
        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await screen.findByTestId('reserve-sheet');
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        });
        await waitFor(() => expect(screen.queryByTestId('reserve-sheet')).not.toBeInTheDocument());
        expect(screen.getByTestId('wish-detail-modal')).toBeInTheDocument();
        expect(insertar).not.toHaveBeenCalled();
    });

    it('la hoja muestra el título y el precio del deseo', async () => {
        const tarjeta = await abrirLista();
        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));
        const hoja = await screen.findByTestId('reserve-sheet-wish');
        expect(within(hoja).getByText(DESEO.title)).toBeInTheDocument();
        expect(hoja.textContent).toMatch(/25,00\s*€/);
    });
});

/**
 * Reservar un deseo que su dueño ya marcó como recibido (T9a2 · S24).
 *
 * El disparador `tr_lock_wish_received` (T9a1, R3-001) rechaza la inserción con `P0001` «Este deseo
 * ya no está disponible.». No es la carrera de dos reservas (`23505`), así que no puede decirse
 * «Ese regalo ya lo regala otra persona.»: se dice su frase y la lista del amigo se refresca, porque
 * el deseo ya no se ve.
 */
describe('el deseo que ya es recibido (P0001, T9a2 · S24)', () => {
    it('dice que ya no está disponible —no «ya reservado»— y refresca la lista del amigo', async () => {
        const tarjeta = await abrirLista();
        await abrirDetalle(tarjeta);

        insertar.mockResolvedValue({
            error: { code: 'P0001', message: 'Este deseo ya no está disponible.' },
        });
        // La política de lectura ya lo esconde: la próxima lectura de su lista no lo trae.
        filasDelDueno = [];

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        await act(async () => {
            fireEvent.click(await screen.findByTestId('reserve-sheet-confirm'));
        });

        // Una sola inserción: no se reintenta.
        expect(insertar).toHaveBeenCalledTimes(1);

        expect(await screen.findByText('Este deseo ya no está disponible.')).toBeInTheDocument();
        // Ni «ya reservado» ni un estado de reserva inventado.
        expect(screen.queryByText('Ese regalo ya lo regala otra persona.')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserved-by-other')).not.toBeInTheDocument();

        // La lista se refresca y el deseo ya no está; el detalle no se queda abierto sobre él.
        await waitFor(() =>
            expect(screen.queryByTestId(`wishlist-card-${DESEO.id}`)).not.toBeInTheDocument(),
        );
        expect(screen.queryByTestId('wish-detail-modal')).not.toBeInTheDocument();
        expect(screen.getByText('Lista vacía')).toBeInTheDocument();

        // Sin consultas nuevas a la tabla de reservas (S16).
        expect(tablasLeidas).not.toContain('wishlist_reservations');
    });
});

/**
 * T9b3 · R3-001: la categoría del deseo llega hasta la línea de la hoja «¿Lo regalas tú?».
 *
 * La pantalla pasa el deseo entero a `reserveSheetWish`, así que lo que esta prueba fija es la
 * costura: que la fila que la pantalla mapea trae su `category` y que la hoja lee la línea del
 * artboard 08 («42,00 € · Juegos y juguetes», «Sin precio · Tecnología»). Sin e2e: es la prueba de
 * pantalla más barata que lo demuestra.
 */
describe('la línea de la hoja de reserva lleva la categoría (T9b3 · R3-001)', () => {
    it('con precio: «42,00 € · Juegos y juguetes»', async () => {
        filasDelDueno = [{ ...DESEO, price_numeric: 42, currency: 'EUR', category: 'games' }];
        const tarjeta = await abrirLista();

        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));

        const linea = await screen.findByTestId('reserve-sheet-wish');
        expect(linea).toHaveTextContent(/42,00\s€ · Juegos y juguetes/);
    });

    it('sin precio: «Sin precio · Tecnología»', async () => {
        filasDelDueno = [{ ...DESEO, price_numeric: null, currency: null, category: 'tech' }];
        const tarjeta = await abrirLista();

        fireEvent.click(within(tarjeta).getByTestId('wish-reserve-button'));

        const linea = await screen.findByTestId('reserve-sheet-wish');
        expect(linea).toHaveTextContent(/Sin precio · Tecnología/);
    });
});

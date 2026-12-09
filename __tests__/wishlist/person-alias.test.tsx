import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserWishlistPage from '@/app/wishlist/[id]/index';
import { supabase } from '@/lib/supabase';
import { getUserAliases, setUserAlias } from '@/lib/aliases';
import { ALIAS_SAVE_ERROR } from '@/lib/people/alias';

/**
 * «Editar alias» en la ficha de una persona (07 · P7, T6c · S4, S7, S17).
 *
 * Decisión del propietario (S17): el alias de persona se edita **desde su ficha** (`/wishlist/[id]`),
 * con un botón «Editar alias» que abre la hoja «Alias de X» con los textos del artboard. Lo que se
 * ancla aquí, por la interfaz y por las llamadas a `user_aliases` —no por el estado interno—:
 *
 * 1. El botón está en la ficha de **otra** persona y **no** en la propia (S17: «No, solo las demás
 *    personas»).
 * 2. La hoja se abre con los textos de P7 y con el nombre **público** de la persona, aunque tú ya la
 *    llames de otra manera.
 * 3. Guardar llama a `setUserAlias` **una sola vez**, con el id de esa persona y el alias recortado.
 * 4. Al guardar, el nombre de la ficha pasa a ser el alias; al quitarlo, vuelve el público. El alias
 *    guardado se lee al entrar, así que el nombre que ves manda.
 * 5. El campo vacío o de sólo espacios no escribe nada.
 * 6. Si el guardado falla, la hoja lo dice y **no** se cierra: no se inventa un alias que no existe.
 *
 * Los textos y las reglas viven en `lib/people/alias.ts`; la hoja, en
 * `components/people/AliasSheet.tsx`; las dos tienen sus propias pruebas. Aquí se mide la ficha.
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

const PERFIL = {
    id: 'u-2',
    display_name: 'Carmen',
    avatar_url: null,
    birth_date: null,
    // Fijo a propósito: la línea de quién es de la hoja no depende del calendario real.
    name_day: '2000-07-16',
};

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

const rpc = vi.fn();

/** El perfil que contesta la ficha: R4-001 cambia de persona sin desmontarla. */
let perfilMock: any = PERFIL;

/** Las cadenas de Supabase de la ficha: el perfil de la otra persona y su lista. */
function cadenas() {
    vi.mocked(supabase.from).mockImplementation((tabla: string) => {
        const filas = tabla === 'wishlist_items' ? [DESEO] : [];

        const cadena: any = {
            select: vi.fn().mockImplementation(() => cadena),
            insert: vi.fn().mockImplementation(() => cadena),
            delete: vi.fn().mockImplementation(() => cadena),
            update: vi.fn().mockImplementation(() => cadena),
            eq: vi.fn().mockImplementation(() => cadena),
            order: vi.fn().mockImplementation(() => cadena),
            limit: vi.fn().mockImplementation(() => cadena),
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
            maybeSingle: vi
                .fn()
                .mockResolvedValue({ data: tabla === 'profiles' ? perfilMock : null, error: null }),
            then: (resolve: any) => Promise.resolve({ data: filas, error: null }).then(resolve),
        };

        return cadena;
    });

    rpc.mockResolvedValue({ data: [], error: null });
    (supabase as any).rpc = rpc;
}

/** La ficha de Carmen, cargada (la cabecera ya pintada). */
async function abrirFicha() {
    render(<UserWishlistPage />);

    // El subtítulo de la cabecera se pinta siempre; el nombre de arriba depende del alias guardado,
    // así que no sirve de ancla.
    await screen.findByText('Wishlist pública');

    return screen.queryByTestId('alias-sheet');
}

/** Abre la hoja desde el botón de la ficha. */
async function abrirHoja() {
    await abrirFicha();
    fireEvent.click(screen.getByLabelText('Editar alias'));

    return screen.findByTestId('alias-sheet');
}

beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { id: 'u-2' };
    perfilMock = PERFIL;

    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user: { id: 'u-1' } }, error: null } as any);
    (supabase as any).channel = vi.fn(() => {
        const ch: any = { on: () => ch, subscribe: () => ch, unsubscribe: () => ch };
        return ch;
    });
    (supabase as any).removeChannel = vi.fn();

    vi.mocked(getUserAliases).mockResolvedValue({});
    vi.mocked(setUserAlias).mockResolvedValue(true);

    cadenas();
});

describe('el botón de la ficha (S17)', () => {
    it('está en la ficha de otra persona y abre la hoja con las palabras de P7', async () => {
        const hoja = await abrirHoja();

        expect(hoja).toBeInTheDocument();
        expect(within(hoja).getByTestId('alias-sheet-title')).toHaveTextContent('Alias de Carmen');
        expect(
            within(hoja).getByText('Se abre desde su ficha, con «Editar alias». Así la llamas tú.'),
        ).toBeInTheDocument();
        expect(within(hoja).getByText('¿Cómo la llamas tú?')).toBeInTheDocument();
        expect(
            within(hoja).getByText('Solo lo ves tú: los demás siguen viendo «Carmen».'),
        ).toBeInTheDocument();
        expect(
            within(hoja).getByText('Los grupos no tienen alias: se llaman igual para todos.'),
        ).toBeInTheDocument();
        expect(within(hoja).getByLabelText('Guardar el alias')).toBeInTheDocument();
        expect(within(hoja).getByLabelText('Quitar el alias')).toBeInTheDocument();
        // Sin alias guardado, el campo llega vacío y no hay nada que quitar.
        expect(screen.getByTestId('alias-input')).toHaveValue('');
        expect(within(hoja).getByLabelText('Quitar el alias')).toBeDisabled();
    });

    it('no se ofrece en tu propia ficha', async () => {
        mockParams = { id: 'u-1' };

        await abrirFicha();

        expect(screen.queryByLabelText('Editar alias')).toBeNull();
        expect(screen.queryByTestId('alias-sheet')).toBeNull();
        // Y ni se pide: en tu propia ficha el alias no se pinta nunca (R3-002).
        expect(getUserAliases).not.toHaveBeenCalled();
    });
});

describe('guardar el alias', () => {
    it('llama a setUserAlias una sola vez, con el id de esa persona y el alias recortado', async () => {
        const hoja = await abrirHoja();

        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: '  Abuela Carmen  ' } });
        await act(async () => {
            fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));
        });

        expect(setUserAlias).toHaveBeenCalledTimes(1);
        expect(setUserAlias).toHaveBeenCalledWith('u-2', 'Abuela Carmen');

        // La hoja se cierra y la ficha ya llama a la persona como la llamas tú.
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        expect(screen.getByText('Lista de Abuela Carmen')).toBeInTheDocument();
    });

    it('el nombre que ves manda: al volver a la hoja, el campo trae el alias nuevo', async () => {
        const hoja = await abrirHoja();

        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Abuela Carmen' } });
        await act(async () => {
            fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));
        });

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());

        fireEvent.click(screen.getByLabelText('Editar alias'));

        expect(await screen.findByTestId('alias-input')).toHaveValue('Abuela Carmen');
        // El título sigue diciendo el nombre público: el alias es tuyo, el nombre es suyo.
        expect(screen.getByTestId('alias-sheet-title')).toHaveTextContent('Alias de Carmen');
    });

    it('dos toques seguidos guardan una sola vez', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(setUserAlias).mockImplementation(
            () =>
                new Promise<boolean>((resolve) => {
                    terminar = resolve;
                }),
        );

        const hoja = await abrirHoja();

        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Abuela' } });
        const guardar = within(hoja).getByLabelText('Guardar el alias');
        fireEvent.click(guardar);
        fireEvent.click(guardar);

        await waitFor(() => expect(setUserAlias).toHaveBeenCalledTimes(1));

        await act(async () => {
            terminar(true);
        });

        expect(setUserAlias).toHaveBeenCalledTimes(1);
        expect(screen.getByText('Lista de Abuela')).toBeInTheDocument();
    });

    it('el campo vacío o de sólo espacios no escribe nada', async () => {
        const hoja = await abrirHoja();

        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: '   ' } });
        fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));

        expect(setUserAlias).not.toHaveBeenCalled();
        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();

        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: '' } });
        fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));

        expect(setUserAlias).not.toHaveBeenCalled();
        // Y el nombre de la ficha no se ha tocado.
        expect(screen.getByText('Lista de Carmen')).toBeInTheDocument();
    });
});

describe('el alias guardado se lee al entrar', () => {
    it('la ficha abre con el nombre que tú pusiste', async () => {
        vi.mocked(getUserAliases).mockResolvedValue({ 'u-2': 'Abuela Carmen' });

        await abrirFicha();

        // La lectura va en su propio efecto y puede salir después de pintar la ficha: se espera.
        await waitFor(() => {
            expect(getUserAliases).toHaveBeenCalled();
        });
        // El alias se aplica **cuando llega** (R3-002): la ficha no espera por él.
        expect(await screen.findByText('Lista de Abuela Carmen')).toBeInTheDocument();

        // Y la hoja sigue hablando del nombre público: la pista y el título son los de Carmen.
        fireEvent.click(screen.getByLabelText('Editar alias'));
        const hoja = await screen.findByTestId('alias-sheet');
        expect(within(hoja).getByTestId('alias-sheet-title')).toHaveTextContent('Alias de Carmen');
        expect(within(hoja).getByText('Solo lo ves tú: los demás siguen viendo «Carmen».')).toBeInTheDocument();
        expect(screen.getByTestId('alias-input')).toHaveValue('Abuela Carmen');
        expect(within(hoja).getByLabelText('Quitar el alias')).toBeEnabled();
    });

    it('si la lectura de alias falla, la ficha se pinta con el nombre público', async () => {
        vi.mocked(getUserAliases).mockRejectedValue(new Error('user_aliases no contesta'));
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});

        await abrirFicha();

        expect(await screen.findByText('Lista de Carmen')).toBeInTheDocument();
        expect(screen.getByLabelText('Editar alias')).toBeInTheDocument();
        consola.mockRestore();
    });

    it('con una lectura que no contesta, la ficha se pinta igual (R3-002)', async () => {
        // Una lectura de alias colgada no puede retrasar ni el perfil ni los deseos: la ficha es
        // del perfil, y el alias se aplica cuando llegue.
        vi.mocked(getUserAliases).mockImplementation(() => new Promise<Record<string, string>>(() => {}));

        render(<UserWishlistPage />);

        expect(await screen.findByText('Wishlist pública')).toBeInTheDocument();
        expect(screen.getByText('Lista de Carmen')).toBeInTheDocument();
        expect(screen.getByText('Cafetera')).toBeInTheDocument();
        expect(screen.getByLabelText('Editar alias')).toBeInTheDocument();
    });
});

describe('quitar el alias', () => {
    it('borra el alias, cierra la hoja y la ficha vuelve al nombre público', async () => {
        vi.mocked(getUserAliases).mockResolvedValue({ 'u-2': 'Abuela Carmen' });
        await abrirFicha();
        expect(await screen.findByText('Lista de Abuela Carmen')).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText('Editar alias'));
        const hoja = await screen.findByTestId('alias-sheet');

        await act(async () => {
            fireEvent.click(within(hoja).getByLabelText('Quitar el alias'));
        });

        // Un solo borrado, con el alias vacío: es lo que `setUserAlias` usa para borrar la fila.
        expect(setUserAlias).toHaveBeenCalledTimes(1);
        expect(setUserAlias).toHaveBeenCalledWith('u-2', '');

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        expect(screen.getByText('Lista de Carmen')).toBeInTheDocument();
    });
});

describe('dos guardados seguidos no se pisan (R3-001)', () => {
    it('van en fila y el nombre que manda es el del último que pediste', async () => {
        const pendientes: { alias: string; resolver: (valor: boolean) => void }[] = [];
        vi.mocked(setUserAlias).mockImplementation(
            (_id: string, alias: string) =>
                new Promise<boolean>((resolve) => {
                    pendientes.push({ alias, resolver: resolve });
                }),
        );
        const hoja = await abrirHoja();
        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Primera' } });
        fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));
        await waitFor(() => expect(pendientes).toHaveLength(1));

        // Se cierra con el primer guardado en vuelo y se vuelve a abrir para escribir otro.
        fireEvent.click(within(screen.getByTestId('alias-sheet')).getByLabelText('Cerrar'));
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        fireEvent.click(screen.getByLabelText('Editar alias'));
        const segunda = await screen.findByTestId('alias-sheet');
        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Segunda' } });
        fireEvent.click(within(segunda).getByLabelText('Guardar el alias'));

        // La segunda no se escribe hasta que la primera termina: la base las recibe en orden.
        await act(async () => {});
        expect(setUserAlias).toHaveBeenCalledTimes(1);
        // La primera contesta después: no manda, porque ya pediste la segunda.
        await act(async () => pendientes[0].resolver(true));
        await waitFor(() => expect(pendientes).toHaveLength(2));
        expect(setUserAlias).toHaveBeenNthCalledWith(2, 'u-2', 'Segunda');
        await act(async () => pendientes[1].resolver(true));

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        expect(await screen.findByText('Lista de Segunda')).toBeInTheDocument();
        expect(screen.queryByText('Lista de Primera')).toBeNull();
    });
});

describe('REG-001: lo que la base confirmó no se pierde cuando la última escritura falla', () => {
    it('la primera se guardó y la segunda falla: el nombre que ves es el de la primera', async () => {
        const pendientes: { alias: string; resolver: (valor: boolean) => void }[] = [];
        vi.mocked(setUserAlias).mockImplementation(
            (_id: string, alias: string) =>
                new Promise<boolean>((resolve) => {
                    pendientes.push({ alias, resolver: resolve });
                }),
        );

        const hoja = await abrirHoja();
        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Primera' } });
        fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));
        await waitFor(() => expect(pendientes).toHaveLength(1));

        // Se cierra con el primer guardado en vuelo y se vuelve a abrir para escribir otro.
        fireEvent.click(within(screen.getByTestId('alias-sheet')).getByLabelText('Cerrar'));
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        fireEvent.click(screen.getByLabelText('Editar alias'));
        const segunda = await screen.findByTestId('alias-sheet');
        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Segunda' } });
        fireEvent.click(within(segunda).getByLabelText('Guardar el alias'));

        // La primera contesta bien: la base ya tiene «Primera».
        await act(async () => pendientes[0].resolver(true));
        await waitFor(() => expect(pendientes).toHaveLength(2));
        expect(setUserAlias).toHaveBeenNthCalledWith(1, 'u-2', 'Primera');
        expect(setUserAlias).toHaveBeenNthCalledWith(2, 'u-2', 'Segunda');

        // La última falla: se dice, pero el nombre que ves es el que la base sí confirmó.
        await act(async () => pendientes[1].resolver(false));

        expect(await screen.findByTestId('alias-sheet-error')).toHaveTextContent(ALIAS_SAVE_ERROR);
        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
        expect(screen.getByText('Lista de Primera')).toBeInTheDocument();
        expect(screen.queryByText('Lista de Carmen')).toBeNull();
    });
});

describe('R4-001: el alias es de cada persona, no de la pantalla', () => {
    const PERFIL_B = { ...PERFIL, id: 'u-3', display_name: 'Begoña' };

    /** Monta la ficha una vez; lo que devuelve cambia de persona **sin** desmontarla. */
    async function montar() {
        const vista = render(<UserWishlistPage />);
        await screen.findByText('Wishlist pública');
        return (id: string) => {
            mockParams = { id };
            vista.rerender(<UserWishlistPage />);
        };
    }

    /** Escribe un alias en la hoja: el guardado sigue pendiente hasta que la prueba lo suelte. */
    function escribir(valor: string) {
        fireEvent.click(screen.getByLabelText('Editar alias'));
        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: valor } });
        fireEvent.click(screen.getByLabelText('Guardar el alias'));
    }

    it('la persona siguiente lee su alias («Tía»), no el de la anterior', async () => {
        vi.mocked(getUserAliases).mockResolvedValue({ 'u-2': 'Abuela Carmen', 'u-3': 'Tía' });
        const irA = await montar();
        expect(await screen.findByText('Lista de Abuela Carmen')).toBeInTheDocument();
        escribir('Abuela');
        perfilMock = PERFIL_B;
        irA('u-3');

        expect(await screen.findByText('Lista de Tía')).toBeInTheDocument();
    });

    it('la persona siguiente sin alias dice su nombre público', async () => {
        vi.mocked(getUserAliases).mockResolvedValue({ 'u-2': 'Abuela Carmen' });
        const irA = await montar();
        escribir('Abuela');
        perfilMock = PERFIL_B;
        irA('u-3');

        expect(await screen.findByText('Lista de Begoña')).toBeInTheDocument();
    });

    it('una escritura lenta de la anterior no cambia el nombre de la nueva', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(setUserAlias).mockImplementation(() => new Promise<boolean>((listo) => { terminar = listo; }));
        vi.mocked(getUserAliases).mockResolvedValue({ 'u-3': 'Tía' });
        const irA = await montar();
        escribir('Abuela');
        await waitFor(() => expect(setUserAlias).toHaveBeenCalledTimes(1));

        irA('u-3');
        expect(await screen.findByText('Lista de Tía')).toBeInTheDocument();
        // El guardado de la anterior llega tarde: esta ficha no se entera.
        await act(async () => terminar(true));
        expect(screen.getByText('Lista de Tía')).toBeInTheDocument();
    });

    it('si la escritura falla, el nombre es el alias que la base ya tenía', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(setUserAlias).mockImplementation(() => new Promise<boolean>((listo) => { terminar = listo; }));
        let leer: (aliasMios: Record<string, string>) => void = () => {};
        vi.mocked(getUserAliases).mockImplementation(() => new Promise((listo) => { leer = listo; }));
        const hoja = await abrirHoja();
        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Abuela' } });
        fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));
        await waitFor(() => expect(setUserAlias).toHaveBeenCalledTimes(1));

        // La lectura llega con la escritura en vuelo: no manda, pero es lo que la base tiene.
        await act(async () => leer({ 'u-2': 'Tía' }));
        await act(async () => terminar(false));

        expect(await screen.findByTestId('alias-sheet-error')).toHaveTextContent(ALIAS_SAVE_ERROR);
        expect(screen.getByText('Lista de Tía')).toBeInTheDocument();
    });
});

describe('un fallo no se disfraza de guardado', () => {
    it('si `setUserAlias` no puede guardar, la hoja lo dice y sigue abierta', async () => {
        vi.mocked(setUserAlias).mockResolvedValue(false);
        const hoja = await abrirHoja();

        fireEvent.change(screen.getByTestId('alias-input'), { target: { value: 'Abuela Carmen' } });
        await act(async () => {
            fireEvent.click(within(hoja).getByLabelText('Guardar el alias'));
        });

        expect(await screen.findByTestId('alias-sheet-error')).toHaveTextContent(
            'No se pudo guardar el alias. Inténtalo otra vez.',
        );
        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
        expect(screen.getByTestId('alias-input')).toHaveValue('Abuela Carmen');
        // El nombre de la ficha no se toca: no se guardó.
        expect(screen.getByText('Lista de Carmen')).toBeInTheDocument();
    });
});

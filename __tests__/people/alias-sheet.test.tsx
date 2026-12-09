import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AliasSheet } from '@/components/people/AliasSheet';
import { ALIAS_SAVE_ERROR } from '@/lib/people/alias';

/**
 * La hoja «Alias de X» (07 · P7, T6c · S4, S7, S17) desde su interfaz.
 *
 * Lo que se ancla aquí:
 *
 * - Las palabras del artboard: título, subtítulo, el bloque de quién es, «¿Cómo la llamas tú?», la
 *   pista de que sólo lo ves tú, la nota de que los grupos no tienen alias y los dos botones.
 * - El campo llega con el alias guardado; lo que se guarda va **recortado** y `onSave` se llama una
 *   sola vez por envío.
 * - El campo vacío o de sólo espacios **no guarda nada** (para dejarlo sin alias está «Quitar el
 *   alias»), y «Quitar el alias» no se ofrece si no hay alias que quitar.
 * - Un fallo se dice **sin cerrar la hoja**: no se inventa que se guardó.
 * - La hoja se cierra con su ✕, con Escape y con el gesto de atrás.
 * - Un resultado que llega tarde, con la hoja ya cerrada y quizá reabierta, no se pinta en la nueva.
 *
 * La hoja no sabe escribir: recibe `onSave` / `onRemove`. Quien habla con `user_aliases` es la ficha
 * (`app/wishlist/[id]`), y eso se prueba en `__tests__/wishlist/person-alias.test.tsx`.
 */

/** El artboard dibuja la hoja sobre «Abuela Carmen», con un grupo en común y su santo. */
const GRUPOS = [{ id: 'g1', name: 'Familia Martín' }];
const SANTO = { label: 'Su santo, el 16 de julio', days: 200 };

interface Enviar {
    guardar: ReturnType<typeof vi.fn>;
    quitar: ReturnType<typeof vi.fn>;
}

interface Montaje {
    enviar: Enviar;
    /** Vuelve a abrir la hoja, como hace el botón «Editar alias» de la ficha. */
    reabrir: () => void;
}

/**
 * La hoja montada con un padre de verdad: su estado de apertura vive en un componente, así que
 * cerrarla y reabrirla es lo que pasa en la app y no una simulación de props.
 */
function montar(opciones: { alias?: string | null; conGrupos?: boolean; avatar?: string | null } = {}): Montaje {
    const guardar = vi.fn().mockResolvedValue(undefined);
    const quitar = vi.fn().mockResolvedValue(undefined);

    function Hoja() {
        const [abierta, setAbierta] = React.useState(true);

        return (
            <>
                <Pressable accessibilityRole="button" accessibilityLabel="Reabrir la hoja" onPress={() => setAbierta(true)}>
                    <Text>Editar alias</Text>
                </Pressable>
                <AliasSheet
                    visible={abierta}
                    publicName="Carmen"
                    avatar={opciones.avatar === undefined ? '👵' : opciones.avatar}
                    groups={opciones.conGrupos === false ? [] : GRUPOS}
                    celebration={SANTO}
                    alias={opciones.alias === undefined ? 'Abuela Carmen' : opciones.alias}
                    onSave={guardar}
                    onRemove={quitar}
                    onClose={() => setAbierta(false)}
                />
            </>
        );
    }

    render(<Hoja />);

    return {
        enviar: { guardar, quitar },
        reabrir: () => fireEvent.click(screen.getByLabelText('Reabrir la hoja')),
    };
}

function escribirAlias(valor: string) {
    fireEvent.change(screen.getByTestId('alias-input'), { target: { value: valor } });
}

/** Lo que hace el navegador con un gesto de atrás: consume la entrada de la cima y avisa. */
function gestoDeAtras() {
    act(() => {
        window.history.replaceState(null, '');
        window.dispatchEvent(new PopStateEvent('popstate'));
    });
}

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
    vi.clearAllMocks();
    // Móvil por defecto: la hoja del artboard es la del móvil.
    anchoDeVentana(390);
});

afterEach(() => {
    if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
});

describe('las palabras de P7', () => {
    it('título, subtítulo, quién es, etiqueta, pista, nota y botones', () => {
        montar();

        const hoja = screen.getByTestId('alias-sheet');

        expect(screen.getByRole('dialog')).toHaveAccessibleName('Alias de Carmen');
        expect(within(hoja).getByTestId('alias-sheet-title')).toHaveTextContent('Alias de Carmen');
        expect(
            within(hoja).getByText('Se abre desde su ficha, con «Editar alias». Así la llamas tú.'),
        ).toBeInTheDocument();

        // El bloque de quién es: su nombre público y de dónde lo conoces.
        expect(within(hoja).getByTestId('alias-who-name')).toHaveTextContent('Carmen');
        expect(within(hoja).getByTestId('alias-who-meta')).toHaveTextContent(
            'En Familia Martín · su santo, el 16 de julio',
        );

        expect(within(hoja).getByText('¿Cómo la llamas tú?')).toBeInTheDocument();
        expect(screen.getByTestId('alias-input')).toHaveValue('Abuela Carmen');
        expect(within(hoja).getByText('Solo lo ves tú: los demás siguen viendo «Carmen».')).toBeInTheDocument();
        expect(
            within(hoja).getByText('Los grupos no tienen alias: «Familia Martín» se llama igual para todos.'),
        ).toBeInTheDocument();

        expect(within(hoja).getByLabelText('Guardar el alias')).toBeInTheDocument();
        expect(within(hoja).getByLabelText('Quitar el alias')).toBeInTheDocument();
    });

    it('sin alias guardado el campo llega vacío y «Quitar el alias» no se ofrece', () => {
        montar({ alias: null });

        expect(screen.getByTestId('alias-input')).toHaveValue('');
        expect(screen.getByLabelText('Quitar el alias')).toBeDisabled();
        // Guardar tampoco: no hay nada escrito.
        expect(screen.getByLabelText('Guardar el alias')).toBeDisabled();
    });

    it('sin grupos en común la nota no inventa un nombre de grupo', () => {
        montar({ conGrupos: false });

        expect(screen.getByText('Los grupos no tienen alias: se llaman igual para todos.')).toBeInTheDocument();
        // Y la línea de quién es se queda en su fecha.
        expect(screen.getByTestId('alias-who-meta')).toHaveTextContent('Su santo, el 16 de julio');
    });
});

describe('el avatar de quién es (R2-001)', () => {
    it('una foto se pinta como imagen, no como texto', () => {
        montar({ avatar: 'https://cdn.example/carmen.jpg' });

        const circulo = screen.getByTestId('alias-avatar');
        const imagen = circulo.querySelector('img');

        expect(imagen).not.toBeNull();
        expect(imagen).toHaveAttribute('src', 'https://cdn.example/carmen.jpg');
        // La dirección no se lee como si fuera el avatar.
        expect(circulo).not.toHaveTextContent('cdn.example');
        expect(circulo).not.toHaveTextContent('https://');
    });

    it('un emoji se sigue pintando como emoji', () => {
        montar({ avatar: '👵' });

        const circulo = screen.getByTestId('alias-avatar');

        expect(circulo.querySelector('img')).toBeNull();
        expect(circulo).toHaveTextContent('👵');
    });

    it('sin avatar se pinta su inicial', () => {
        montar({ avatar: null });

        expect(screen.getByTestId('alias-avatar')).toHaveTextContent('C');
    });
});

describe('guardar el alias', () => {
    it('lo guarda recortado y cierra la hoja', async () => {
        const { enviar } = montar({ alias: null });

        escribirAlias('  Abuela Carmen  ');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));

        await waitFor(() => {
            expect(enviar.guardar).toHaveBeenCalledWith('Abuela Carmen');
        });
        expect(enviar.guardar).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });

    it('el campo vacío o de sólo espacios no guarda nada', () => {
        const { enviar } = montar();

        escribirAlias('   ');
        expect(screen.getByLabelText('Guardar el alias')).toBeDisabled();
        fireEvent.click(screen.getByLabelText('Guardar el alias'));
        expect(enviar.guardar).not.toHaveBeenCalled();

        escribirAlias('');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));
        expect(enviar.guardar).not.toHaveBeenCalled();
    });

    it('dos toques seguidos guardan una sola vez', async () => {
        let terminar: () => void = () => {};
        const { enviar } = montar();
        enviar.guardar.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    terminar = resolve;
                }),
        );

        escribirAlias('Abuela');
        const guardar = screen.getByLabelText('Guardar el alias');
        fireEvent.click(guardar);
        fireEvent.click(guardar);

        await waitFor(() => expect(enviar.guardar).toHaveBeenCalledTimes(1));

        await act(async () => {
            terminar();
        });
        expect(enviar.guardar).toHaveBeenCalledTimes(1);
    });
});

describe('quitar el alias', () => {
    it('pide quitarlo y cierra la hoja', async () => {
        const { enviar } = montar();

        fireEvent.click(screen.getByLabelText('Quitar el alias'));

        await waitFor(() => expect(enviar.quitar).toHaveBeenCalledTimes(1));
        expect(enviar.guardar).not.toHaveBeenCalled();
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });
});

describe('un fallo se dice sin cerrar la hoja', () => {
    it('al guardar: el aviso se lee, la hoja sigue abierta y lo escrito no se pierde', async () => {
        const { enviar } = montar();
        enviar.guardar.mockRejectedValue(new Error(ALIAS_SAVE_ERROR));

        escribirAlias('Abuela Carmen');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));

        const aviso = await screen.findByTestId('alias-sheet-error');

        expect(aviso).toHaveTextContent(ALIAS_SAVE_ERROR);
        expect(aviso).toHaveAttribute('role', 'alert');
        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
        expect(screen.getByTestId('alias-input')).toHaveValue('Abuela Carmen');
    });

    it('al quitar: también se queda abierta y lo cuenta', async () => {
        const { enviar } = montar();
        enviar.quitar.mockRejectedValue(new Error('No se pudo quitar el alias. Inténtalo otra vez.'));

        fireEvent.click(screen.getByLabelText('Quitar el alias'));

        expect(await screen.findByTestId('alias-sheet-error')).toHaveTextContent(
            'No se pudo quitar el alias. Inténtalo otra vez.',
        );
        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
    });

    it('un fallo sin mensaje no deja la hoja muda', async () => {
        const { enviar } = montar();
        enviar.guardar.mockRejectedValue(null);

        escribirAlias('Abuela');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));

        expect(await screen.findByTestId('alias-sheet-error')).toHaveTextContent(
            'No se pudo guardar el alias. Inténtalo otra vez.',
        );
    });
});

describe('la hoja se cierra como las demás', () => {
    it('con su ✕', async () => {
        montar();

        fireEvent.click(within(screen.getByTestId('alias-sheet')).getByLabelText('Cerrar'));

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });

    it('con Escape en web', async () => {
        montar();

        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        });

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });

    it('con el gesto de atrás', async () => {
        montar();

        gestoDeAtras();

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });

    it('y en escritorio es un diálogo, sin asa de hoja', () => {
        anchoDeVentana(1280);
        montar();

        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
        expect(screen.queryByTestId('alias-sheet-handle')).toBeNull();
        expect(screen.getByRole('dialog')).toHaveAccessibleName('Alias de Carmen');
    });
});

describe('el velo cierra la hoja (R3-005)', () => {
    it('en móvil, un toque en el velo la cierra', async () => {
        montar();

        fireEvent.click(screen.getByTestId('alias-sheet-backdrop'));

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });

    it('en escritorio también', async () => {
        anchoDeVentana(1280);
        montar();

        fireEvent.click(screen.getByTestId('alias-sheet-backdrop'));

        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
    });
});

describe('un resultado de otra apertura no toca la hoja reabierta (R4-ALIAS-STALE)', () => {
    it('no borra lo escrito, ni apaga el spinner ni suelta el candado del envío nuevo', async () => {
        const pendientes: (() => void)[] = [];
        const guardar = vi.fn(() => new Promise<void>((resolve) => pendientes.push(resolve)));
        const quitar = vi.fn().mockResolvedValue(undefined);

        // Un padre de verdad: la hoja le guarda el alias y él se lo devuelve como prop, que es lo
        // que en la ficha dispara el cambio de `alias` con la hoja reabierta.
        function Hoja() {
            const [abierta, setAbierta] = React.useState(true);
            const [alias, setAlias] = React.useState<string | null>('Abuela Carmen');

            return (                <>
                    <Pressable accessibilityRole="button" accessibilityLabel="Reabrir la hoja" onPress={() => setAbierta(true)}>
                        <Text>Editar alias</Text>
                    </Pressable>
                    <AliasSheet
                        visible={abierta}
                        publicName="Carmen"
                        groups={GRUPOS}
                        alias={alias}
                        onSave={async (nuevo) => {
                            await guardar();
                            setAlias(nuevo);
                        }}
                        onRemove={quitar}
                        onClose={() => setAbierta(false)}
                    />
                </>
            );
        }

        render(<Hoja />);
        escribirAlias('Abuela');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));

        // Se cierra con el guardado en vuelo, se reabre y se escribe otro alias.
        fireEvent.click(within(screen.getByTestId('alias-sheet')).getByLabelText('Cerrar'));
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        fireEvent.click(screen.getByLabelText('Reabrir la hoja'));
        await screen.findByTestId('alias-sheet');
        escribirAlias('Yaya');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));
        expect(pendientes).toHaveLength(2);
        // La respuesta vieja llega ahora, con el alias de la apertura anterior.
        await act(async () => {
            pendientes[0]();
        });

        // Lo escrito sigue siendo lo de la nueva y su envío sigue en vuelo: ni un toque de más.
        expect(screen.getByTestId('alias-input')).toHaveValue('Yaya');
        expect(screen.getByLabelText('Guardar el alias')).toBeDisabled();
        fireEvent.click(screen.getByLabelText('Guardar el alias'));
        expect(guardar).toHaveBeenCalledTimes(2);
    });
});

describe('un resultado tardío no cae en la hoja reabierta (R3-004)', () => {
    it('un fallo que llega con la hoja cerrada y reabierta no pinta su aviso', async () => {
        let fallar: (motivo: Error) => void = () => {};
        const { enviar, reabrir } = montar();
        enviar.guardar.mockImplementation(
            () =>
                new Promise<void>((_resolve, reject) => {
                    fallar = reject;
                }),
        );

        escribirAlias('Abuela');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));

        // Se cierra la hoja con el guardado en vuelo y se vuelve a abrir.
        fireEvent.click(within(screen.getByTestId('alias-sheet')).getByLabelText('Cerrar'));
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        reabrir();
        await screen.findByTestId('alias-sheet');

        await act(async () => {
            fallar(new Error('No se pudo guardar el alias. Inténtalo otra vez.'));
        });

        expect(screen.queryByTestId('alias-sheet-error')).toBeNull();
        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
    });

    it('un guardado que llega tarde no cierra la hoja nueva', async () => {
        let terminar: () => void = () => {};
        const { enviar, reabrir } = montar();
        enviar.guardar.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    terminar = resolve;
                }),
        );

        escribirAlias('Abuela');
        fireEvent.click(screen.getByLabelText('Guardar el alias'));

        fireEvent.click(within(screen.getByTestId('alias-sheet')).getByLabelText('Cerrar'));
        await waitFor(() => expect(screen.queryByTestId('alias-sheet')).toBeNull());
        reabrir();
        await screen.findByTestId('alias-sheet');

        await act(async () => {
            terminar();
        });

        expect(screen.getByTestId('alias-sheet')).toBeInTheDocument();
        expect(enviar.guardar).toHaveBeenCalledTimes(1);
    });
});

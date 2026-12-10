import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupsTab } from '@/components/GroupsTab';
import { joinGroup } from '@/lib/group-utils';
import type { PersonasData } from '@/lib/people/load';

/**
 * «Unirme con un código» como hoja (07 · P4–P6, T6b · S4, S7, S17).
 *
 * Lo que se ancla aquí, a través de la interfaz:
 *
 * - La acción de la pestaña **abre una hoja** en vez de navegar a `/groups/join` (decisión del
 *   propietario, S17), con las palabras del artboard P4: título, subtítulo, «Código del grupo»,
 *   «Ej.: K7P2QX», la pista de 6 caracteres, «Unirme al grupo», «Pegar el código» y la nota del
 *   enlace de invitación.
 * - El campo vacío **no manda** nada: «Unirme al grupo» está deshabilitado hasta tener 6
 *   caracteres, y el código se normaliza como lo espera el servidor (mayúsculas, sin espacios).
 * - Un código que no existe deja la hoja abierta con los textos de **P5** («Ese código no existe»
 *   con su explicación y la nota de O/I/L), no con el «Código incorrecto o grupo no encontrado» de
 *   hoy.
 * - Un grupo del que ya eres miembro (o al que acabas de entrar) muestra **P6**: «Ya estás en «X»»,
 *   el subtítulo con la cuenta, las personas del grupo y «Ver el grupo» / «Seguir en Personas».
 * - «Pegar el código» llena el campo desde el portapapeles y, si el navegador no lo permite, lo
 *   dice sin romper nada.
 * - En escritorio, el campo en línea de D1 («¿Tienes un código?» + «Unirme con el código») usa la
 *   misma lógica y los mismos estados, que se enseñan en la misma hoja: la opción menor.
 * - Los datos de ejemplo del tour son de sólo lectura: no abren una hoja que escribe.
 * - El gesto de atrás cierra la hoja (y no la pestaña).
 *
 * La carga y el alta en el grupo se sustituyen por sus dobles: `loadPersonas` y `joinGroup` tienen
 * sus propias pruebas.
 */

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

vi.mock('expo-router', () => ({
    Link: ({ children }: { children: React.ReactNode }) => children,
    useRouter: () => routerMocks,
    useFocusEffect: (callback: () => void) => {
        React.useEffect(callback, [callback]);
    },
    useSegments: () => [],
    usePathname: () => '/',
    useLocalSearchParams: () => ({}),
    useGlobalSearchParams: () => ({}),
}));

const loadPersonasMock = vi.hoisted(() => vi.fn());
const loadGroupPeopleMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/people/load', () => ({
    loadPersonas: loadPersonasMock,
    // Las personas de un grupo se leen tras unirse (el grupo nuevo no estaba en la foto anterior):
    // es de la ruta de carga, así que se dobla aquí y tiene sus pruebas en `load.test.ts`.
    loadGroupPeople: loadGroupPeopleMock,
    EMPTY_PERSONAS_DATA: { groups: [], people: [], profiles: {} },
}));

// `joinGroup` es un doble: `vitest.setup.ts` sustituye `@/lib/group-utils` entero por `vi.fn()`, y
// cada caso le dice qué devolver.
const joinGroupMock = vi.mocked(joinGroup);

/**
 * `localStorage` no existe en este entorno: se define aquí, antes de que la pestaña lea la última
 * vista, como en `__tests__/people/GroupsTab.test.tsx`.
 */
const localStorageMock = (() => {
    let store: Record<string, string> = {};

    return {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
            store[key] = String(value);
        },
        removeItem: (key: string) => {
            delete store[key];
        },
        clear: () => {
            store = {};
        },
    };
})();

Object.defineProperty(globalThis, 'localStorage', {
    value: localStorageMock,
    writable: true,
    configurable: true,
});

const DATOS: PersonasData = {
    groups: [
        { id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 6, isAdmin: true, adminCount: 1, memberIds: ['yo', 'javier'] },
    ],
    people: [
        { id: 'javier', name: 'Javier', avatar: '🐼', wishCount: 4, groupIds: ['g1'] },
    ],
    profiles: {
        javier: { id: 'javier', display_name: 'Javier', birth_date: null, name_day: null },
    },
};

/** El grupo de P6 tal y como lo dibuja el artboard: cuatro personas contigo dentro. */
const PADEL: PersonasData = {
    groups: [
        {
            id: 'g3',
            name: 'Pádel del martes',
            icon: '🎾',
            memberCount: 4,
            isAdmin: false,
            adminCount: 1,
            // `memberIds` es lo que la carga devuelve de `group_members`: contigo dentro, como en el
            // artboard («Cuatro personas, contigo dentro»).
            memberIds: ['nerea', 'guille', 'andres', 'yo'],
        },
    ],
    people: [
        { id: 'nerea', name: 'Nerea', avatar: '🎾', wishCount: 2, groupIds: ['g3'] },
        { id: 'guille', name: 'Guille', avatar: '🏓', wishCount: 3, groupIds: ['g3'] },
        { id: 'andres', name: 'Andrés', avatar: '⚽', wishCount: 1, groupIds: ['g3'] },
    ],
    profiles: {
        nerea: { id: 'nerea', display_name: 'Nerea', birth_date: '1990-05-21', name_day: null },
        guille: { id: 'guille', display_name: 'Guille', birth_date: null, name_day: '2000-02-12' },
        andres: { id: 'andres', display_name: 'Andrés', birth_date: null, name_day: null },
    },
};

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    loadPersonasMock.mockResolvedValue(DATOS);
    loadGroupPeopleMock.mockResolvedValue({
        people: [{ id: 'javier', display_name: 'Javier', avatar_url: '🐼' }],
        wishCounts: { javier: 4 },
        aliases: {},
    });
    // Móvil por defecto: la hoja del artboard es la del móvil.
    anchoDeVentana(390);
});

afterEach(() => {
    if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
});

async function pintar() {
    const utils = render(<GroupsTab userId="yo" />);

    await waitFor(() => {
        expect(screen.queryByTestId('personas-loading')).toBeNull();
    });

    return utils;
}

/** Abre la pestaña en «Grupos», que es donde vive «Unirme con un código» (07 · P1). */
async function pintarEnGrupos() {
    const utils = await pintar();

    fireEvent.click(screen.getByTestId('personas-view-groups'));

    return utils;
}

/** Abre la hoja desde la acción de la pestaña. */
async function abrirHoja() {
    await pintarEnGrupos();
    fireEvent.click(screen.getByLabelText('Unirme con un código'));

    // La hoja se abre en su propio render: se espera a que esté para no medir el fotograma anterior.
    return screen.findByTestId('join-sheet');
}

function escribirCodigo(valor: string) {
    fireEvent.change(screen.getByTestId('join-code-input'), { target: { value: valor } });
}

/** Lo que hace el navegador con un gesto de atrás: consume la entrada de la cima y avisa. */
function gestoDeAtras() {
    act(() => {
        window.history.replaceState(null, '');
        window.dispatchEvent(new PopStateEvent('popstate'));
    });
}

describe('la acción abre una hoja, no navega (S17)', () => {
    it('«Unirme con un código» abre la hoja con las palabras de P4', async () => {
        const hoja = await abrirHoja();

        // La hoja es un diálogo modal con su nombre accesible.
        expect(screen.getByRole('dialog')).toHaveAccessibleName('Unirme con un código');
        expect(within(hoja).getByText('Pídeselo a quien te invita y escríbelo aquí.')).toBeInTheDocument();
        expect(within(hoja).getByText('Código del grupo')).toBeInTheDocument();
        expect(screen.getByTestId('join-code-input')).toHaveAttribute('placeholder', 'Ej.: K7P2QX');
        expect(
            within(hoja).getByText('6 letras y números. No importan las mayúsculas.'),
        ).toBeInTheDocument();
        expect(within(hoja).getByLabelText('Unirme al grupo')).toBeInTheDocument();
        expect(within(hoja).getByLabelText('Pegar el código')).toBeInTheDocument();
        expect(
            within(hoja).getByText('Si te han pasado un enlace, ábrelo: entras al grupo sin escribir nada.'),
        ).toBeInTheDocument();

        // Y no se va a la ruta de siempre: la que sigue sirviendo los enlaces de invitación.
        expect(routerMocks.push).not.toHaveBeenCalledWith('/groups/join');
        expect(routerMocks.replace).not.toHaveBeenCalled();
    });

    it('se cierra con su ✕, sin navegar', async () => {
        const hoja = await abrirHoja();

        fireEvent.click(within(hoja).getByLabelText('Cerrar'));

        expect(screen.queryByTestId('join-sheet')).toBeNull();
        expect(routerMocks.push).not.toHaveBeenCalled();
    });

    it('el gesto de atrás cierra la hoja y no la pestaña', async () => {
        await abrirHoja();

        gestoDeAtras();

        await waitFor(() => {
            expect(screen.queryByTestId('join-sheet')).toBeNull();
        });
        // Seguimos en la pestaña: «Personas | Grupos» sigue montado.
        expect(screen.getByTestId('personas-panel-groups')).toBeInTheDocument();
    });

    it('en escritorio la hoja también sustituye a la ruta', async () => {
        anchoDeVentana(1280);

        await pintar();
        fireEvent.change(screen.getByTestId('join-inline-input'), { target: { value: 'K7P2QX' } });
        fireEvent.click(screen.getByLabelText('Unirme con el código'));

        expect(screen.getByTestId('join-sheet')).toBeInTheDocument();
        expect(routerMocks.push).not.toHaveBeenCalledWith('/groups/join');
    });

    it('con los datos de ejemplo del tour no abre una hoja que escribe', async () => {
        render(
            <GroupsTab
                userId="yo"
                demoData={{
                    groups: [
                        {
                            id: 'tour-group',
                            name: 'Bienvenida',
                            icon: '🎉',
                            totalMemberCount: 4,
                            members: [{ id: 'tour-member-1', name: 'Marta', avatar: '🦊' }],
                        },
                    ],
                }}
            />,
        );

        fireEvent.click(screen.getByLabelText('Unirme con un código'));

        expect(screen.queryByTestId('join-sheet')).toBeNull();
        expect(joinGroupMock).not.toHaveBeenCalled();
        // Y el objetivo del tour sigue registrado donde estaba.
        expect(screen.getByLabelText('Unirme con un código')).toBeInTheDocument();
    });
});

describe('el código vacío no se manda', () => {
    it('«Unirme al grupo» está deshabilitado hasta tener 6 caracteres', async () => {
        const hoja = await abrirHoja();
        const enviar = within(hoja).getByLabelText('Unirme al grupo');

        expect(enviar).toBeDisabled();

        escribirCodigo('K7P2Q');
        expect(enviar).toBeDisabled();

        escribirCodigo('K7P2QX');
        expect(enviar).toBeEnabled();

        // Y aun pulsándolo con el campo vacío no se llama al servidor.
        escribirCodigo('');
        fireEvent.click(enviar);
        expect(joinGroupMock).not.toHaveBeenCalled();
    });

    it('normaliza el código como lo espera el servidor: mayúsculas y sin espacios', async () => {
        const hoja = await abrirHoja();

        escribirCodigo(' k7p2 qx ');

        expect(screen.getByTestId('join-code-input')).toHaveValue('K7P2QX');

        escribirCodigo('K7P2QX');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        await waitFor(() => {
            expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'yo' });
        });
    });
});

describe('un código que no existe dice P5, no el texto de hoy', () => {
    it('«Ese código no existe» con su explicación y la nota de O/I/L, y la hoja sigue abierta', async () => {
        joinGroupMock.mockRejectedValue(new Error('Código incorrecto o grupo no encontrado'));
        const hoja = await abrirHoja();

        escribirCodigo('P4X9ZT');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        const aviso = await screen.findByTestId('join-sheet-error');

        expect(aviso).toHaveTextContent('Ese código no existe');
        expect(aviso).toHaveTextContent(
            'Revisa que esté bien copiado: son 6 letras y números. Si sigue sin funcionar, pide el código otra vez.',
        );
        expect(aviso).toHaveAttribute('role', 'alert');
        // La nota de P5 sustituye a la del enlace, y el texto viejo de la app no se lee.
        expect(
            within(hoja).getByText('Los códigos no llevan las letras que se confunden: nunca hay O, I ni L.'),
        ).toBeInTheDocument();
        expect(screen.queryByText('Código incorrecto o grupo no encontrado')).toBeNull();

        // La hoja sigue abierta y el código escrito no se pierde.
        expect(screen.getByTestId('join-sheet')).toBeInTheDocument();
        expect(screen.getByTestId('join-code-input')).toHaveValue('P4X9ZT');
        expect(screen.getByTestId('join-code-input')).toHaveAttribute('aria-invalid', 'true');
        expect(routerMocks.push).not.toHaveBeenCalled();
    });

    it('un fallo de red no se disfraza de «ese código no existe»', async () => {
        joinGroupMock.mockRejectedValue(new Error('No se pudo unir al grupo. Por favor, intenta de nuevo.'));
        const hoja = await abrirHoja();

        escribirCodigo('K7P2QX');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        const aviso = await screen.findByTestId('join-sheet-error');

        expect(aviso).not.toHaveTextContent('Ese código no existe');
        expect(aviso).toHaveTextContent('No se pudo unir al grupo. Por favor, intenta de nuevo.');
    });
});

describe('ya estás en el grupo: P6', () => {
    beforeEach(() => {
        loadPersonasMock.mockResolvedValue(PADEL);
        joinGroupMock.mockResolvedValue({
            group: { id: 'g3', name: 'Pádel del martes', icon: '🎾' },
            alreadyMember: true,
        });
    });

    it('dice «Ya estás en «X»», sus personas y los dos botones', async () => {
        const hoja = await abrirHoja();

        escribirCodigo('K7P2QX');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        const confirmacion = await screen.findByTestId('join-sheet-done');

        expect(confirmacion).toHaveTextContent('Ya estás en «Pádel del martes»');
        expect(confirmacion).toHaveTextContent(
            'Cuatro personas, contigo dentro. Ya ves lo que quieren y nadie repetirá regalo.',
        );

        // Las personas del grupo, cada una con sus deseos y su fecha (07 · P6).
        expect(within(confirmacion).getByText('Nerea')).toBeInTheDocument();
        expect(within(confirmacion).getByText('2 deseos · cumpleaños el 21 de mayo')).toBeInTheDocument();
        expect(within(confirmacion).getByText('Guille')).toBeInTheDocument();
        expect(within(confirmacion).getByText('3 deseos · su santo el 12 de febrero')).toBeInTheDocument();
        expect(within(confirmacion).getByText('Andrés')).toBeInTheDocument();
        expect(within(confirmacion).getByText('1 deseo · sin fechas todavía')).toBeInTheDocument();

        expect(within(confirmacion).getByLabelText('Ver el grupo')).toBeInTheDocument();
        expect(within(confirmacion).getByLabelText('Seguir en Personas')).toBeInTheDocument();
    });

    it('«Ver el grupo» cierra la hoja y abre el grupo', async () => {
        const hoja = await abrirHoja();

        escribirCodigo('K7P2QX');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        fireEvent.click(await screen.findByLabelText('Ver el grupo'));

        expect(routerMocks.push).toHaveBeenCalledWith('/groups/g3');
        expect(screen.queryByTestId('join-sheet')).toBeNull();
    });

    it('«Seguir en Personas» cierra sin navegar y deja la vista «Personas»', async () => {
        const hoja = await abrirHoja();

        escribirCodigo('K7P2QX');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        fireEvent.click(await screen.findByLabelText('Seguir en Personas'));

        expect(screen.queryByTestId('join-sheet')).toBeNull();
        expect(routerMocks.push).not.toHaveBeenCalled();
        expect(screen.getByTestId('personas-panel-people')).toBeInTheDocument();
    });
});

describe('unirse de verdad', () => {
    it('un código que existe cierra el formulario, refresca la pestaña y confirma con P6', async () => {
        joinGroupMock.mockResolvedValue({
            group: { id: 'g1', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: false,
        });
        // La primera carga no trae el grupo; la de después del alta, sí (es lo que hace la pestaña
        // al refrescarse).
        loadPersonasMock.mockResolvedValueOnce({ groups: [], people: [], profiles: {} });
        loadPersonasMock.mockResolvedValue(DATOS);

        const hoja = await abrirHoja();

        escribirCodigo('k7p2qx');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        const confirmacion = await screen.findByTestId('join-sheet-done');

        expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'yo' });
        expect(confirmacion).toHaveTextContent('Ya estás en «Familia Martín»');
        // La pestaña se ha vuelto a cargar: el grupo nuevo ya está en «Grupos».
        expect(loadPersonasMock).toHaveBeenCalledTimes(2);
        expect(within(confirmacion).getByText('Javier')).toBeInTheDocument();
    });

    it('si el alta funcionó pero no se pueden leer sus personas, confirma igual y no invita a reintentar', async () => {
        joinGroupMock.mockResolvedValue({
            group: { id: 'g1', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: false,
        });
        loadPersonasMock.mockResolvedValueOnce({ groups: [], people: [], profiles: {} });
        loadPersonasMock.mockResolvedValue(DATOS);
        loadGroupPeopleMock.mockRejectedValueOnce(new Error('Network request failed'));
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});

        const hoja = await abrirHoja();

        escribirCodigo('k7p2qx');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));

        const confirmacion = await screen.findByTestId('join-sheet-done');

        // La membresía ya existe: P6 con su título, sin un recuento inventado ni una lista vacía.
        expect(confirmacion).toHaveTextContent('Ya estás en «Familia Martín»');
        expect(confirmacion).not.toHaveTextContent('contigo dentro');
        expect(within(confirmacion).queryByLabelText('Quiénes están en Familia Martín')).toBeNull();
        expect(screen.queryByText('Network request failed')).toBeNull();
        expect(screen.queryByTestId('join-code-input')).toBeNull();
        // Una sola alta, y la pestaña se refresca igual para que el grupo aparezca en «Grupos».
        expect(joinGroupMock).toHaveBeenCalledTimes(1);
        await waitFor(() => {
            expect(loadPersonasMock).toHaveBeenCalledTimes(2);
        });
        expect(consola).toHaveBeenCalled();
        consola.mockRestore();
    });

    it('el resultado de un alta que llega con la hoja cerrada y vuelta a abrir no cae en la nueva', async () => {
        type Alta = Awaited<ReturnType<typeof joinGroup>>;
        let terminar: (valor: Alta) => void = () => {};
        joinGroupMock.mockReturnValueOnce(
            new Promise<Alta>((resolve) => {
                terminar = resolve;
            }),
        );

        const hoja = await abrirHoja();

        escribirCodigo('k7p2qx');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));
        fireEvent.click(within(hoja).getByLabelText('Cerrar'));
        await waitFor(() => {
            expect(screen.queryByTestId('join-sheet')).toBeNull();
        });

        fireEvent.click(screen.getByLabelText('Unirme con un código'));
        await screen.findByTestId('join-sheet');

        await act(async () => {
            terminar({ group: { id: 'g1', name: 'Familia Martín', icon: '🎸' }, alreadyMember: false });
        });

        // La hoja nueva sigue en P4, vacía: ni la confirmación ni el grupo del intento anterior.
        expect(screen.queryByTestId('join-sheet-done')).toBeNull();
        expect(screen.getByTestId('join-code-input')).toHaveValue('');
    });

    it('un fallo tardío tampoco cae en la hoja reabierta, y en ella se puede unir', async () => {
        type Alta = Awaited<ReturnType<typeof joinGroup>>;
        let fallar: (motivo: Error) => void = () => {};
        joinGroupMock.mockReturnValueOnce(
            new Promise<Alta>((_resolve, reject) => {
                fallar = reject;
            }),
        );
        joinGroupMock.mockResolvedValueOnce({
            group: { id: 'g1', name: 'Familia Martín', icon: '🎸' },
            alreadyMember: false,
        });

        const hoja = await abrirHoja();

        escribirCodigo('k7p2qx');
        fireEvent.click(within(hoja).getByLabelText('Unirme al grupo'));
        fireEvent.click(within(hoja).getByLabelText('Cerrar'));
        await waitFor(() => {
            expect(screen.queryByTestId('join-sheet')).toBeNull();
        });

        fireEvent.click(screen.getByLabelText('Unirme con un código'));
        const nueva = await screen.findByTestId('join-sheet');

        await act(async () => {
            fallar(new Error('Ese código no existe'));
        });

        expect(screen.queryByTestId('join-sheet-error')).toBeNull();

        escribirCodigo('k7p2qx');
        fireEvent.click(within(nueva).getByLabelText('Unirme al grupo'));

        expect(await screen.findByTestId('join-sheet-done')).toHaveTextContent('Ya estás en «Familia Martín»');
        expect(joinGroupMock).toHaveBeenCalledTimes(2);
    });
});

describe('«Pegar el código»', () => {
    function portapapeles(value: { readText?: () => Promise<string> }) {
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: vi.fn(), ...value },
            writable: true,
            configurable: true,
        });
    }

    it('llena el campo con el código del portapapeles', async () => {
        portapapeles({ readText: vi.fn().mockResolvedValue(' k7p2qx ') });
        const hoja = await abrirHoja();

        fireEvent.click(within(hoja).getByLabelText('Pegar el código'));

        await waitFor(() => {
            expect(screen.getByTestId('join-code-input')).toHaveValue('K7P2QX');
        });
    });

    it('entiende un enlace de invitación pegado', async () => {
        portapapeles({
            readText: vi.fn().mockResolvedValue('https://murodeseos.app/groups/join?code=K7P2QX'),
        });
        const hoja = await abrirHoja();

        fireEvent.click(within(hoja).getByLabelText('Pegar el código'));

        await waitFor(() => {
            expect(screen.getByTestId('join-code-input')).toHaveValue('K7P2QX');
        });
    });

    it('sin portapapeles lo dice y no rompe nada', async () => {
        // Lo que hay en un navegador que lo esconde: `clipboard` sin `readText`.
        portapapeles({});
        const hoja = await abrirHoja();

        fireEvent.click(within(hoja).getByLabelText('Pegar el código'));

        expect(
            await screen.findByText('Este navegador no deja leer el portapapeles. Escribe el código a mano.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('join-code-input')).toHaveValue('');
        expect(screen.getByTestId('join-sheet')).toBeInTheDocument();
    });

    it('si el portapapeles trae otra cosa, lo dice y no escribe basura', async () => {
        portapapeles({ readText: vi.fn().mockResolvedValue('la lista de la compra') });
        const hoja = await abrirHoja();

        fireEvent.click(within(hoja).getByLabelText('Pegar el código'));

        expect(
            await screen.findByText('El portapapeles no trae un código de 6 caracteres. Escribe el código a mano.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('join-code-input')).toHaveValue('');
    });
});

describe('escritorio: el campo en línea de D1 usa la misma lógica (D1)', () => {
    beforeEach(() => {
        anchoDeVentana(1280);
    });

    it('la tarjeta «Crear o unirme» trae «¿Tienes un código?», su campo, su botón y su pista', async () => {
        await pintar();

        expect(screen.getByText('¿Tienes un código?')).toBeInTheDocument();
        expect(screen.getByTestId('join-inline-input')).toHaveAttribute('placeholder', 'Ej.: K7P2QX');
        expect(screen.getByLabelText('Unirme con el código')).toBeInTheDocument();
        expect(
            screen.getByText('6 letras y números. El código te lo pasa quien te invita.'),
        ).toBeInTheDocument();
    });

    it('un código que existe se une con la misma llamada y confirma en la hoja', async () => {
        joinGroupMock.mockResolvedValue({
            group: { id: 'g3', name: 'Pádel del martes', icon: '🎾' },
            alreadyMember: true,
        });
        loadPersonasMock.mockResolvedValue(PADEL);

        await pintar();
        fireEvent.change(screen.getByTestId('join-inline-input'), { target: { value: 'k7p2qx' } });
        fireEvent.click(screen.getByLabelText('Unirme con el código'));

        const confirmacion = await screen.findByTestId('join-sheet-done');

        expect(joinGroupMock).toHaveBeenCalledWith({ groupCode: 'K7P2QX', userId: 'yo' });
        // Una sola llamada por envío: `submitOnOpen` no puede mandar dos veces (sonda del verificador de T6b).
        expect(joinGroupMock).toHaveBeenCalledTimes(1);
        expect(confirmacion).toHaveTextContent('Ya estás en «Pádel del martes»');
        // Y el estado de error/already se enseña en la misma hoja, no en la tarjeta.
        expect(screen.getByTestId('join-sheet')).toBeInTheDocument();
    });

    it('un código que no existe enseña P5 en la hoja y conserva lo escrito en la tarjeta', async () => {
        joinGroupMock.mockRejectedValue(new Error('Código incorrecto o grupo no encontrado'));

        await pintar();
        fireEvent.change(screen.getByTestId('join-inline-input'), { target: { value: 'P4X9ZT' } });
        fireEvent.click(screen.getByLabelText('Unirme con el código'));

        const aviso = await screen.findByTestId('join-sheet-error');

        expect(aviso).toHaveTextContent('Ese código no existe');
        expect(screen.getByTestId('join-inline-input')).toHaveValue('P4X9ZT');
    });

    it('el campo vacío no manda nada, ni desde la tarjeta', async () => {
        await pintar();

        fireEvent.click(screen.getByLabelText('Unirme con el código'));

        expect(joinGroupMock).not.toHaveBeenCalled();
        expect(screen.getByTestId('join-inline-notice')).toHaveTextContent(
            'Escribe el código de 6 caracteres que te han pasado.',
        );
        expect(screen.queryByTestId('join-sheet')).toBeNull();
    });
});

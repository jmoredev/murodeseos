import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupsTab } from '@/components/GroupsTab';
import { TourTargetProvider, useTourTargetRegistry } from '@/components/tour/TourTargetProvider';
import { leaveGroup } from '@/lib/group-utils';
import type { PersonasData } from '@/lib/people/load';
import type { TargetRegistry } from '@/lib/tour/targets';

/**
 * La pestaña «Personas» (07 · T6a · S4, S7, S17).
 *
 * Lo que se ancla aquí es lo que el tramo promete, a través de la interfaz: el selector que abre en
 * «Personas» y recuerda la última vista en el dispositivo, cada persona **una sola vez** y sin ti,
 * los deseos que puedes ver, sus grupos como enlaces **fuera** del enlace de la persona, la fecha
 * que se acerca, los grupos por su nombre público, la búsqueda por vista con su salto, los dos
 * estados vacíos y las dos columnas de escritorio.
 *
 * La carga se sustituye por su doble: `loadPersonas` tiene sus propias pruebas
 * (`__tests__/people/load.test.ts`), y aquí lo que se mide es la pantalla.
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

vi.mock('@/lib/people/load', () => ({
    loadPersonas: loadPersonasMock,
    EMPTY_PERSONAS_DATA: { groups: [], people: [], profiles: {} },
}));

/** «Hoy» y una fecha a siete días: la línea de «la próxima» sin depender del calendario real. */
function dateInDays(days: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + days);
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');

    return `2000-${mes}-${dia}`;
}

/** Las palabras del artboard para una fecha a siete días: «Su santo, el 3 de diciembre». */
function dayMonthInDays(days: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + days);
    const meses = [
        'enero',
        'febrero',
        'marzo',
        'abril',
        'mayo',
        'junio',
        'julio',
        'agosto',
        'septiembre',
        'octubre',
        'noviembre',
        'diciembre',
    ];

    return `${fecha.getDate()} de ${meses[fecha.getMonth()]}`;
}

/**
 * `localStorage` no existe en este entorno: Node define un global que queda deshabilitado sin
 * `--localstorage-file`, y el setup del repo sólo mockea `sessionStorage`. Se define aquí, antes de
 * que la pestaña lea nada, como hace `__tests__/whats-new-modal.test.tsx`.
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
        { id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 6, isAdmin: true, adminCount: 1, memberIds: ['yo', 'javier', 'marta'] },
        { id: 'g2', name: 'Amigos de la Uni', icon: '📚', memberCount: 4, isAdmin: false, adminCount: 1, memberIds: ['yo', 'javier'] },
    ],
    people: [
        {
            id: 'javier',
            name: 'Javier',
            avatar: '🐼',
            wishCount: 4,
            groupIds: ['g1', 'g2'],
        },
        {
            id: 'marta',
            name: 'Marta',
            avatar: '📚',
            wishCount: 1,
            groupIds: ['g1'],
        },
        {
            id: 'carmen',
            name: 'Abuela Carmen',
            realName: 'Carmen',
            avatar: '👵',
            wishCount: 0,
            groupIds: ['g2'],
        },
    ],
    profiles: {
        javier: { id: 'javier', display_name: 'Javier', avatar_url: '🐼', name_day: dateInDays(7), birth_date: null },
        marta: { id: 'marta', display_name: 'Marta', avatar_url: '📚', name_day: null, birth_date: null },
        carmen: { id: 'carmen', display_name: 'Carmen', avatar_url: '👵', name_day: null, birth_date: null },
    },
};

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    loadPersonasMock.mockResolvedValue(DATOS);
    // El móvil es la forma principal de la pestaña: 390 px, como el artboard.
    anchoDeVentana(390);
});

afterEach(() => {
    if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
});

async function pintar(userId = 'yo') {
    const utils = render(<GroupsTab userId={userId} />);

    await waitFor(() => {
        expect(screen.queryByTestId('personas-loading')).toBeNull();
    });

    return utils;
}

describe('abre en «Personas»', () => {
    it('enseña el selector con las dos vistas y «Personas» elegida', async () => {
        await pintar();

        const selector = screen.getByRole('tablist', { name: 'Ver personas o ver grupos' });

        expect(within(selector).getByRole('tab', { name: 'Personas' })).toHaveAttribute('aria-selected', 'true');
        expect(within(selector).getByRole('tab', { name: 'Grupos' })).toHaveAttribute('aria-selected', 'false');
        expect(screen.getByTestId('personas-panel-people')).toBeInTheDocument();
        expect(screen.queryByTestId('personas-panel-groups')).toBeNull();
    });

    it('la cabecera cuenta personas y grupos como el artboard', async () => {
        await pintar();

        expect(screen.getByTestId('personas-count')).toHaveTextContent('3 personas en 2 grupos');
    });
});

describe('«Personas»: cada persona una vez, sin ti', () => {
    it('la persona que está en dos grupos sale una sola vez', async () => {
        await pintar();

        expect(screen.getAllByTestId('person-name-javier')).toHaveLength(1);
        // Y lleva sus dos grupos, cada uno como enlace.
        expect(screen.getByTestId('person-group-javier-g1')).toBeInTheDocument();
        expect(screen.getByTestId('person-group-javier-g2')).toBeInTheDocument();
    });

    it('tú no sales en la lista', async () => {
        await pintar();

        expect(screen.queryByTestId('person-yo')).toBeNull();
        expect(screen.queryByTestId('person-name-yo')).toBeNull();
    });

    it('dice los deseos que puedes ver, y el cero con palabras', async () => {
        loadPersonasMock.mockResolvedValue({
            ...DATOS,
            people: [
                { ...DATOS.people[0], wishCount: 4 },
                { id: 'andres', name: 'Andrés', wishCount: 1, groupIds: ['g1'] },
                { id: 'pablo', name: 'Pablo', wishCount: 0, groupIds: ['g1'] },
            ],
            profiles: {},
        });

        await pintar();

        expect(screen.getByTestId('person-wishes-javier')).toHaveTextContent('4 deseos');
        expect(screen.getByTestId('person-wishes-andres')).toHaveTextContent('1 deseo');
        expect(screen.getByTestId('person-wishes-pablo')).toHaveTextContent('Sin deseos todavía');
    });

    it('la fecha que se acerca lleva los días; la que no, sólo el día', async () => {
        const lejos = new Date();
        lejos.setDate(lejos.getDate() + 120);
        const mes = String(lejos.getMonth() + 1).padStart(2, '0');
        const dia = String(lejos.getDate()).padStart(2, '0');

        loadPersonasMock.mockResolvedValue({
            ...DATOS,
            people: [
                { id: 'javier', name: 'Javier', wishCount: 4, groupIds: ['g1'] },
                { id: 'pablo', name: 'Pablo', wishCount: 0, groupIds: ['g1'] },
            ],
            profiles: {
                javier: { id: 'javier', name_day: dateInDays(7), birth_date: null },
                pablo: { id: 'pablo', name_day: `2000-${mes}-${dia}`, birth_date: null },
            },
        });

        await pintar();

        expect(screen.getByTestId('person-celebration-javier')).toHaveTextContent(
            `La próxima: su santo, el ${dayMonthInDays(7)} · faltan 7 días`,
        );
        expect(screen.getByTestId('person-celebration-pablo')).toHaveTextContent(
            `Su santo, el ${lejos.getDate()} de ${
                ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][lejos.getMonth()]
            }`,
        );
    });

    it('sin fechas lo dice: «Sin fechas todavía»', async () => {
        await pintar();

        expect(screen.getByTestId('person-celebration-carmen')).toHaveTextContent('Sin fechas todavía');
    });

    it('el alias manda en el nombre y el público se conserva detrás', async () => {
        await pintar();

        expect(screen.getByTestId('person-name-carmen')).toHaveTextContent('Abuela Carmen');
        expect(screen.getByText('Carmen · solo la llamas así tú')).toBeInTheDocument();
    });

    it('los grupos son enlaces de verdad y no van dentro del enlace de la persona', async () => {
        await pintar();

        const etiqueta = screen.getByTestId('person-group-javier-g1');
        expect(etiqueta).toHaveAttribute('aria-label', 'Abrir el grupo Familia Martín');

        // Ni un solo enlace dentro de otro enlace: el toque interior se comería el exterior.
        const enlaces = Array.from(document.querySelectorAll('a, [role="link"]'));
        const anidados = enlaces.filter((enlace) => enlaces.some((otro) => otro !== enlace && enlace.contains(otro)));

        expect(anidados.map((enlace) => enlace.getAttribute('data-testid') ?? enlace.getAttribute('aria-label'))).toEqual(
            [],
        );
    });

    it('tocar a la persona abre su lista, como hasta ahora', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('person-javier'));

        expect(routerMocks.push).toHaveBeenCalledWith({
            pathname: '/wishlist/[id]',
            params: { id: 'javier', name: 'Javier' },
        });
    });
});

describe('«Grupos»: el nombre público, sin alias', () => {
    it('cada grupo dice su nombre, cuántas personas sois y si administras', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        expect(screen.getByTestId('group-row-g1')).toHaveAccessibleName('Familia Martín, 6 participantes');
        expect(screen.getByTestId('group-meta-g1')).toHaveTextContent('6 personas · administras tú');
        expect(screen.getByTestId('group-meta-g2')).toHaveTextContent('4 personas');
    });

    it('el alias de grupo ya no se lee ni se edita en ninguna parte', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        expect(screen.queryByLabelText('Editar alias del grupo')).toBeNull();
        expect(screen.queryByLabelText(/alias del grupo/i)).toBeNull();
        expect(screen.queryByText('Cambiar alias')).toBeNull();
    });

    it('los grupos no dicen «entraste con un código» (no se guarda)', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        expect(screen.queryByText(/entraste con un código/i)).toBeNull();
    });

    it('cada fila abre la ficha del grupo', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));
        fireEvent.click(screen.getByTestId('group-row-g1'));

        expect(routerMocks.push).toHaveBeenCalledWith('/groups/g1');
    });
});

describe('la búsqueda es de cada vista, con salto a la otra', () => {
    it('el campo dice dónde busca y cambia con la vista', async () => {
        await pintar();

        expect(screen.getByTestId('personas-search')).toHaveAttribute('placeholder', 'Buscar en tus personas');

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        expect(screen.getByTestId('personas-search')).toHaveAttribute('placeholder', 'Buscar en tus grupos');
    });

    it('filtra las personas y ofrece el salto a los grupos con la misma palabra', async () => {
        await pintar();

        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'mar' } });

        expect(screen.getByTestId('person-name-marta')).toBeInTheDocument();
        expect(screen.queryByTestId('person-name-javier')).toBeNull();

        // «mar» coincide con la persona Marta y con el grupo «Familia Martín»: la línea dice
        // cuántos grupos hay allí y salta con la misma palabra (07 · P2).
        expect(screen.getByTestId('personas-cross-view')).toHaveTextContent('1 grupo coincide con «mar» en «Grupos»');
    });

    it('sin resultados en la vista abierta, conserva el texto y ofrece limpiar y saltar (P9)', async () => {
        await pintar();

        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'bici' } });

        expect(screen.getByTestId('personas-no-results')).toBeInTheDocument();
        expect(screen.getByText('Nadie se llama así')).toBeInTheDocument();
        expect(screen.getByTestId('personas-search')).toHaveValue('bici');
        // El vacío trae su propio «Limpiar la búsqueda», aparte de la X del campo.
        const vacio = within(screen.getByTestId('personas-no-results'));

        expect(vacio.getByRole('button', { name: 'Limpiar la búsqueda' })).toBeInTheDocument();

        // Limpiar devuelve la lista entera.
        fireEvent.click(vacio.getByRole('button', { name: 'Limpiar la búsqueda' }));
        expect(screen.getByTestId('person-name-javier')).toBeInTheDocument();
    });

    it('sin resultados dice las palabras del artboard en «Personas», no «0 personas» (S4, P9)', async () => {
        await pintar();

        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'bici' } });

        // 07 · P9 (artboard, línea 1544): «Ningún resultado para «bici» en personas».
        expect(screen.getByText('Ningún resultado para «bici» en personas')).toBeInTheDocument();
        expect(screen.queryByText(/^0 personas/)).toBeNull();
    });

    it('sin resultados dice las palabras del artboard en «Grupos» (S4, P9)', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));
        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'zzz' } });

        expect(screen.getByText('Ningún resultado para «zzz» en grupos')).toBeInTheDocument();
        expect(screen.queryByText(/^0 grupos/)).toBeNull();
    });

    it('el salto lleva la palabra escrita a la otra vista', async () => {
        await pintar();

        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'mar' } });
        fireEvent.click(screen.getByTestId('personas-cross-view'));

        expect(screen.getByTestId('personas-panel-groups')).toBeInTheDocument();
        expect(screen.getByTestId('personas-search')).toHaveValue('mar');
        expect(screen.getByTestId('group-row-g1')).toBeInTheDocument();
        expect(screen.queryByTestId('group-row-g2')).toBeNull();
    });

    it('el salto aterriza en la búsqueda que anuncia, no en la que ya tenía la otra vista (R3-002)', async () => {
        await pintar();

        // En «Personas» escribo «mar»: la línea anuncia «1 grupo coincide con «mar» en «Grupos»».
        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'mar' } });
        expect(screen.getByTestId('personas-cross-view')).toHaveTextContent(
            '1 grupo coincide con «mar» en «Grupos»',
        );

        // La vista de destino ya tenía una búsqueda propia, distinta de la que se anuncia.
        fireEvent.click(screen.getByTestId('personas-view-groups'));
        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'amig' } });
        expect(screen.getByTestId('group-row-g2')).toBeInTheDocument();
        expect(screen.queryByTestId('group-row-g1')).toBeNull();

        // Vuelvo a «Personas» (su «mar» sigue ahí) y salto: lo que encuentro es lo anunciado.
        fireEvent.click(screen.getByTestId('personas-view-people'));
        fireEvent.click(screen.getByTestId('personas-cross-view'));

        expect(screen.getByTestId('personas-search')).toHaveValue('mar');
        expect(screen.getByTestId('group-row-g1')).toBeInTheDocument();
        expect(screen.queryByTestId('group-row-g2')).toBeNull();
    });
});

describe('la última vista se recuerda en el dispositivo', () => {
    it('al volver, sigue en la vista que dejaste', async () => {
        const { unmount } = await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));
        expect(localStorage.getItem('murodeseos.personas.lastView')).toBe('groups');

        unmount();
        await pintar();

        expect(screen.getByTestId('personas-panel-groups')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: 'Grupos' })).toHaveAttribute('aria-selected', 'true');
    });

    it('sin nada guardado abre en «Personas»', async () => {
        await pintar();

        expect(localStorage.getItem('murodeseos.personas.lastView')).toBeNull();
        expect(screen.getByTestId('personas-panel-people')).toBeInTheDocument();
    });
});

describe('los estados vacíos', () => {
    it('sin grupos: tres pasos, las dos acciones y la salida por Mi lista (P8)', async () => {
        loadPersonasMock.mockResolvedValue({ groups: [], people: [], profiles: {} });

        await pintar();

        expect(screen.getByTestId('personas-empty')).toBeInTheDocument();
        expect(screen.getByText('Aquí verás a las personas de tus grupos')).toBeInTheDocument();
        expect(screen.getByText('Crea un grupo: familia, amigos…')).toBeInTheDocument();
        expect(screen.getByText('Comparte su código o su enlace.')).toBeInTheDocument();
        expect(screen.getByText('Cada uno apunta lo que quiere.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Crear un grupo' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Unirme con un código' })).toBeInTheDocument();
        expect(
            screen.getByText('Sin grupos también funciona: tu lista y tus deseos siguen en «Mi lista».'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('personas-count')).toHaveTextContent('Nadie todavía · 0 grupos');
    });

    it('sin grupos, las dos acciones se pintan una sola vez en «Grupos» (P8, móvil)', async () => {
        loadPersonasMock.mockResolvedValue({ groups: [], people: [], profiles: {} });

        await pintar();
        fireEvent.click(screen.getByTestId('personas-view-groups'));

        // El artboard P8 pinta «Crear un grupo» y «Unirme con un código» **una vez**: el vacío ya
        // trae las suyas y el bloque de acciones no las repite.
        expect(screen.getAllByLabelText('Crear un grupo')).toHaveLength(1);
        expect(screen.getAllByLabelText('Unirme con un código')).toHaveLength(1);
    });

    it('sin grupos, las dos acciones se pintan una sola vez en «Personas» (P8, móvil)', async () => {
        loadPersonasMock.mockResolvedValue({ groups: [], people: [], profiles: {} });

        await pintar();

        expect(screen.getAllByLabelText('Crear un grupo')).toHaveLength(1);
        expect(screen.getAllByLabelText('Unirme con un código')).toHaveLength(1);
    });

    it('con grupos pero sin nadie más, no pide crear otro grupo', async () => {
        // Tienes un grupo en el que estás tú solo: el vacío de P8 diría «crea un grupo» a quien ya
        // lo ha hecho, así que aquí se explica qué va a aparecer y se deja invitar.
        loadPersonasMock.mockResolvedValue({
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 1, isAdmin: true, adminCount: 1, memberIds: ['yo'] }],
            people: [],
            profiles: {},
        });

        await pintar();

        expect(screen.getByTestId('personas-empty-alone')).toBeInTheDocument();
        expect(screen.getByText('Todavía no hay nadie más')).toBeInTheDocument();
        expect(screen.queryByTestId('personas-empty')).toBeNull();
    });

    it('con un solo grupo, «Invitar a alguien» abre la hoja común con su código (R3-001)', async () => {
        // El verbo es el del artboard 04 —«Invitar a alguien», nota 4: «no pregunta nada y abre
        // directamente el enlace y el código»—, no el de unirse al grupo de otra persona. Desde
        // T7e abre la **misma** hoja que la ficha y que el «Compartir grupo» de la fila (S18).
        loadPersonasMock.mockResolvedValue({
            groups: [{ id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 1, isAdmin: true, adminCount: 1, memberIds: ['yo'] }],
            people: [],
            profiles: {},
        });
        const user = userEvent.setup();

        await pintar();

        // Ni la etiqueta accesible ni el texto visible dicen «unirme»: la acción es invitar.
        expect(screen.queryByRole('button', { name: 'Unirme con un código' })).toBeNull();
        await user.click(screen.getByRole('button', { name: 'Invitar a alguien' }));

        expect(await screen.findByTestId('group-invite-sheet')).toBeInTheDocument();
        expect(screen.getByLabelText('Código de «Familia Martín»')).toHaveValue('g1');
        expect(screen.getByLabelText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByLabelText('Copiar código')).toBeInTheDocument();
    });

    it('con varios grupos, invitar lleva a la lista, donde cada grupo comparte su código', async () => {
        // El código es de cada grupo: con más de uno no hay nada que elegir por ti, así que la
        // acción abre la vista «Grupos», donde cada fila tiene su «Compartir grupo».
        loadPersonasMock.mockResolvedValue({ ...DATOS, people: [], profiles: {} });

        await pintar();
        fireEvent.click(screen.getByRole('button', { name: 'Invitar a alguien' }));

        expect(screen.getByTestId('personas-panel-groups')).toBeInTheDocument();
        expect(within(screen.getByTestId('group-item-g1')).getByLabelText('Compartir grupo')).toBeInTheDocument();
    });

    it('«Unirme con un código» abre la hoja del artboard y no navega (T6b, S17)', async () => {
        loadPersonasMock.mockResolvedValue({ groups: [], people: [], profiles: {} });

        await pintar();

        // Desde T6b la acción abre la hoja con los textos del artboard; la ruta de siempre sigue
        // siendo la de las invitaciones (S7), pero ya no es adonde lleva este botón.
        fireEvent.click(screen.getByRole('button', { name: 'Unirme con un código' }));

        expect(await screen.findByTestId('join-sheet')).toBeInTheDocument();
        expect(routerMocks.push).not.toHaveBeenCalledWith('/groups/join');
    });
});

describe('escritorio: dos columnas sin selector (D1)', () => {
    it('enseña «Tus personas» y «Tus grupos» a la vez', async () => {
        anchoDeVentana(1280);

        await pintar();

        expect(screen.getByRole('heading', { name: 'Tus personas' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Tus grupos' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Crear o unirme' })).toBeInTheDocument();
        // Sin selector: las dos listas se ven a la vez.
        expect(screen.queryByRole('tablist', { name: 'Ver personas o ver grupos' })).toBeNull();
    });

    it('lista las personas y los grupos en la misma pantalla', async () => {
        anchoDeVentana(1280);

        await pintar();

        expect(screen.getByTestId('person-name-javier')).toBeInTheDocument();
        expect(screen.getByTestId('group-row-g1')).toBeInTheDocument();
    });

    it('sin resultados dice las palabras del artboard también en escritorio (S4, P9)', async () => {
        anchoDeVentana(1280);

        await pintar();

        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'bici' } });

        expect(screen.getByText('Ningún resultado para «bici» en personas')).toBeInTheDocument();
        expect(screen.queryByText(/^0 personas/)).toBeNull();
    });

    it('sin grupos, las dos acciones se pintan una sola vez en escritorio (P8, D1)', async () => {
        anchoDeVentana(1280);
        loadPersonasMock.mockResolvedValue({ groups: [], people: [], profiles: {} });

        await pintar();

        expect(screen.getAllByLabelText('Crear un grupo')).toHaveLength(1);
        // En D1 el campo de código y su botón viven en la tarjeta «Crear o unirme» (T6b): un solo
        // sitio, como las acciones de P8.
        expect(screen.getAllByLabelText('Unirme con el código')).toHaveLength(1);
        expect(screen.getByText('¿Tienes un código?')).toBeInTheDocument();
    });

    it('sin personas pero con grupos, la invitación no se repite: cada grupo comparte su código', async () => {
        // D1 enseña la columna «Tus grupos» a la vez, y cada fila lleva su «Compartir grupo»: el
        // vacío de «Tus personas» no repite la acción (la misma regla que P8 con `actions={null}`).
        anchoDeVentana(1280);
        loadPersonasMock.mockResolvedValue({ ...DATOS, people: [], profiles: {} });

        await pintar();

        expect(screen.getByTestId('personas-empty-alone')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Invitar a alguien' })).toBeNull();
        expect(within(screen.getByTestId('group-item-g1')).getByLabelText('Compartir grupo')).toBeInTheDocument();
    });

    it('si la carga falla lo dice, en vez de enseñar una cuenta vacía (R3-001)', async () => {
        // El escritorio salía antes por su rama y se dejaba el aviso detrás: un fallo de carga se
        // veía como «no tienes a nadie», que es justo lo que el aviso existe para evitar.
        anchoDeVentana(1280);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        loadPersonasMock.mockRejectedValue(new Error('Database error'));

        await pintar();

        expect(screen.getByTestId('personas-error')).toHaveTextContent(
            'No se han podido cargar tus grupos. Vuelve a entrar en la pestaña.',
        );

        consoleError.mockRestore();
    });

    it('no ofrece el salto a la otra columna, porque las dos están a la vista (R3-003, D1)', async () => {
        anchoDeVentana(1280);

        await pintar();

        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'mar' } });

        // Sin salto: en D1 no hay nada a lo que saltar.
        expect(screen.queryByTestId('personas-cross-view')).toBeNull();
        // Y la columna de grupos sigue entera: sin buscador de grupos a la vista, no puede quedar
        // filtrada por una búsqueda que nadie puede ver ni limpiar.
        expect(screen.getByTestId('group-row-g1')).toBeInTheDocument();
        expect(screen.getByTestId('group-row-g2')).toBeInTheDocument();
    });

    it('el vacío de una búsqueda sin resultados en escritorio no manda a filtrar la otra columna (R3-003)', async () => {
        anchoDeVentana(1280);

        await pintar();

        // «fam» no coincide con ninguna persona y sí con el grupo «Familia Martín».
        fireEvent.change(screen.getByTestId('personas-search'), { target: { value: 'fam' } });

        const vacio = within(screen.getByTestId('personas-no-results'));

        expect(vacio.queryByRole('button', { name: 'Buscar «fam» en tus grupos' })).toBeNull();
        expect(screen.getByTestId('group-row-g1')).toBeInTheDocument();
        expect(screen.getByTestId('group-row-g2')).toBeInTheDocument();
    });
});

describe('permisos: la hoja «Opciones» es la misma para todos y cambia por dentro (S18, L61)', () => {
    it('las dos filas llevan el ⋮ y la del grupo que no administras no ofrece administrar', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        // T7d: el ⋮ abre la hoja «Opciones» de la ficha y lo ve **todo el mundo** (quien no
        // administra tiene ahí los avisos y «Salir del grupo»). Lo que cambia con el papel son las
        // filas de dentro, no el botón.
        expect(within(screen.getByTestId('group-item-g1')).getByLabelText('Opciones del grupo Familia Martín')).toBeInTheDocument();
        expect(within(screen.getByTestId('group-item-g2')).getByLabelText('Opciones del grupo Amigos de la Uni')).toBeInTheDocument();

        fireEvent.click(within(screen.getByTestId('group-item-g2')).getByLabelText('Opciones del grupo Amigos de la Uni'));

        expect(screen.getByText('Opciones de Amigos de la Uni')).toBeInTheDocument();
        expect(screen.getByLabelText('Avisos de este grupo')).toBeInTheDocument();
        expect(screen.getByLabelText('Salir del grupo')).toBeInTheDocument();
        expect(screen.queryByLabelText('Cambiar el nombre del grupo')).toBeNull();
        expect(screen.queryByLabelText('Eliminar el grupo')).toBeNull();
    });

    it('compartir sigue estando para quien no administra', async () => {
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        expect(within(screen.getByTestId('group-item-g2')).getByLabelText('Compartir grupo')).toBeInTheDocument();
    });
});

describe('mientras carga', () => {
    it('enseña el esqueleto y no una rueda', async () => {
        let resolver: (datos: PersonasData) => void = () => {};
        loadPersonasMock.mockReturnValue(new Promise<PersonasData>((resolve) => {
            resolver = resolve;
        }));

        render(<GroupsTab userId="yo" />);

        expect(screen.getByTestId('personas-loading')).toBeInTheDocument();
        expect(screen.queryByText('Cargando grupos...')).toBeNull();

        await act(async () => {
            resolver(DATOS);
        });

        await waitFor(() => {
            expect(screen.queryByTestId('personas-loading')).toBeNull();
        });
    });
});

describe('los objetivos del tour siguen ahí (S7)', () => {
    function SondaDeRegistro({ registroRef }: { registroRef: { current: TargetRegistry | null } }) {
        registroRef.current = useTourTargetRegistry();
        return null;
    }

    it('registra la lista de grupos, unirse y crear', async () => {
        const registroRef: { current: TargetRegistry | null } = { current: null };

        render(
            <TourTargetProvider>
                <SondaDeRegistro registroRef={registroRef} />
                <GroupsTab userId="yo" />
            </TourTargetProvider>,
        );

        await waitFor(() => {
            expect(screen.queryByTestId('personas-loading')).toBeNull();
        });

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        await act(async () => {
            await registroRef.current?.refresh();
        });

        for (const id of ['grupos-lista', 'grupos-unirse', 'grupos-crear']) {
            expect(registroRef.current?.measure(id), `El objetivo «${id}» no se ha registrado`).not.toBeNull();
        }
    });
});

describe('datos de ejemplo del tour (S17)', () => {
    it('pinta el grupo de ejemplo y no pregunta por los datos reales', async () => {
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

        expect(screen.getByTestId('tour-demo-groups')).toBeInTheDocument();
        expect(screen.getByText('Bienvenida')).toBeInTheDocument();
        expect(screen.getByText('4 participantes')).toBeInTheDocument();
        expect(loadPersonasMock).not.toHaveBeenCalled();
        // Sin administración: el grupo del tour no existe, no hay nada que compartir ni opciones
        // que abrir (la hoja escribe en la base).
        expect(screen.queryByLabelText('Opciones del grupo Bienvenida')).toBeNull();
    });
});

describe('administración desde «Grupos» (T7d: la hoja «Opciones» de la ficha)', () => {
    it('compartir sigue abriendo el código del grupo, con la hoja común de T7e', async () => {
        const user = userEvent.setup();
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));
        await user.click(within(screen.getByTestId('group-item-g1')).getByLabelText('Compartir grupo'));

        expect(await screen.findByTestId('group-invite-sheet')).toBeInTheDocument();
        expect(screen.getByLabelText('Código de «Familia Martín»')).toHaveValue('g1');
        expect(screen.queryByText('Invita a tus amigos')).toBeNull();
    });

    it('salir del grupo desde la pestaña quita su fila y a quien sólo estaba en él', async () => {
        vi.mocked(leaveGroup).mockResolvedValue(true);
        await pintar();

        fireEvent.click(screen.getByTestId('personas-view-groups'));

        // El ⋮ de la fila abre la misma hoja que la ficha; quien no administra tiene ahí «Salir».
        fireEvent.click(within(screen.getByTestId('group-item-g2')).getByLabelText('Opciones del grupo Amigos de la Uni'));
        fireEvent.click(screen.getByLabelText('Salir del grupo'));

        // La hoja es la del artboard 12, con el código para volver a entrar.
        expect(screen.getByText('¿Salir de «Amigos de la Uni»?')).toBeInTheDocument();
        expect(
            screen.getByText(
                'Dejarás de ver las listas de este grupo. Volverás a entrar con el código g2 cuando quieras.',
            ),
        ).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText('Salir del grupo'));

        await waitFor(() => {
            expect(screen.queryByTestId('group-item-g2')).toBeNull();
        });

        expect(leaveGroup).toHaveBeenCalledWith('g2', 'yo');

        // El grupo se va con quien sólo estaba en él: Carmen no es una persona de la lista.
        fireEvent.click(screen.getByTestId('personas-view-people'));
        expect(screen.queryByTestId('person-name-carmen')).toBeNull();
        // Y quien seguía en el otro grupo se queda.
        expect(screen.getByTestId('person-name-javier')).toBeInTheDocument();
    });
});

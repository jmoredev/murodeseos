import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupPageScreen } from '@/components/groups/page/GroupPageScreen';
import { buildGroupPage, type GroupPageData } from '@/lib/groups/group-page';

/**
 * La ficha de grupo, desde su interfaz (artboard 04 · T7b · S4, S7, S18).
 *
 * Lo que se ancla aquí, y por qué:
 *
 * - **Las palabras del artboard, literales**: «Familia Martín», «6 participantes · Tú lo
 *   administras», «Invitar a alguien», «Opciones», «Próximas celebraciones», «La próxima», «Faltan
 *   7 días», «Participantes», «6 personas», «Tú · Administras el grupo», «Mi lista», «4 deseos»,
 *   «Su santo · 3 de diciembre», «Sin fechas todavía», «Sin deseos todavía», y en escritorio
 *   «Cada tarjeta abre su lista», «Ver su lista» / «Ver mi lista», «Invita a alguien», «Código de
 *   «Familia Martín»», «Copiar enlace» y «Copiar código».
 * - **La cabecera vieja se ha ido**: no hay «Detalles del grupo» ni la tarjeta «Código: …».
 * - **Cada fila abre su lista**: la de los demás, `/wishlist/[id]`; la tuya, tu lista (`?tab=wishlist`).
 * - **Lo que los e2e siguen buscando**: el nombre accesible «Opciones del grupo Familia Martín»
 *   del botón «Opciones» (T7d: el mismo que el ⋮ de la fila de la pestaña) y la vuelta «Personas».
 * - **Los estados de T6a**: el esqueleto con su anuncio, el error con «Reintentar» y el grupo que no
 *   existe con su salida.
 * - **Móvil y escritorio** son dos formas del mismo contenido, medidas a 390 y 1280 px.
 *
 * Los datos salen del **modelo de verdad** (`buildGroupPage`), no de un objeto escrito a mano: si el
 * modelo cambia de palabras, esta prueba lo dice en el mismo sitio en el que la pantalla las pinta.
 */

const HOY = new Date(2026, 10, 26); // 26 de noviembre de 2026, el «hoy» del artboard.

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), dismissTo: vi.fn() }));

vi.mock('expo-router', () => ({
    useRouter: () => router,
    useLocalSearchParams: () => ({ id: 'K7P2QX' }),
    Link: ({ children }: { children: React.ReactNode }) => children,
}));

/** El evento de puntero que react-native-web escucha en un `Pressable` de verdad. */
function pulsar(elemento: HTMLElement) {
    fireEvent.click(elemento);
}

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

const originalInnerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

const MIEMBROS = [
    {
        user_id: 'yo',
        role: 'admin',
        profiles: { display_name: 'Lucía', avatar_url: '🌻', name_day: null, birth_date: null },
    },
    {
        user_id: 'javier',
        role: 'member',
        profiles: { display_name: 'Javier', avatar_url: '🎸', name_day: '2000-12-03', birth_date: '1990-12-12' },
    },
    {
        user_id: 'carmen',
        role: 'member',
        profiles: { display_name: 'Carmen', avatar_url: '👵', name_day: '2000-07-16', birth_date: null },
    },
    {
        user_id: 'pablo',
        role: 'member',
        profiles: { display_name: 'Pablo', avatar_url: '🚲', name_day: null, birth_date: '1990-01-09' },
    },
    {
        user_id: 'marta',
        role: 'member',
        profiles: { display_name: 'Marta', avatar_url: '📚', name_day: null, birth_date: '1990-02-03' },
    },
    {
        user_id: 'andres',
        role: 'member',
        profiles: { display_name: 'Andrés', avatar_url: '⚽', name_day: null, birth_date: null },
    },
];

const DESEOS = { yo: 5, javier: 4, carmen: 3, pablo: 2, marta: 6, andres: 1 };

function ficha(extra: Record<string, unknown> = {}): GroupPageData {
    return buildGroupPage({
        group: { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' },
        viewer: { id: 'yo', display_name: 'Lucía', avatar_url: '🌻' },
        members: MIEMBROS,
        aliases: { carmen: 'Abuela Carmen' },
        wishCounts: DESEOS,
        today: HOY,
        ...extra,
    });
}

function pintar(view: Parameters<typeof GroupPageScreen>[0]['view'] = { status: 'ready', data: ficha() }, props = {}) {
    return render(
        <GroupPageScreen
            view={view}
            onBack={vi.fn()}
            onRetry={vi.fn()}
            onInvite={vi.fn()}
            onOptions={vi.fn()}
            {...props}
        />,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    anchoDeVentana(390);
});

afterEach(() => {
    if (originalInnerWidth) Object.defineProperty(window, 'innerWidth', originalInnerWidth);
});

describe('la ficha en el móvil (04 · P1)', () => {
    it('dice la vuelta, el nombre, la meta y las dos acciones del artboard', () => {
        pintar();

        expect(screen.getByLabelText('Personas')).toBeInTheDocument();
        expect(screen.getByText('Familia Martín')).toBeInTheDocument();
        expect(screen.getByText('6 participantes · Tú lo administras')).toBeInTheDocument();
        expect(screen.getByText('Invitar a alguien')).toBeInTheDocument();
        expect(screen.getByText('Opciones')).toBeInTheDocument();
    });

    it('ya no enseña el subtítulo viejo ni la tarjeta del código y los participantes', () => {
        pintar();

        expect(screen.queryByText('Detalles del grupo')).toBeNull();
        expect(screen.queryByText(/^Código:/)).toBeNull();
        // El código sigue existiendo, pero donde el artboard lo pone: la tarjeta de escritorio.
        expect(screen.queryByDisplayValue('K7P2QX')).toBeNull();
    });

    it('la vuelta y las dos acciones avisan a la ruta', () => {
        const onBack = vi.fn();
        const onInvite = vi.fn();
        const onOptions = vi.fn();

        pintar({ status: 'ready', data: ficha() }, { onBack, onInvite, onOptions });

        pulsar(screen.getByLabelText('Personas'));
        expect(onBack).toHaveBeenCalledTimes(1);

        pulsar(screen.getByText('Invitar a alguien'));
        expect(onInvite).toHaveBeenCalledTimes(1);

        // El ⋮ se llama igual que el de la fila de la pestaña Grupos (T7d, L61: dos disparadores de
        // la misma hoja) y es lo que los e2e usan para llegar a los avisos del grupo.
        pulsar(screen.getByLabelText('Opciones del grupo Familia Martín'));
        expect(onOptions).toHaveBeenCalledTimes(1);
    });

    it('«Próximas celebraciones» son tres, con «La próxima» en la primera', () => {
        pintar();

        expect(screen.getByText('Próximas celebraciones')).toBeInTheDocument();

        // Cada fila dice el nombre, su clase de fecha, el día y los días que faltan. Se mira la fila
        // entera porque el nombre va en negrita dentro de la misma línea del artboard.
        const santo = screen.getByTestId('grupo-celebracion-javier-santo');
        expect(santo).toHaveTextContent('Javier · Su santo');
        expect(santo).toHaveTextContent('3 de diciembre');
        expect(santo).toHaveTextContent('Faltan 7 días');

        expect(screen.getByTestId('grupo-celebracion-javier-cumple')).toHaveTextContent(
            'Javier · Su cumpleaños',
        );
        expect(screen.getByTestId('grupo-celebracion-javier-cumple')).toHaveTextContent('Faltan 16 días');
        expect(screen.getByTestId('grupo-celebracion-pablo-cumple')).toHaveTextContent(
            'Pablo · Su cumpleaños',
        );
        expect(screen.getByTestId('grupo-celebracion-pablo-cumple')).toHaveTextContent('Faltan 44 días');

        // «La próxima» una sola vez, y en la primera.
        expect(screen.getAllByText('La próxima')).toHaveLength(1);
        expect(santo).toHaveTextContent('La próxima');
    });

    it('«Participantes» cuenta las personas y pinta cada fila como el artboard', () => {
        pintar();

        expect(screen.getByText('Participantes')).toBeInTheDocument();
        expect(screen.getByText('6 personas')).toBeInTheDocument();

        // Tu fila: el nombre, la frase de administración y «Mi lista» donde las demás llevan su cuenta.
        expect(screen.getByText('Lucía')).toBeInTheDocument();
        expect(screen.getByText('Tú · Administras el grupo')).toBeInTheDocument();
        expect(screen.getByText('Mi lista')).toBeInTheDocument();

        // Las demás: su cuenta de deseos, su fecha y el alias con el nombre real detrás.
        expect(screen.getByText('4 deseos')).toBeInTheDocument();
        expect(screen.getByText('Su santo · 3 de diciembre')).toBeInTheDocument();
        expect(screen.getByText('Abuela Carmen')).toBeInTheDocument();
        expect(screen.getByText('Carmen')).toBeInTheDocument();

        // Las palabras de T6a para lo que falta.
        expect(screen.getByText('Sin fechas todavía')).toBeInTheDocument();
    });

    it('tu fila abre tu lista y la de los demás abre la suya', () => {
        pintar();

        pulsar(screen.getByLabelText('Mi lista'));
        expect(router.push).toHaveBeenCalledWith('/?tab=wishlist');

        pulsar(screen.getByLabelText('Ver la lista de Javier'));
        expect(router.push).toHaveBeenCalledWith({
            pathname: '/wishlist/[id]',
            params: { id: 'javier', name: 'Javier' },
        });
    });

    it('sin deseos visibles no se pinta un cero: «Sin deseos todavía» (T6a)', () => {
        pintar({ status: 'ready', data: ficha({ wishCounts: {} }) });

        expect(screen.getAllByText('Sin deseos todavía').length).toBeGreaterThan(0);
    });

    it('sin fechas no hay celebraciones y la sección no se pinta vacía', () => {
        const sinFechas = ficha({
            members: [MIEMBROS[0], MIEMBROS[5]],
            aliases: {},
        });

        expect(sinFechas.celebrations).toEqual([]);
        pintar({ status: 'ready', data: sinFechas });

        expect(screen.queryByText('Próximas celebraciones')).toBeNull();
        // La ficha sigue completa: participantes y acciones están.
        expect(screen.getByText('Participantes')).toBeInTheDocument();
    });

    it('si no administras, tu fila dice «Tú» a secas (L56)', () => {
        pintar({
            status: 'ready',
            data: ficha({
                members: MIEMBROS.map((persona) =>
                    persona.user_id === 'yo' ? { ...persona, role: 'member' } : persona,
                ),
            }),
        });

        expect(screen.getByText('Tú')).toBeInTheDocument();
        expect(screen.queryByText('Tú · Administras el grupo')).toBeNull();
        expect(screen.getByText('6 participantes')).toBeInTheDocument();
    });
});

describe('la ficha en escritorio (04 · D)', () => {
    beforeEach(() => anchoDeVentana(1280));

    it('las tarjetas de la rejilla dicen qué abren', () => {
        pintar();

        expect(screen.getByText('Cada tarjeta abre su lista')).toBeInTheDocument();
        expect(screen.getAllByText('Ver su lista').length).toBe(5);
        expect(screen.getByText('Ver mi lista')).toBeInTheDocument();
        // La cuenta de tus deseos también se pinta en tu tarjeta.
        expect(screen.getByText('5 deseos')).toBeInTheDocument();
    });

    it('las celebraciones dicen el día y los días que faltan en la misma línea', () => {
        pintar();

        expect(screen.getByText('3 de diciembre · Faltan 7 días')).toBeInTheDocument();
        expect(screen.getByText('9 de enero · Faltan 44 días')).toBeInTheDocument();
        expect(screen.getByText('La próxima')).toBeInTheDocument();
    });

    it('la tarjeta «Invita a alguien» trae las palabras, el código y los dos botones', () => {
        pintar();

        expect(screen.getByText('Invita a alguien')).toBeInTheDocument();
        expect(
            screen.getByText('Comparte el enlace o el código. Quien no tenga cuenta entra igual.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Código de «Familia Martín»')).toBeInTheDocument();
        expect(screen.getByDisplayValue('K7P2QX')).toBeInTheDocument();
        expect(screen.getByText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByText('Copiar código')).toBeInTheDocument();
    });

    it('«Copiar enlace» y «Copiar código» copian de verdad y lo confirman', async () => {
        const escribir = vi.mocked(navigator.clipboard.writeText);
        escribir.mockResolvedValue(undefined);

        pintar();

        pulsar(screen.getByText('Copiar enlace'));
        expect(escribir).toHaveBeenCalledWith(expect.stringContaining('/groups/join?code=K7P2QX'));
        expect(await screen.findByText('Enlace copiado al portapapeles')).toBeInTheDocument();

        pulsar(screen.getByText('Copiar código'));
        expect(escribir).toHaveBeenCalledWith('K7P2QX');
        expect(await screen.findByText('Código copiado al portapapeles')).toBeInTheDocument();
    });
});

describe('los estados de la carga (T6a)', () => {
    it('mientras carga: el esqueleto, con su anuncio y sin rastro de la ficha vieja', () => {
        pintar({ status: 'loading' });

        expect(screen.getByTestId('grupo-loading')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Cargando el grupo');
        expect(screen.queryByText('Familia Martín')).toBeNull();
    });

    it('si la carga falla: las palabras de T6a y «Reintentar»', () => {
        const onRetry = vi.fn();
        pintar({ status: 'error' }, { onRetry });

        expect(screen.getByText('No se ha podido cargar el grupo. Inténtalo de nuevo.')).toBeInTheDocument();
        pulsar(screen.getByText('Reintentar'));
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it('si el grupo no existe: qué pasa, la causa más frecuente y una salida', () => {
        const onBack = vi.fn();
        pintar({ status: 'not-found' }, { onBack });

        expect(screen.getByText('No hemos encontrado este grupo')).toBeInTheDocument();
        expect(
            screen.getByText('Puede que lo hayan eliminado o que el enlace esté mal copiado.'),
        ).toBeInTheDocument();
        pulsar(screen.getByText('Volver a Personas'));
        expect(onBack).toHaveBeenCalledTimes(1);
    });
});

describe('el objetivo del tour (S18)', () => {
    it('el bloque de participantes se llama como la parada `grupo-participantes`', () => {
        pintar();

        const bloque = screen.getByTestId('grupo-participantes');
        expect(within(bloque).getByText('Lucía')).toBeInTheDocument();
        // El título queda justo encima, fuera del objetivo: la parada señala las tarjetas.
        expect(screen.getByTestId('grupo-participantes-titulo')).toHaveTextContent(
            'Participantes',
        );
    });

    it('el grupo de ejemplo del tour no reparte un código que no existe', () => {
        anchoDeVentana(1280);
        pintar({ status: 'ready', data: ficha() }, { demo: true });

        expect(screen.getByText('Copiar enlace')).toBeInTheDocument();
        expect(screen.getByLabelText('Copiar enlace')).toHaveAttribute('aria-disabled', 'true');
        expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    });
});

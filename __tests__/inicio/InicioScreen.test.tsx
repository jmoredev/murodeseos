import React, { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InicioScreen } from '@/components/inicio/InicioScreen';
import {
    TourTargetProvider,
    useTourTarget,
    useTourTargetRegistry,
} from '@/components/tour/TourTargetProvider';
import type { TargetRegistry } from '@/lib/tour/targets';
import type { PersonasData } from '@/lib/people/load';

/**
 * La pantalla de Inicio (02 · T10a · S4, S7, S26).
 *
 * La carga se sustituye por su doble: lo que se mide aquí es la pantalla y sus reglas visibles —
 * los bloques con sus literales, la cuenta sin Recibidos, las tarjetas-recordatorio y su «Ahora no»
 * persistente, el saludo que abre Perfil y la disposición de escritorio en tres columnas.
 */

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
/** El último callback de foco registrado: `volverAEnfocar()` simula volver a la pantalla. */
const foco = vi.hoisted(() => ({ callback: null as null | (() => void) }));
vi.mock('expo-router', () => ({
    useRouter: () => routerMocks,
    useFocusEffect: (callback: () => void) => {
        foco.callback = callback;
        React.useEffect(callback, [callback]);
    },
    usePathname: () => '/',
    useLocalSearchParams: () => ({}),
}));

const loadMock = vi.hoisted(() => vi.fn());
vi.mock('@/lib/inicio/load', () => ({ loadInicioData: loadMock }));

const HOY = new Date(2026, 10, 26);

const PERSONAS: PersonasData = {
    groups: [
        { id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 6, isAdmin: true, adminCount: 1, memberIds: ['yo', 'javier', 'carmen'] },
        { id: 'g2', name: 'Amigos de la Uni', icon: '📚', memberCount: 8, isAdmin: false, adminCount: 1, memberIds: ['yo', 'javier'] },
    ],
    people: [
        { id: 'javier', name: 'Javier', avatar: '🎸', wishCount: 4, groupIds: ['g1', 'g2'] },
        { id: 'carmen', name: 'Carmen', avatar: '👵', wishCount: 2, groupIds: ['g1'] },
        { id: 'pablo', name: 'Pablo', avatar: '🚲', wishCount: 1, groupIds: ['g1'] },
    ],
    profiles: {
        javier: { id: 'javier', display_name: 'Javier', avatar_url: '🎸', name_day: '2000-12-03', birth_date: '1990-12-12' },
        carmen: { id: 'carmen', display_name: 'Carmen', avatar_url: '👵', name_day: '2000-07-16', birth_date: '1990-03-14' },
        pablo: { id: 'pablo', display_name: 'Pablo', avatar_url: '🚲', name_day: '2000-01-05', birth_date: null },
    },
};

const PERFIL = {
    displayName: 'Lucía',
    avatar: '🌻',
    birthDate: '1990-03-14',
    nameDay: '2000-12-13',
    shirtSize: 'L',
    pantsSize: '42',
    shoeSize: '39',
};

const DESEOS = [
    { id: 'w1', title: 'Auriculares inalámbricos Sony WH-1000XM5', category: 'tech' as const, price: 349, currency: 'EUR', receivedAt: null },
    { id: 'w2', title: 'Taza de cerámica artesanal', category: 'home' as const, price: 18.5, currency: 'EUR', receivedAt: null },
    { id: 'w3', title: 'Juego de mesa Catan', category: 'games' as const, price: 42, currency: 'EUR', receivedAt: null },
    { id: 'w4', title: 'Un deseo recibido', category: 'books' as const, price: 12, currency: 'EUR', receivedAt: '2026-11-20T10:00:00Z' },
    { id: 'w5', title: 'Otro recibido', category: 'books' as const, price: 15, currency: 'EUR', receivedAt: '2026-11-21T10:00:00Z' },
];

function datos(extra: Record<string, unknown> = {}) {
    return {
        profile: PERFIL,
        personas: PERSONAS,
        wishes: DESEOS,
        personWishes: [
            { id: 'jw1', title: 'Cafetera italiana Bialetti 6 tazas', category: 'home' as const, price: 34.95, currency: 'EUR', receivedAt: null },
            { id: 'jw2', title: 'Entradas para Vetusta Morla', category: 'music' as const, price: 45, currency: 'EUR', receivedAt: null },
        ],
        ...extra,
    };
}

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

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

function anchoDeVentana(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

const onOpenProfile = vi.fn();
const onOpenTab = vi.fn();

function pintar(extra: Record<string, unknown> = {}, ancho = 375) {
    anchoDeVentana(ancho);
    loadMock.mockResolvedValue(datos(extra));
    return render(
        <InicioScreen
            userId="u-1"
            account={{ name: 'Lucía', avatar: '🌻' }}
            today={HOY}
            onOpenProfile={onOpenProfile}
            onOpenTab={onOpenTab}
        />,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    loadMock.mockResolvedValue(datos());
});

afterEach(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

afterAll(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

describe('Inicio · bloques del artboard 02 en el móvil', () => {
    it('saluda, abre Perfil desde el saludo y enseña la próxima celebración', async () => {
        pintar();

        const saludo = await screen.findByRole('button', { name: /Hola, Lucía/ });
        expect(saludo).toHaveTextContent('Hola, Lucía 🌻');
        fireEvent.click(saludo);
        expect(onOpenProfile).toHaveBeenCalledTimes(1);

        expect(screen.getByText('Próxima celebración')).toBeInTheDocument();
        expect(screen.getByText('Faltan 7 días')).toBeInTheDocument();
        expect(screen.getByText('Javier celebra su santo')).toBeInTheDocument();
        expect(screen.getByText('El 3 de diciembre · Familia Martín')).toBeInTheDocument();
        expect(screen.getByText('Y su cumpleaños, el 12 de diciembre (faltan 16 días)')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Ver qué le gustaría' }));
        expect(routerMocks.push).toHaveBeenCalledWith({
            pathname: '/wishlist/[id]',
            params: { id: 'javier', name: 'Javier' },
        });
    });

    it('«Tus personas» enseña la tira, abre una lista y «Ver todas» lleva a Personas', async () => {
        pintar();
        await screen.findByText('Javier celebra su santo');

        expect(screen.getByText('Tus personas')).toBeInTheDocument();
        expect(screen.getByText('Carmen')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Ver la lista de Javier' }));
        expect(routerMocks.push).toHaveBeenLastCalledWith({
            pathname: '/wishlist/[id]',
            params: { id: 'javier', name: 'Javier' },
        });

        fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }));
        expect(onOpenTab).toHaveBeenCalledWith('groups');
    });

    it('«Tu lista de deseos» cuenta sin Recibidos, pinta dos iconos de categoría y nunca la foto', async () => {
        pintar();
        await screen.findByText('Javier celebra su santo');

        expect(screen.getByText('Tu lista de deseos')).toBeInTheDocument();
        expect(screen.getByText('3 deseos')).toBeInTheDocument();
        expect(screen.getByTestId('inicio-wish-tile-w1')).toBeInTheDocument();
        expect(screen.getByTestId('inicio-wish-tile-w2')).toBeInTheDocument();
        expect(screen.queryByTestId('inicio-wish-tile-w3')).toBeNull();
        expect(screen.queryByText('Un deseo recibido')).toBeNull();
        expect(document.querySelector('img')).toBeNull();
        expect(screen.getByText('headphones')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Añadir un deseo' }));
        expect(routerMocks.push).toHaveBeenCalledWith('/wishlist/add');
    });

    it('«Tus grupos» enseña los participantes, abre la ficha e «Invitar a alguien» abre la hoja', async () => {
        pintar();
        await screen.findByText('Javier celebra su santo');

        expect(screen.getByText('Tus grupos')).toBeInTheDocument();
        expect(screen.getByText('Familia Martín')).toBeInTheDocument();
        expect(screen.getByText('6 participantes')).toBeInTheDocument();
        expect(screen.getByText('8 participantes')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('inicio-group-g1'));
        expect(routerMocks.push).toHaveBeenCalledWith('/groups/g1');

        fireEvent.click(screen.getByRole('button', { name: 'Invitar a alguien' }));
        expect(await screen.findByText('¿A qué grupo quieres invitar?')).toBeInTheDocument();
    });
});

describe('Inicio · recordatorios y «Ahora no» en el dispositivo (S26)', () => {
    it('«Te falta tu cumpleaños» ofrece «Añadir fecha» y «Ahora no» lo recuerda al volver', async () => {
        const sinFecha = { ...PERFIL, birthDate: null };
        const first = pintar({ profile: sinFecha });

        const tarjeta = await screen.findByTestId('inicio-reminder-birthday');
        expect(within(tarjeta).getByText('Te falta tu cumpleaños')).toBeInTheDocument();
        expect(within(tarjeta).getByText('Si lo añades, tu familia sabrá cuándo regalarte.')).toBeInTheDocument();

        fireEvent.click(within(tarjeta).getByRole('button', { name: 'Añadir fecha' }));
        expect(routerMocks.push).toHaveBeenCalledWith('/profile/datos');

        fireEvent.click(within(tarjeta).getByRole('button', { name: 'Ahora no' }));
        expect(screen.queryByTestId('inicio-reminder-birthday')).toBeNull();

        first.unmount();
        pintar({ profile: sinFecha });
        await screen.findByText('Javier celebra su santo');
        expect(screen.queryByTestId('inicio-reminder-birthday')).toBeNull();
    });

    it('«¿Añadimos tu talla?» sale sólo con deseos de ropa o calzado sin talla y se descarta igual', async () => {
        const sinTallas = { ...PERFIL, shirtSize: null, pantsSize: null, shoeSize: null };
        const conZapatillas = [
            ...DESEOS,
            { id: 'z1', title: 'Zapatillas de running Asics Gel-Nimbus', category: 'shoes' as const, price: 120, currency: 'EUR', receivedAt: null },
        ];
        const first = pintar({ profile: sinTallas, wishes: conZapatillas });

        const tarjeta = await screen.findByTestId('inicio-reminder-size');
        expect(within(tarjeta).getByText('¿Añadimos tu talla?')).toBeInTheDocument();
        expect(within(tarjeta).getByText('Talla de calzado')).toBeInTheDocument();
        expect(within(tarjeta).getByText(/Zapatillas de running Asics Gel-Nimbus/)).toBeInTheDocument();

        fireEvent.click(within(tarjeta).getByRole('button', { name: 'Guardar talla' }));
        expect(routerMocks.push).toHaveBeenCalledWith('/profile/tallas');
        fireEvent.click(within(tarjeta).getByRole('button', { name: 'Ahora no' }));
        expect(screen.queryByTestId('inicio-reminder-size')).toBeNull();

        first.unmount();
        pintar({ profile: sinTallas, wishes: conZapatillas });
        await screen.findByText('Javier celebra su santo');
        expect(screen.queryByTestId('inicio-reminder-size')).toBeNull();

        // Con tallas puestas no aparece.
        pintar();
        await screen.findByText('Javier celebra su santo');
        expect(screen.queryByTestId('inicio-reminder-size')).toBeNull();
    });
});

describe('Inicio · escritorio en tres columnas (02 · escritorio)', () => {
    it('añade «Más adelante» y «Lo que le gustaría a Javier» de sólo lectura con enlace a su lista', async () => {
        pintar({}, 1280);
        await screen.findByText('Tu lista de deseos');

        expect(screen.getByText('Más adelante')).toBeInTheDocument();
        expect(screen.getByText('En tus grupos, este año')).toBeInTheDocument();
        expect(screen.getByText('Onomástica · 5 de enero')).toBeInTheDocument();

        expect(screen.getByText('Lo que le gustaría a Javier')).toBeInTheDocument();
        expect(screen.getByText('Cafetera italiana Bialetti 6 tazas')).toBeInTheDocument();
        // De sólo lectura: no se reimplementa la reserva (decisión de T10a).
        expect(screen.queryByRole('button', { name: /Reservar este regalo/ })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Ver su lista' }));
        expect(routerMocks.push).toHaveBeenCalledWith({
            pathname: '/wishlist/[id]',
            params: { id: 'javier', name: 'Javier' },
        });
    });

    it('el saludo no se pinta en escritorio: Perfil se abre desde el chip de la cabecera', async () => {
        pintar({}, 1280);
        await screen.findByText('Tu lista de deseos');

        expect(screen.queryByRole('button', { name: /Hola, Lucía/ })).toBeNull();
    });
});

describe('Inicio · vacíos, esqueleto y error', () => {
    it('sin grupos invita a crear o unirse con las palabras de Personas, y sin deseos pide el primero', async () => {
        pintar({
            personas: { groups: [], people: [], profiles: {} },
            wishes: [],
            personWishes: [],
        });

        expect(await screen.findByText('Aquí verás a las personas de tus grupos')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Crear un grupo' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Unirme con un código' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Añade tu primer deseo' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Crear un grupo' }));
        expect(routerMocks.push).toHaveBeenCalledWith('/groups/create');
        fireEvent.click(screen.getByRole('button', { name: 'Unirme con un código' }));
        expect(onOpenTab).toHaveBeenCalledWith('groups');

        // Sin celebración próxima, el hero se esconde (decisión anotada en el Log).
        expect(screen.queryByText('Próxima celebración')).toBeNull();
    });

    it('la carga anuncia el esqueleto de T2a con su frase exacta', async () => {
        anchoDeVentana(375);
        loadMock.mockReturnValue(new Promise(() => {}));

        render(
            <InicioScreen
                userId="u-1"
                account={{ name: 'Lucía', avatar: '🌻' }}
                today={HOY}
                onOpenProfile={onOpenProfile}
                onOpenTab={onOpenTab}
            />,
        );

        expect(screen.getByTestId('inicio-loading')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent(
            'Cargando tu inicio: la próxima celebración, tus personas y tu lista de deseos.',
        );
    });

    it('vuelve a cargar al volver a la pantalla, pero no dos veces al abrirla (R3-002)', async () => {
        pintar();
        await screen.findByText('Javier celebra su santo');
        // El primer foco es el del montaje: la carga ya está en marcha y no se pide dos veces.
        expect(loadMock).toHaveBeenCalledTimes(1);

        // Volver desde «Añadir un deseo», «Añadir fecha» o «Guardar talla» relee Inicio…
        act(() => foco.callback?.());
        await waitFor(() => expect(loadMock).toHaveBeenCalledTimes(2));
        // …sin volver a pintar el esqueleto: lo que había sigue a la vista mientras llega lo nuevo.
        expect(screen.getByText('Javier celebra su santo')).toBeInTheDocument();
        expect(screen.queryByText(/Cargando tu inicio/)).toBeNull();
    });

    it('un fallo de carga se dice y se puede reintentar', async () => {
        loadMock.mockRejectedValueOnce(new Error('red'));
        pintar();

        const alerta = await screen.findByTestId('inicio-load-error');
        expect(alerta).toHaveTextContent('No se ha podido cargar tu inicio. Inténtalo de nuevo.');

        loadMock.mockResolvedValue(datos());
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
        await waitFor(() => expect(screen.getByText('Javier celebra su santo')).toBeInTheDocument());
    });
});

describe('Inicio · objetivo del tour tab-perfil en el saludo (S7)', () => {
    function Sonda({ registroRef }: { registroRef: { current: TargetRegistry | null } }) {
        const registro = useTourTargetRegistry();
        useEffect(() => {
            registroRef.current = registro;
        }, [registroRef, registro]);
        return null;
    }

    function Portada() {
        const objetivoPerfil = useTourTarget('tab-perfil');
        return (
            <InicioScreen
                userId="u-1"
                account={{ name: 'Lucía', avatar: '🌻' }}
                today={HOY}
                objetivoPerfil={objetivoPerfil}
                onOpenProfile={onOpenProfile}
                onOpenTab={onOpenTab}
            />
        );
    }

    it('el saludo registra el id que el guion conserva hasta T11', async () => {
        anchoDeVentana(375);
        loadMock.mockResolvedValue(datos());
        const registroRef: { current: TargetRegistry | null } = { current: null };

        render(
            <TourTargetProvider>
                <Sonda registroRef={registroRef} />
                <Portada />
            </TourTargetProvider>,
        );

        await screen.findByText('Javier celebra su santo');
        await act(async () => {
            await registroRef.current?.refresh();
        });

        expect(registroRef.current?.measure('tab-perfil')).not.toBeNull();
    });
});

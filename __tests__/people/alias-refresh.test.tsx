import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupsTab } from '@/components/GroupsTab';
import type { PersonasData } from '@/lib/people/load';

/**
 * «Personas» refleja el alias que acabas de guardar (07 · P7, T6c · S4, S17).
 *
 * El alias se edita en la ficha de la persona (`/wishlist/[id]`, T6c) y la pestaña se queda montada
 * detrás: volver de la ficha **no** la vuelve a montar, así que un efecto de montaje no basta y el
 * nombre seguiría siendo el viejo. Es la misma razón por la que `WishListTab` relee en el foco. Aquí
 * se fija que la pestaña se relee al volver, y que el primer foco (el del montaje) no duplica la
 * carga.
 *
 * La carga se sustituye por su doble (`__tests__/people/load.test.ts` prueba lo que consulta).
 */

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

/** Los callbacks de foco vivos: la pestaña queda «enfocada» mientras esté montada. */
const foco = vi.hoisted(() => ({ callbacks: [] as (() => void)[] }));

vi.mock('expo-router', () => ({
    Link: ({ children }: { children: React.ReactNode }) => children,
    useRouter: () => routerMocks,
    // `useFocusEffect` de verdad, no un no-op: al montar la pestaña ya está enfocada (se llama al
    // callback) y el registro permite volver a enfocarla, que es lo que pasa al volver de la ficha.
    useFocusEffect: (callback: () => void) => {
        React.useEffect(() => {
            foco.callbacks.push(callback);
            callback();

            return () => {
                const posicion = foco.callbacks.indexOf(callback);
                if (posicion !== -1) foco.callbacks.splice(posicion, 1);
            };
        }, [callback]);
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

/** `localStorage` no existe en este entorno: se define antes de que la pestaña lea la última vista. */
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

const GRUPO = { id: 'g1', name: 'Familia Martín', icon: '🎸', memberCount: 2, isAdmin: true, adminCount: 1, memberIds: ['yo', 'javier'] };

const SIN_ALIAS: PersonasData = {
    groups: [GRUPO],
    people: [{ id: 'javier', name: 'Javier', avatar: '🐼', wishCount: 4, groupIds: ['g1'] }],
    profiles: { javier: { id: 'javier', display_name: 'Javier', birth_date: null, name_day: null } },
};

const CON_ALIAS: PersonasData = {
    ...SIN_ALIAS,
    people: [{ id: 'javier', name: 'Mi hermano', realName: 'Javier', avatar: '🐼', wishCount: 4, groupIds: ['g1'] }],
};

/** Lo que hace la app al volver a esta pestaña desde otra pantalla. */
function volverALaPestana() {
    act(() => {
        for (const callback of [...foco.callbacks]) callback();
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    foco.callbacks.length = 0;
    loadPersonasMock.mockResolvedValue(SIN_ALIAS);
});

describe('volver a «Personas» relee el alias (S17)', () => {
    it('el nombre de la pestaña pasa a ser el alias que se acaba de guardar', async () => {
        render(<GroupsTab userId="yo" />);

        await waitFor(() => {
            expect(screen.getByTestId('person-name-javier')).toHaveTextContent('Javier');
        });
        expect(loadPersonasMock).toHaveBeenCalledTimes(1);

        // En la ficha se guardó el alias; al volver, la pestaña se vuelve a leer.
        loadPersonasMock.mockResolvedValue(CON_ALIAS);
        volverALaPestana();

        await waitFor(() => {
            expect(screen.getByTestId('person-name-javier')).toHaveTextContent('Mi hermano');
        });
        expect(loadPersonasMock).toHaveBeenCalledTimes(2);
        // Y el nombre público sigue detrás, como en la lista (07 · P1).
        expect(screen.getByText('Javier · solo la llamas así tú')).toBeInTheDocument();
        expect(screen.getByTestId('person-name-javier')).toHaveTextContent('Mi hermano');
    });

    it('quitar el alias también se refleja: vuelve el nombre público', async () => {
        loadPersonasMock.mockResolvedValue(CON_ALIAS);
        render(<GroupsTab userId="yo" />);

        await waitFor(() => {
            expect(screen.getByTestId('person-name-javier')).toHaveTextContent('Mi hermano');
        });

        loadPersonasMock.mockResolvedValue(SIN_ALIAS);
        volverALaPestana();

        await waitFor(() => {
            expect(screen.getByTestId('person-name-javier')).toHaveTextContent('Javier');
        });
        expect(screen.queryByText('Javier · solo la llamas así tú')).toBeNull();
    });

    it('el primer foco no duplica la carga: la pestaña se lee una sola vez al montarse', async () => {
        render(<GroupsTab userId="yo" />);

        await waitFor(() => expect(screen.getByTestId('person-name-javier')).toBeInTheDocument());

        expect(foco.callbacks.length).toBeGreaterThan(0);
        expect(loadPersonasMock).toHaveBeenCalledTimes(1);
    });
});

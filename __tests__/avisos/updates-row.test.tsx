import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WhatsNewModal, { closeWhatsNew } from '@/components/WhatsNewModal';
import { NovedadesRow, useUpdatesRow } from '@/components/avisos/updates/NovedadesRow';
import { buildNovedadesRow } from '@/lib/avisos/updates';
import { LAST_SEEN_UPDATE_ID_KEY, getLatestUpdate, type AppUpdate } from '@/lib/updates';
import type { AvisosUpdatesRow } from '@/components/avisos/AvisosScreen';

/**
 * La fila de Novedades tal como la toca el usuario (09 · P2 · T8e · S9, S20, S21).
 *
 * Lo que se ancla aquí es el cableado, no la frase (eso vive en `updates.test.ts`):
 *
 * - la fila es un control con la etiqueta del artboard y su meta visible;
 * - tocarla abre **la ventana de T2a que ya existe** (`openWhatsNew`), sin duplicar el modal;
 * - al cerrarse esa ventana se guarda la entrada como vista, igual que siempre, y la fila deja de
 *   decir «Nuevo» sin volver a montarse (por eso el aviso de visto es un almacén externo);
 * - `useUpdatesRow` devuelve la forma exacta que `AvisosScreen` espera: `{ createdAt, node }`.
 */

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

vi.mock('expo-router', () => ({ useRouter: () => routerMocks }));

/** Miércoles 28 de octubre de 2026: la entrada de prueba es del lunes 26. */
const AHORA = new Date(2026, 9, 28, 12, 0);

const ENTRADA: AppUpdate = {
    id: '2026-10-26-tour-completo',
    release: '2026.10.26',
    date: '2026-10-26',
    changes: ['🧭 El tour de bienvenida se lee de un vistazo: oscurece el resto de la pantalla'],
};

/** `localStorage` no existe en este entorno: se define aquí, antes de que nada lo lea. */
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

function Harness({ now = AHORA, ultima = ENTRADA }: { now?: Date; ultima?: AppUpdate }) {
    const updatesRow = useUpdatesRow(now, ultima);

    return <>{updatesRow?.node ?? null}</>;
}

describe('NovedadesRow', () => {
    beforeEach(() => {
        localStorage.clear();
        closeWhatsNew();
        routerMocks.push.mockClear();
    });

    it('pinta la frase, la meta y la etiqueta del artboard', () => {
        const row = buildNovedadesRow({ update: ENTRADA, now: AHORA, lastSeenId: null });
        expect(row).not.toBeNull();

        render(<NovedadesRow row={row as NonNullable<typeof row>} />);

        const fila = screen.getByTestId('novedades-row');
        expect(fila).toHaveTextContent('Novedades de la app');
        expect(fila).toHaveTextContent(': el tour de bienvenida se lee de un vistazo.');
        expect(fila).toHaveTextContent('Nuevo');
        expect(fila).toHaveTextContent('Versión 2026.10.26');
        expect(fila).toHaveTextContent('el lunes');
        // La etiqueta accesible no depende del color de la píldora.
        expect(fila).toHaveAccessibleName(
            'Nuevo. Novedades de la app: el tour de bienvenida se lee de un vistazo, versión 2026.10.26, el lunes.',
        );
    });

    it('sin la píldora cuando la entrada ya se vio', () => {
        const row = buildNovedadesRow({
            update: ENTRADA,
            now: AHORA,
            lastSeenId: ENTRADA.id,
        });

        render(<NovedadesRow row={row as NonNullable<typeof row>} />);

        expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
        expect(screen.getByTestId('novedades-row')).toHaveAccessibleName(
            'Novedades de la app: el tour de bienvenida se lee de un vistazo, versión 2026.10.26, el lunes.',
        );
    });

    it('al tocarla abre la ventana de T2a aunque la entrada ya se hubiera visto', async () => {
        const user = userEvent.setup();
        localStorage.setItem(LAST_SEEN_UPDATE_ID_KEY, ENTRADA.id);

        render(
            <>
                <Harness />
                <WhatsNewModal />
            </>,
        );

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

        await user.click(screen.getByTestId('novedades-row'));

        expect(screen.getByRole('dialog')).toHaveTextContent('Novedades');
        expect(screen.getByRole('dialog')).toHaveTextContent('En esta versión');
        // La ventana es la de siempre: su lista es la de `lib/updates.ts`.
        expect(screen.getByRole('dialog')).toHaveTextContent(
            getLatestUpdate()?.changes[0] ?? '',
        );
    });

    it('al cerrarse la ventana la fila deja de decir «Nuevo» sin remontarse', async () => {
        const user = userEvent.setup();

        render(
            <>
                <Harness />
                <WhatsNewModal />
            </>,
        );

        // Sin nada visto, el modal se anuncia solo al arrancar y la fila aún es nueva.
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('Nuevo')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: '¡Entendido!' }));

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(localStorage.getItem(LAST_SEEN_UPDATE_ID_KEY)).toBe(ENTRADA.id);
        expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
    });

    it('useUpdatesRow entrega la forma que AvisosScreen espera, con la fecha de la entrada', () => {
        let capturada: AvisosUpdatesRow | null = null;

        function Sonda() {
            capturada = useUpdatesRow(AHORA, ENTRADA);
            return null;
        }

        render(<Sonda />);

        const forma = capturada as AvisosUpdatesRow | null;
        expect(forma).not.toBeNull();
        expect(forma?.createdAt).toBe('2026-10-26');
        expect(forma?.node).toBeTruthy();
    });
});

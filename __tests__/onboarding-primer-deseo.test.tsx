import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PrimerDeseoPage from '@/app/onboarding/primer-deseo';
import { takePendingDraft } from '@/lib/share-draft';
import { requestProductDraft } from '@/lib/extract-product-client';

/**
 * «Tu primer deseo» (artboard 02 · 1d, T10c2, S27): la pantalla que sigue al alta.
 *
 * Usa el mismo lector que «Nuevo deseo»: lo que se lee queda como borrador pendiente y la lista
 * de deseos lo abre en el formulario. Las tres salidas llevan a la lista (con o sin borrador) o
 * a la portada, sin dejar al usuario dentro del alta.
 */

const replace = vi.fn();
const params = vi.hoisted(() => ({ current: {} as Record<string, string> }));

vi.mock('expo-router', () => ({
    useRouter: () => ({ replace, push: vi.fn(), back: vi.fn(), canGoBack: () => false, setParams: vi.fn() }),
    useLocalSearchParams: () => params.current,
    useGlobalSearchParams: () => params.current,
    Link: ({ children }: any) => children,
    useFocusEffect: vi.fn(),
    useSegments: () => [],
    usePathname: () => '/onboarding/primer-deseo',
}));

vi.mock('@/lib/extract-product-client', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/extract-product-client')>();
    return { ...actual, requestProductDraft: vi.fn() };
});

const requestProductDraftMock = vi.mocked(requestProductDraft);

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    params.current = { nombre: 'Lucía', dibujo: '🌻' };
});

describe('Tu primer deseo', () => {
    it('saluda con el nombre y el dibujo y ofrece las tres salidas del artboard', () => {
        render(<PrimerDeseoPage />);

        expect(screen.getByRole('heading', { name: '¡Listo, Lucía! 🌻' })).toBeInTheDocument();
        expect(screen.getByText('Ahora apunta lo primero que te gustaría recibir.')).toBeInTheDocument();
        expect(
            screen.getByText('Leemos la página y rellenamos por ti el nombre, el precio y la categoría.'),
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Leer el enlace' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'No tengo enlace: lo escribo yo' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Hacerlo más tarde · Ir al inicio' })).toBeInTheDocument();
    });

    it('sin nombre en la ruta saluda sin nombre, sin «undefined»', () => {
        params.current = {};
        render(<PrimerDeseoPage />);

        expect(screen.getByRole('heading', { name: '¡Listo!' })).toBeInTheDocument();
        expect(document.body).not.toHaveTextContent('undefined');
    });

    it('«Leer el enlace» lee la página, deja el borrador y abre la lista de deseos', async () => {
        requestProductDraftMock.mockResolvedValue({
            status: 'ok',
            draft: { title: 'Bici', priceText: '199', imageUrl: '', currency: 'EUR' },
        } as any);
        render(<PrimerDeseoPage />);

        fireEvent.change(screen.getByTestId('wish-link-input'), { target: { value: 'https://tienda.com/bici' } });
        fireEvent.click(screen.getByRole('button', { name: 'Leer el enlace' }));

        await waitFor(() => expect(replace).toHaveBeenCalledWith('/?tab=wishlist'));
        expect(requestProductDraftMock).toHaveBeenCalledTimes(1);
        expect(takePendingDraft()).toEqual(
            expect.objectContaining({ title: 'Bici', links: ['https://tienda.com/bici'], read: true }),
        );
    });

    it('un enlace inválido no sale a la red ni navega', () => {
        render(<PrimerDeseoPage />);

        fireEvent.click(screen.getByRole('button', { name: 'Leer el enlace' }));

        expect(screen.getByRole('alert')).toHaveTextContent('Pega un enlace válido o elige «No tengo enlace».');
        expect(requestProductDraftMock).not.toHaveBeenCalled();
        expect(replace).not.toHaveBeenCalled();
    });

    it('si la página no se lee, «Rellenar a mano» conserva el enlace', async () => {
        requestProductDraftMock.mockResolvedValue({ status: 'error', reason: 'fetch-failed' } as any);
        render(<PrimerDeseoPage />);

        fireEvent.change(screen.getByTestId('wish-link-input'), { target: { value: 'https://tienda.com/x' } });
        fireEvent.click(screen.getByRole('button', { name: 'Leer el enlace' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Rellenar a mano' }));

        expect(replace).toHaveBeenCalledWith('/?tab=wishlist');
        expect(takePendingDraft()).toEqual({ links: ['https://tienda.com/x'] });
    });

    it('«No tengo enlace: lo escribo yo» abre el formulario vacío', () => {
        render(<PrimerDeseoPage />);

        fireEvent.click(screen.getByRole('button', { name: 'No tengo enlace: lo escribo yo' }));

        expect(replace).toHaveBeenCalledWith('/?tab=wishlist');
        expect(takePendingDraft()).toEqual({});
    });

    it('«Hacerlo más tarde · Ir al inicio» va a la portada sin borrador', () => {
        render(<PrimerDeseoPage />);

        fireEvent.click(screen.getByRole('button', { name: 'Hacerlo más tarde · Ir al inicio' }));

        expect(replace).toHaveBeenCalledWith('/');
        expect(takePendingDraft()).toBeNull();
        expect(requestProductDraftMock).not.toHaveBeenCalled();
    });
});

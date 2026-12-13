import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GiftItem } from '@/components/WishlistCard';
import { MyWishCard } from '@/components/wishlist/MyWishCard';

/**
 * La tarjeta de Mi lista (05 · `.wish`, T4a · S13).
 *
 * Lo que se fija aquí es el contrato de la tarjeta propia: la ilusión se dice con palabras —no
 * sólo con el color de los corazones—, el botón de la tienda se anuncia por su nombre accesible
 * (dominio y deseo, nunca la URL), el ojo sólo aparece cuando el deseo no lo ven todos los grupos
 * y, sin manejadores, la tarjeta no ofrece nada que escriba (los datos de ejemplo del tour).
 */

const abrirEnlace = vi.hoisted(() => vi.fn());

vi.mock('@/lib/wish-link-utils', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/wish-link-utils')>()),
    openWishLink: abrirEnlace,
}));

function deseo(parcial: Partial<GiftItem> = {}): GiftItem {
    return {
        id: 'w1',
        title: 'Auriculares Sony WH-1000XM5',
        links: [],
        priority: 'medium',
        ...parcial,
    };
}

describe('MyWishCard · ilusión', () => {
    it('dice la prioridad con las palabras del artboard', () => {
        const { rerender } = render(<MyWishCard item={deseo({ priority: 'low' })} />);
        expect(screen.getByTestId('wish-priority-w1')).toHaveTextContent('Un detalle');

        rerender(<MyWishCard item={deseo({ priority: 'medium' })} />);
        expect(screen.getByTestId('wish-priority-w1')).toHaveTextContent('Me gustaría');

        rerender(<MyWishCard item={deseo({ priority: 'high' })} />);
        expect(screen.getByTestId('wish-priority-w1')).toHaveTextContent('Me hace mucha ilusión');
    });

    it('pinta el precio con su moneda y «Sin precio» cuando no lo hay', () => {
        const { rerender } = render(<MyWishCard item={deseo({ price: 25, currency: 'EUR' })} />);
        expect(screen.getByTestId('wish-price-w1')).toHaveTextContent(/^25,00\s€$/);

        rerender(<MyWishCard item={deseo({ price: null })} />);
        expect(screen.getByTestId('wish-price-w1')).toHaveTextContent('Sin precio');
    });
});

describe('MyWishCard · enlace de la tienda', () => {
    beforeEach(() => {
        abrirEnlace.mockReset();
        abrirEnlace.mockResolvedValue({ ok: true });
    });

    it('se anuncia con la tienda y el deseo, no con la URL', () => {
        render(
            <MyWishCard
                item={deseo({ links: ['https://tienda.example/producto?s=1'] })}
            />,
        );

        const enlace = screen.getByTestId('wish-link-w1');
        expect(enlace).toHaveAttribute(
            'aria-label',
            'Abrir en la tienda (tienda.example): Auriculares Sony WH-1000XM5',
        );
        expect(enlace.getAttribute('aria-label')).not.toMatch(/https?:\/\//);
    });

    it('abre el primer enlace al pulsarlo', async () => {
        render(<MyWishCard item={deseo({ links: ['https://tienda.example/producto'] })} />);

        fireEvent.click(screen.getByTestId('wish-link-w1'));

        await waitFor(() => {
            expect(abrirEnlace).toHaveBeenCalledWith('https://tienda.example/producto');
        });
    });

    it('cuenta el fallo al abrir, en vez de callarlo', async () => {
        abrirEnlace.mockResolvedValue({ ok: false, message: 'No se pudo abrir el enlace.' });
        const onLinkError = vi.fn();

        render(
            <MyWishCard
                item={deseo({ links: ['https://tienda.example/producto'] })}
                onLinkError={onLinkError}
            />,
        );

        fireEvent.click(screen.getByTestId('wish-link-w1'));

        await waitFor(() => {
            expect(onLinkError).toHaveBeenCalledWith('No se pudo abrir el enlace.');
        });
    });

    it('sin enlaces no hay botón de tienda', () => {
        render(<MyWishCard item={deseo({ links: [] })} />);
        expect(screen.queryByTestId('wish-link-w1')).not.toBeInTheDocument();
    });
});

describe('MyWishCard · quién lo ve', () => {
    it('enseña la línea del ojo cuando llega', () => {
        render(<MyWishCard item={deseo()} visibility="Solo lo ve Familia Martín" />);
        expect(screen.getByTestId('wish-visibility-w1')).toHaveTextContent('Solo lo ve Familia Martín');
    });

    it('no inventa un hueco para el ojo si el deseo lo ven todos', () => {
        render(<MyWishCard item={deseo()} visibility={null} />);
        expect(screen.queryByTestId('wish-visibility-w1')).not.toBeInTheDocument();
    });
});

describe('MyWishCard · acciones', () => {
    const item = deseo({ title: 'Taza artesanal' });

    it('sin manejadores es de sólo lectura: los datos del tour no escriben', () => {
        render(<MyWishCard item={item} />);

        expect(screen.queryByTestId('wish-edit')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-already-have')).not.toBeInTheDocument();
        expect(screen.queryByText('Editar')).not.toBeInTheDocument();
        expect(screen.queryByText('Ya lo tengo')).not.toBeInTheDocument();
    });

    it('«Editar» y «Ya lo tengo» avisan con el deseo que los pulsó', () => {
        const onEdit = vi.fn();
        const onAlreadyHave = vi.fn();

        render(<MyWishCard item={item} onEdit={onEdit} onAlreadyHave={onAlreadyHave} />);

        fireEvent.click(screen.getByTestId('wish-edit'));
        fireEvent.click(screen.getByTestId('wish-already-have'));

        expect(onEdit).toHaveBeenCalledWith(item);
        expect(onAlreadyHave).toHaveBeenCalledWith(item);
    });

    it('los dos botones se anuncian con el deseo y llegan a 44 px', () => {
        render(<MyWishCard item={item} onEdit={vi.fn()} onAlreadyHave={vi.fn()} />);

        expect(screen.getByTestId('wish-edit')).toHaveAttribute('aria-label', 'Editar: Taza artesanal');
        // T9a2 · S24: el botón dice que el deseo **se mueve**, no que se borra.
        expect(screen.getByTestId('wish-already-have')).toHaveAttribute(
            'aria-label',
            'Ya lo tengo: mover a Recibidos Taza artesanal',
        );

        // El objetivo táctil de 48 px vive en las clases (jsdom no aplica NativeWind), así que se
        // comprueba en la fuente, como los guardianes que leen el repositorio.
        const fuente = readFileSync(
            join(__dirname, '..', '..', 'components', 'wishlist', 'MyWishCard.tsx'),
            'utf8',
        );
        expect(fuente.match(/min-h-\[48px\]/g)).toHaveLength(2);
    });
});

describe('Mi lista · tocar la tarjeta abre el detalle (08 · P5, T5c)', () => {
    it('con onOpen, tocar el deseo lo abre; Editar, Ya lo tengo y la tienda no lo abren', () => {
        const onOpen = vi.fn();
        const onEdit = vi.fn();
        const onAlreadyHave = vi.fn();
        abrirEnlace.mockResolvedValue({ ok: true });
        render(
            <MyWishCard
                item={deseo({ links: ['https://www.amazon.es/dp/1'] })}
                onOpen={onOpen}
                onEdit={onEdit}
                onAlreadyHave={onAlreadyHave}
            />,
        );

        fireEvent.click(screen.getByText('Auriculares Sony WH-1000XM5'));
        expect(onOpen).toHaveBeenCalledTimes(1);
        expect(onOpen.mock.calls[0][0].id).toBe('w1');

        fireEvent.click(screen.getByTestId('wish-edit'));
        fireEvent.click(screen.getByTestId('wish-already-have'));
        fireEvent.click(screen.getByTestId('wish-link-w1'));
        expect(onOpen).toHaveBeenCalledTimes(1);
        expect(onEdit).toHaveBeenCalledTimes(1);
        expect(onAlreadyHave).toHaveBeenCalledTimes(1);

        const abrir = screen.getByTestId('wish-open-w1');
        expect(abrir).toHaveAttribute('role', 'button');
        // Ningún botón dentro de otro: las acciones quedan fuera de la zona que abre el detalle.
        expect(abrir.querySelector('[role="button"], [role="link"]')).toBeNull();
    });

    it('sin onOpen (datos del tour) la tarjeta no se puede abrir', () => {
        render(<MyWishCard item={deseo()} />);
        expect(screen.queryByTestId('wish-open-w1')).not.toBeInTheDocument();
    });
});

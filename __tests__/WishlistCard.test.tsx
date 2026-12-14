import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { WishlistCard, GiftItem } from '@/components/WishlistCard';
import { vi, describe, it, expect, beforeEach } from 'vitest';


/**
 * El código de la tarjeta, en texto, para afirmar las **reglas de estilo** donde
 * viven. Hace falta porque nativewind **compila** las clases: en el DOM no queda
 * `shrink-0`, sino una clase atómica generada, así que buscar la clase en el
 * elemento renderizado es buscar donde la regla no está. Es el mismo patrón que
 * usan `contrast-floor` y `typography-floor`: la regla se lee del código y su
 * **efecto** se mide en el navegador (aquí, el E2E a 360px con el precio más
 * largo posible).
 */
const CARD_SOURCE = fs.readFileSync(path.resolve(process.cwd(), 'components/WishlistCard.tsx'), 'utf8');

/**
 * El `className` de la etiqueta JSX cuyo `testID` contiene `testID`, leído del **AST** y no
 * del texto.
 *
 * Antes era un escáner de caracteres con una heurística —«el primer `>` que no forme parte
 * de una flecha»— y una heurística así se rompe con un `>=`, con un `>` dentro de una cadena
 * o con un `=>` anidado. En este repositorio **ya se parsea en tests**
 * (`icon-chrome.test.ts`), así que aquí se hace igual: se busca el elemento y se lee su
 * atributo, sin parsear a mano.
 */
function claseDeLaEtiqueta(source: string, testID: string): string {
    const file = ts.createSourceFile(
        'WishlistCard.tsx',
        source,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX
    );
    const encontradas: string[] = [];

    const visitar = (nodo: ts.Node): void => {
        if (ts.isJsxSelfClosingElement(nodo) || ts.isJsxOpeningElement(nodo)) {
            const atributos = nodo.attributes.properties;
            const id = atributos.find(
                (a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(file) === 'testID'
            );
            const clase = atributos.find(
                (a): a is ts.JsxAttribute => ts.isJsxAttribute(a) && a.name.getText(file) === 'className'
            );

            if (id?.initializer && clase?.initializer && id.initializer.getText(file).includes(testID)) {
                encontradas.push(clase.initializer.getText(file));
            }
        }
        ts.forEachChild(nodo, visitar);
    };

    visitar(file);

    if (encontradas.length === 0) {
        throw new Error(`No hay ninguna etiqueta con un testID que contenga ${testID}`);
    }
    return encontradas.join(' ');
}

describe('WishlistCard', () => {
    const mockItem: GiftItem = {
        id: '1',
        title: 'Test Gift',
        links: ['https://example.com'],
        imageUrl: 'https://example.com/image.jpg',
        price: 25,
        notes: 'Some notes',
        priority: 'high',
        reservationState: 'available'
    };

    const mockOnClick = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders correctly with all props', () => {
        render(<WishlistCard item={mockItem} isOwner={true} onClick={mockOnClick} />);

        expect(screen.getByText('Test Gift')).toBeInTheDocument();
        expect(screen.getByText('Some notes')).toBeInTheDocument();
        // Priority badge
        expect(screen.getByText(/Prioridad Alta/i)).toBeInTheDocument();
        // Enlace recortado y clickeable
        expect(screen.getByRole('link', { name: /example\.com/i })).toBeInTheDocument();
        // Tarjeta clickeable: el nombre accesible es título + prioridad + precio,
        // así que se busca por subcadena y no por igualdad exacta.
        expect(screen.getByLabelText(new RegExp(mockItem.title))).toBeInTheDocument();
    });

    it('sin moneda pinta sólo el número: no se asume EUR', () => {
        render(<WishlistCard item={mockItem} isOwner={true} />);
        expect(screen.getByText('25,00')).toBeInTheDocument();
    });

    it('con moneda pinta su símbolo', () => {
        render(<WishlistCard item={{ ...mockItem, currency: 'EUR' }} isOwner={true} />);
        // El espacio entre número y símbolo es el duro que pone `Intl`, así que se afirma con una
        // expresión y no con el carácter exacto: lo que importa es que el símbolo esté y pegado al
        // número, no qué clase de espacio eligió la plataforma.
        expect(screen.getByText(/25,00\s€/)).toBeInTheDocument();
    });

    it('con una moneda que no es el euro pinta la suya', () => {
        render(<WishlistCard item={{ ...mockItem, currency: 'USD' }} isOwner={true} />);
        expect(screen.getByText(/25,00\sUS\$/)).toBeInTheDocument();
    });

    it('pinta un precio de 0 como precio y no como ausencia', () => {
        // Cambio de contrato al pasar a número: `'0'` era verdadero y `''` falso,
        // pero con un número el `0` es falso, así que una comprobación de veracidad
        // habría escondido un precio real detrás de «Sin precio».
        render(<WishlistCard item={{ ...mockItem, price: 0 }} isOwner={true} />);
        expect(screen.getByText('0,00')).toBeInTheDocument();
        expect(screen.queryByText('Sin precio')).not.toBeInTheDocument();
    });

    it('anuncia el precio con el mismo símbolo de euro que el texto visible', () => {
        // Control negativo de la revisión R3-a11y-price, corregido de raíz: el
        // precio accesible vivía en `accessibilityValue`, que react-native-web
        // **ignora** en un `role="button"` (no emite `aria-valuetext`), así que no
        // llegaba al DOM en absoluto. Ahora viaja en el nombre accesible con el
        // mismo «€» del texto visible.
        render(<WishlistCard item={mockItem} isOwner={true} />);
        const label = screen
            .getByTestId(`wishlist-card-${mockItem.id}`)
            .querySelector('[aria-label]')
            ?.getAttribute('aria-label');

        expect(label).toContain('25,00');
    });

    it('displays "Sin precio" when price is missing', () => {
        const itemWithoutPrice = { ...mockItem, price: undefined };
        render(<WishlistCard item={itemWithoutPrice} isOwner={true} />);
        expect(screen.getByText('Sin precio')).toBeInTheDocument();
    });

    it('renders different priority badges', () => {
        const lowPriorityItem: GiftItem = { ...mockItem, priority: 'low' };
        const { rerender } = render(<WishlistCard item={lowPriorityItem} isOwner={true} />);
        expect(screen.getByText(/Prioridad Baja/i)).toBeInTheDocument();

        const mediumPriorityItem: GiftItem = { ...mockItem, priority: 'medium' };
        rerender(<WishlistCard item={mediumPriorityItem} isOwner={true} />);
        expect(screen.getByText(/Prioridad Media/i)).toBeInTheDocument();
    });

    it('calls onClick when clicked', () => {
        render(<WishlistCard item={mockItem} isOwner={true} onClick={mockOnClick} />);

        fireEvent.click(screen.getByText('Test Gift'));
        expect(mockOnClick).toHaveBeenCalledWith(mockItem);
    });

    it('does not call onClick when reserving', () => {
        const onReserve = vi.fn();
        render(
            <WishlistCard
                item={{ ...mockItem, reservationState: 'available' }}
                isOwner={false}
                onClick={mockOnClick}
                onReserve={onReserve}
            />
        );

        fireEvent.click(screen.getByTestId('wish-reserve-button'));
        expect(onReserve).toHaveBeenCalledWith(expect.objectContaining({ id: mockItem.id }));
        expect(mockOnClick).not.toHaveBeenCalled();
    });

    it('renders the reserved state for a viewer when another user reserved it', () => {
        // El check del chip de reserva es un icono (sin texto accesible propio):
        // la etiqueta «Reservado por ti» es el texto que queda junto al icono.
        const onReserve = vi.fn();
        render(
            <WishlistCard
                item={{ ...mockItem, reservationState: 'reserved_by_other' }}
                isOwner={false}
                onReserve={onReserve}
            />
        );

        expect(screen.getByText('🔒 Reservado')).toBeInTheDocument();
        expect(screen.getByText('No disponible')).toBeInTheDocument();
        expect(screen.queryByTestId('wish-reserve-button')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-cancel-reserve-button')).not.toBeInTheDocument();
    });

    it('renders the mine state and cancel action for a viewer who reserved it', () => {
        const onCancelReserve = vi.fn();
        render(
            <WishlistCard
                item={{ ...mockItem, reservationState: 'reserved_by_me' }}
                isOwner={false}
                onCancelReserve={onCancelReserve}
            />
        );

        // El «✓ Reservado por ti» original era un único <Text> con el glifo y la
        // etiqueta; ahora el check es un icono y la etiqueta un texto propio.
        expect(screen.getByText('Reservado por ti')).toBeInTheDocument();
        expect(screen.getByTestId('wish-cancel-reserve-button')).toBeInTheDocument();
        expect(screen.queryByTestId('wish-reserve-button')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTestId('wish-cancel-reserve-button'));
        expect(onCancelReserve).toHaveBeenCalledWith(expect.objectContaining({ id: mockItem.id }));
    });

    it('el chip del precio no cede y la fila de chips envuelve', () => {
        // La regla, en el código: el precio `shrink-0` (no se encoge nunca) y la fila
        // `flex-wrap` (si no caben juntos, el enlace baja de línea). Antes los dos
        // chips encogían y el que se recortaba era el precio.
        expect(CARD_SOURCE).toContain('flex-row flex-wrap items-center justify-between');
        const claseDelPrecio = claseDeLaEtiqueta(CARD_SOURCE, 'wish-price-');
        expect(claseDelPrecio).toContain('shrink-0');
        expect(claseDelPrecio).not.toContain('shrink ');

        // Y en el DOM, que el chip existe y pinta el precio entero con su símbolo.
        render(<WishlistCard item={{ ...mockItem, currency: 'EUR' }} isOwner={true} />);
        const chip = screen.getByTestId(`wish-price-${mockItem.id}`);
        expect(chip).toHaveTextContent(/25,00\s€/);
    });

    it('el enlace es un botón con el dominio y dice a dónde va', () => {
        render(<WishlistCard item={{ ...mockItem, links: ['https://www.amazon.es/dp/B0EXAMPLE'] }} isOwner={true} />);

        const link = screen.getByLabelText(/Abrir enlace: amazon\.es/);
        // Se ve el dominio, nunca la URL: el enlace real no se pinta.
        expect(link).toHaveTextContent('amazon.es');
        expect(link).not.toHaveTextContent('https://');
    });

    it('«Ya lo tengo» tiene forma de botón, no de enlace suelto', () => {
        // La forma, en el código: la MISMA que el botón secundario de la app
        // («Cancelar reserva»). Antes no tenía ni fondo ni borde.
        const claseDelBoton = claseDeLaEtiqueta(CARD_SOURCE, 'wish-already-have');
        expect(claseDelBoton).toContain('bg-surface-container-high');
        expect(claseDelBoton).toContain('rounded-full');
        expect(claseDelBoton).toContain('min-h-[44px]');

        // Y en el DOM sigue siendo el botón que borra (o marca) el deseo, con su etiqueta.
        const onDelete = vi.fn();
        render(<WishlistCard item={mockItem} isOwner={true} onDelete={onDelete} />);
        const boton = screen.getByTestId('wish-already-have');
        expect(boton).toHaveAccessibleName('Marcar como ya lo tengo');
        fireEvent.click(boton);
        expect(onDelete).toHaveBeenCalledWith(mockItem);
    });

    it('el enlace conserva el dominio entero en el nombre accesible aunque el visible se recorte', () => {
        // El helper **promete** que el nombre accesible no se recorta, y eso no estaba probado:
        // la prueba del helper solo miraba la cadena devuelta. Aquí se afirman las dos cosas a
        // la vez, que es lo que quien usa un lector de pantalla necesita: lo visible lleva
        // puntos suspensivos y lo que se **oye** lleva el dominio entero.
        render(
            <WishlistCard
                item={{ ...mockItem, links: ['https://tienda-online-muy-larga.example.es/producto'] }}
                isOwner={true}
            />
        );

        const enlace = screen.getByLabelText(/Abrir enlace:/);
        expect(enlace).toHaveTextContent('…');
        expect(enlace).toHaveAccessibleName(/tienda-online-muy-larga\.example\.es/);
    });
});

describe('WishlistCard · la categoría del deseo (T9b2 · S24, S25)', () => {
    const base: GiftItem = {
        id: 'cat-1',
        title: 'Juego de mesa Catan',
        links: [],
        price: 42,
        currency: 'EUR',
        priority: 'medium',
        reservationState: 'available',
    };

    it('la tarjeta de una lista ajena escribe el nombre de su categoría', () => {
        render(<WishlistCard item={{ ...base, category: 'games' }} isOwner={false} />);

        expect(screen.getByTestId('wish-category-cat-1')).toHaveTextContent('Juegos y juguetes');
    });

    it('sin categoría dice «Otro regalo», que es lo que se guarda cuando nada encaja', () => {
        render(<WishlistCard item={base} isOwner={false} />);

        expect(screen.getByTestId('wish-category-cat-1')).toHaveTextContent('Otro regalo');
    });

    it('con el selector de moneda, el precio no pierde su chip y la categoría va debajo', () => {
        render(<WishlistCard item={{ ...base, category: 'games' }} isOwner={false} />);

        // Las dos cosas conviven: el precio en su chip de siempre y el nombre al lado.
        expect(screen.getByTestId('wish-price-cat-1')).toHaveTextContent(/42,00\s€/);
        expect(screen.getByTestId('wish-category-cat-1')).toHaveTextContent('Juegos y juguetes');
    });
});

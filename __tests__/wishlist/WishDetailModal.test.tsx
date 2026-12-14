import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GiftItem } from '@/components/WishlistCard';
import { WishDetailModal } from '@/components/WishDetailModal';

/**
 * El detalle de un deseo **ajeno** (08 · T5a · S4, S7, S14, S16).
 *
 * Lo que se fija aquí es el contrato de lectura del artboard: de quién es el deseo y qué se
 * celebra, la banda con el **icono** (nunca la foto), la foto dentro y ampliable, la nota entera,
 * cada tienda con su dominio, la línea del deseo sin enlace ni nota, «Para quién es» sin
 * parentesco y «Otros deseos de X» siempre que los haya. Las palabras del estado de reserva
 * (T5b) también: «Lo regalas tú», «Dejar de reservarlo», «Ya lo regala otra persona» y
 * «No puedes reservarlo», con sus `testID`.
 */

const abrirEnlace = vi.hoisted(() => vi.fn());

vi.mock('@/lib/wish-link-utils', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/wish-link-utils')>()),
    openWishLink: abrirEnlace,
}));


const HOY = new Date(2026, 10, 26); // el «hoy» del artboard

const NOTA =
    'La quiero de inducción: la de casa no vale para la vitro nueva. Mejor de 6 tazas y con el mango negro, como la que tenía mi madre.';

function deseo(parcial: Partial<GiftItem> = {}): GiftItem {
    return {
        id: 'w1',
        title: 'Cafetera italiana Bialetti 6 tazas',
        links: [],
        price: 34.95,
        currency: 'EUR',
        priority: 'medium',
        ...parcial,
    };
}

const JAVIER = {
    display_name: 'Javier Martín',
    avatar_url: '🎸',
    name_day: '2000-12-03',
    birth_date: '1990-03-12',
    shirt_size: 'L',
    pants_size: '42',
    shoe_size: '43',
};

const GRUPOS = [{ id: 'g1', name: 'Familia Martín' }];

function pintar(parcial: Partial<React.ComponentProps<typeof WishDetailModal>> = {}) {
    return render(
        <WishDetailModal
            visible
            item={deseo()}
            onClose={() => {}}
            isOwner={false}
            person={JAVIER}
            personGroups={GRUPOS}
            today={HOY}
            {...parcial}
        />,
    );
}

describe('detalle ajeno · de quién es y qué se celebra (08 · P1)', () => {
    it('dice de qué lista viene y qué fecha se acerca, con los días que faltan', () => {
        pintar();

        expect(screen.getByText('De la lista de Javier Martín')).toBeInTheDocument();
        expect(
            screen.getByText('Su santo, 3 de diciembre · faltan 7 días. Su cumpleaños, el 12 de marzo.'),
        ).toBeInTheDocument();
    });

    it('el título se anuncia con el testID que fijan los e2e', () => {
        pintar();

        expect(screen.getByTestId('wish-detail-title')).toHaveTextContent('Cafetera italiana Bialetti 6 tazas');
    });

    it('la ilusión se dice en tercera persona', () => {
        pintar();

        expect(screen.getByTestId('wish-detail-priority')).toHaveTextContent('Le gustaría');
        expect(screen.queryByText('Me gustaría')).not.toBeInTheDocument();
    });
});

describe('detalle ajeno · la banda lleva el icono y la foto va dentro (S14, S16)', () => {
    it('la banda pinta el icono de la categoria y el precio, nunca la foto (S24, S25)', () => {
        pintar({
            item: deseo({ category: 'home', imageUrl: 'https://cdn.example/cafetera.jpg' }),
        });

        const banda = screen.getByTestId('wish-detail-band-w1');
        // El icono de «Hogar y cocina» (§9.1), no el regalo genérico de antes.
        expect(within(banda).getByText('coffee-maker')).toBeInTheDocument();
        expect(within(banda).queryByText('gift')).not.toBeInTheDocument();
        expect(within(banda).getByTestId('wish-detail-price-w1')).toHaveTextContent(/^34,95\s€$/);
        // S25: el amigo también ve la categoría, no solo el dueño.
        expect(within(banda).getByTestId('wish-detail-category-w1')).toHaveTextContent('Hogar y cocina');
        expect(within(banda).queryByTestId('wish-detail-photo')).not.toBeInTheDocument();
    });

    it('sin categoria la banda dice «Otro regalo» con el regalo de siempre', () => {
        pintar();

        const banda = screen.getByTestId('wish-detail-band-w1');
        expect(within(banda).getByText('gift')).toBeInTheDocument();
        expect(within(banda).getByTestId('wish-detail-category-w1')).toHaveTextContent('Otro regalo');
    });

    it('la banda pinta el icono del regalo y el precio, nunca la foto', () => {
        pintar({ item: deseo({ imageUrl: 'https://cdn.example/cafetera.jpg' }) });

        const banda = screen.getByTestId('wish-detail-band-w1');
        expect(within(banda).getByText('gift')).toBeInTheDocument();
        expect(within(banda).getByTestId('wish-detail-price-w1')).toHaveTextContent(/^34,95\s€$/);
        expect(within(banda).queryByTestId('wish-detail-photo')).not.toBeInTheDocument();
    });

    it('la foto del producto se pinta dentro del deseo y se amplía al pulsarla', () => {
        pintar({ item: deseo({ imageUrl: 'https://cdn.example/cafetera.jpg' }) });

        const foto = screen.getByTestId('wish-detail-photo');
        expect(foto).toHaveAttribute('aria-label', 'Ampliar la foto de Cafetera italiana Bialetti 6 tazas');

        fireEvent.click(foto);
        expect(screen.getByTestId('wish-photo-viewer')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('wish-photo-viewer-close'));
        expect(screen.queryByTestId('wish-photo-viewer')).not.toBeInTheDocument();
    });

    it('la ampliación se cierra con Escape', () => {
        pintar({ item: deseo({ imageUrl: 'https://cdn.example/cafetera.jpg' }) });

        fireEvent.click(screen.getByTestId('wish-detail-photo'));
        expect(screen.getByTestId('wish-photo-viewer')).toBeInTheDocument();

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByTestId('wish-photo-viewer')).not.toBeInTheDocument();
    });

    it('sin foto no queda un hueco', () => {
        pintar();

        expect(screen.queryByTestId('wish-detail-photo')).not.toBeInTheDocument();
    });
});

describe('detalle ajeno · la ficha (08 · P1, P6)', () => {
    it('la nota se lee entera, con su etiqueta', () => {
        pintar({ item: deseo({ notes: NOTA }) });

        expect(screen.getByTestId('wish-detail-note')).toHaveTextContent(NOTA);
    });

    it('cada tienda lleva su dominio y su URL, y se anuncia por la tienda completa', () => {
        pintar({ item: deseo({ links: ['https://www.amazon.es/dp/B00E9N7R3U'] }) });

        expect(screen.getByText('Dónde comprarlo')).toBeInTheDocument();
        expect(screen.getByText('amazon.es')).toBeInTheDocument();
        expect(screen.getByText('amazon.es/dp/B00E9N7R3U')).toBeInTheDocument();
        expect(
            screen.getByLabelText(
                'Abrir en la tienda (amazon.es): Cafetera italiana Bialetti 6 tazas',
            ),
        ).toBeInTheDocument();
    });

    it('sin enlace ni nota lo dice y se pregunta a la persona, sin bloque de tiendas', () => {
        pintar({ item: deseo({ notes: undefined, links: [] }) });

        expect(
            screen.getByText(
                'Este deseo no tiene enlace ni nota: si te falta un dato, pregúntale a Javier Martín.',
            ),
        ).toBeInTheDocument();
        expect(screen.queryByText('Dónde comprarlo')).not.toBeInTheDocument();
    });
});

describe('detalle ajeno · «Para quién es» sin parentesco (08 · D1, S16)', () => {
    it('dice el nombre, los grupos y las tallas', () => {
        pintar();

        expect(screen.getByText('Para quién es')).toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-person-name')).toHaveTextContent('Javier Martín');
        expect(screen.getByText('Familia Martín')).toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-person-sizes')).toHaveTextContent('CamisetaL');
        expect(screen.getByTestId('wish-detail-person-sizes')).toHaveTextContent('Pantalón42');
        expect(screen.getByTestId('wish-detail-person-sizes')).toHaveTextContent('Calzado43');
    });

    it('no nombra el parentesco en ninguna parte', () => {
        pintar();

        expect(screen.queryByText(/hermano|hermana|primo|cuñad/i)).not.toBeInTheDocument();
    });

    it('sin tallas puestas lo dice en vez de dejar la tarjeta vacía', () => {
        pintar({ person: { display_name: 'Javier Martín' } });

        expect(screen.getByTestId('wish-detail-person-sizes')).toHaveTextContent('No ha puesto sus tallas.');
    });
});

describe('detalle ajeno · «Otros deseos de X» (08 · P6, S16)', () => {
    const hermano = deseo({ id: 'w2', title: 'Juego de mesa Catan', price: 42, links: ['https://amzn.to/x'], notes: 'Cualquiera', category: 'games' });
    const otroSinPrecio = deseo({ id: 'w3', title: 'Auriculares para correr', price: null, category: 'tech' });

    it('salen siempre que la persona tenga otros deseos, aunque el deseo tenga enlace y nota', () => {
        pintar({ item: deseo({ notes: NOTA, links: ['https://amazon.es/x'] }), siblings: [hermano, otroSinPrecio] });

        expect(screen.getByText('Otros deseos de Javier Martín')).toBeInTheDocument();
        expect(screen.getByText('Juego de mesa Catan')).toBeInTheDocument();
        expect(screen.getByText('Auriculares para correr')).toBeInTheDocument();
    });

    it('cada fila dice su precio, y «Sin precio» cuando no lo tiene', () => {
        pintar({ siblings: [hermano, otroSinPrecio] });

        expect(screen.getByTestId('wish-detail-sibling-w2')).toHaveTextContent(/42,00\s€/);
        expect(screen.getByTestId('wish-detail-sibling-w3')).toHaveTextContent('Sin precio');
    });

    it('cada fila dice su precio y su categoria, como el artboard (08 · P6, S24, S25)', () => {
        pintar({ siblings: [hermano, otroSinPrecio] });

        expect(screen.getByTestId('wish-detail-sibling-w2')).toHaveTextContent(/42,00\s€ · Juegos y juguetes/);
        expect(screen.getByTestId('wish-detail-sibling-w3')).toHaveTextContent('Sin precio · Tecnología');
    });

    it('tocar otro deseo lo abre', () => {
        const abrir = vi.fn();
        pintar({ siblings: [hermano], onOpenSibling: abrir });

        fireEvent.click(screen.getByTestId('wish-detail-sibling-w2'));
        expect(abrir).toHaveBeenCalledWith(expect.objectContaining({ id: 'w2' }));
    });

    it('sin otros deseos no hay bloque ni encabezado', () => {
        pintar({ siblings: [] });

        expect(screen.queryByText('Otros deseos de Javier Martín')).not.toBeInTheDocument();
    });
});

describe('detalle ajeno · el estado de la reserva dicho con palabras (08 · P1, P3, P4 · T5b)', () => {
    it('libre: la barra fija ofrece «Lo regalo yo» con el aviso de la sorpresa', () => {
        const reservar = vi.fn();
        pintar({ item: deseo({ reservationState: 'available' }), onReserve: reservar });

        expect(screen.getByText('Lo regalo yo')).toBeInTheDocument();
        expect(
            screen.getByText('Solo tú verás «Lo regalas tú». El grupo solo verá que está reservado.'),
        ).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('wish-detail-reserve-button'));
        expect(reservar).toHaveBeenCalledTimes(1);
    });

    it('reservado por ti: el aviso verde «Lo regalas tú» y «Dejar de reservarlo», sin fecha', () => {
        const cancelar = vi.fn();
        pintar({ item: deseo({ reservationState: 'reserved_by_me' }), onCancelReserve: cancelar });

        const aviso = screen.getByTestId('wish-detail-reserved-by-me');
        expect(aviso).toHaveTextContent('Lo regalas tú');
        // El icono de deshacer del artboard (Feather no tiene `undo`: se usa `rotate-ccw`).
        const boton = screen.getByTestId('wish-detail-cancel-reserve-button');
        expect(boton).toHaveTextContent('Dejar de reservarlo');
        expect(within(boton).getByText('rotate-ccw')).toBeInTheDocument();
        expect(
            screen.getByText('Si lo dejas libre, el deseo vuelve a estar disponible para el grupo.'),
        ).toBeInTheDocument();
        // El propietario descartó la fecha de reserva (S16): no hay migración ni «Reservado el …».
        expect(screen.queryByText(/Reservado el/i)).not.toBeInTheDocument();

        // Dejar de reservarlo no pide confirmación: es la acción de la barra, tal cual.
        fireEvent.click(boton);
        expect(cancelar).toHaveBeenCalledTimes(1);
    });

    it('reservado por otra persona: lo dice sin nombre y explica por qué no puedes reservarlo', () => {
        pintar({ item: deseo({ reservationState: 'reserved_by_other' }), onReserve: vi.fn() });

        expect(screen.getByTestId('wish-detail-reserved-by-other')).toHaveTextContent(
            'Ya lo regala otra persona',
        );
        expect(
            screen.getByText('Si esa persona cambia de idea, volverá a quedar libre.'),
        ).toBeInTheDocument();
        expect(screen.getByText('No puedes reservarlo')).toBeInTheDocument();
        expect(
            screen.getByText(
                'La app no dice quién lo ha reservado: así el regalo sigue siendo su sorpresa.',
            ),
        ).toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserve-button')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-cancel-reserve-button')).not.toBeInTheDocument();
    });

    it('con el estado degradado lo dice en vez de ofrecer reservar', () => {
        pintar({ item: deseo({ reservationState: 'unknown' }), onReserve: vi.fn() });

        expect(screen.getByText('No sabemos si está reservado')).toBeInTheDocument();
        expect(
            screen.getByText(
                'No hemos podido comprobar las reservas. Recarga la página para verlo con certeza.',
            ),
        ).toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserve-button')).not.toBeInTheDocument();
    });

    it('la barra fija vive al pie de la hoja en móvil y en la columna de la decisión en escritorio', () => {
        const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');
        const fijarAncho = (width: number) =>
            Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });

        try {
            fijarAncho(390);
            const { unmount } = pintar({ item: deseo({ reservationState: 'available' }), onReserve: vi.fn() });
            expect(screen.getByTestId('wish-detail-action-bar')).toBeInTheDocument();
            unmount();

            fijarAncho(1280);
            pintar({ item: deseo({ reservationState: 'available' }), onReserve: vi.fn() });
            // En escritorio la decisión es una tarjeta de la columna derecha (08 · D1), no una
            // barra pegada al pie: el botón sigue ahí, con su aviso.
            expect(screen.queryByTestId('wish-detail-action-bar')).not.toBeInTheDocument();
            expect(screen.getByTestId('wish-detail-reserve-button')).toBeInTheDocument();
            expect(screen.getByText('Este regalo está libre')).toBeInTheDocument();
        } finally {
            if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
        }
    });

    it('en el deseo propio no hay acciones ni estado de reserva', () => {
        pintar({ isOwner: true, item: deseo({ reservationState: 'available' }), onReserve: vi.fn() });

        expect(screen.queryByTestId('wish-detail-action-bar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserve-button')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserved-by-me')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reserved-by-other')).not.toBeInTheDocument();
        expect(screen.queryByText('Lo regalo yo')).not.toBeInTheDocument();
    });
});

describe('detalle ajeno · el enlace de la tienda avisa si no se puede abrir', () => {
    beforeEach(() => {
        abrirEnlace.mockReset();
    });

    it('abre la tienda en su URL normalizada', () => {
        abrirEnlace.mockResolvedValue({ ok: true });
        pintar({ item: deseo({ links: ['https://amazon.es/dp/B00E9N7R3U'] }) });

        fireEvent.click(screen.getByTestId('wish-detail-store-0'));
        expect(abrirEnlace).toHaveBeenCalledWith('https://amazon.es/dp/B00E9N7R3U');
    });

    it('si falla, lo cuenta con un aviso', async () => {
        abrirEnlace.mockResolvedValue({ ok: false, message: 'No se pudo abrir el enlace.' });
        pintar({ item: deseo({ links: ['https://amazon.es/dp/B00E9N7R3U'] }) });

        fireEvent.click(screen.getByTestId('wish-detail-store-0'));
        expect(await screen.findByText('No se pudo abrir el enlace.')).toBeInTheDocument();
    });
});

describe('detalle propio (08 · P5, D2, T5c)', () => {
    const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    const fijarAncho = (width: number) =>
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    const VISIBILIDAD = { line: 'Solo lo ve Familia Martín', notSeen: 'Amigos de la Uni no lo ve.' };

    function pintarPropio(parcial: Partial<React.ComponentProps<typeof WishDetailModal>> = {}) {
        return pintar({
            isOwner: true,
            person: null,
            personGroups: [],
            siblings: [],
            item: deseo({ notes: 'De inducción.' }),
            ownerVisibility: VISIBILIDAD,
            ...parcial,
        });
    }

    afterEach(() => {
        if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
    });

    it('móvil: la banda del deseo propio también lleva su categoria (S25)', () => {
        fijarAncho(390);
        pintarPropio({ item: deseo({ category: 'books', notes: 'De inducción.' }) });

        const banda = screen.getByTestId('wish-detail-band-w1');
        expect(within(banda).getByText('book-open-variant')).toBeInTheDocument();
        expect(within(banda).getByTestId('wish-detail-category-w1')).toHaveTextContent('Libros');
    });

    it('móvil: la sorpresa con sus palabras, quién puede verlo y las dos acciones', () => {
        fijarAncho(390);
        const onEdit = vi.fn();
        const onAlreadyHave = vi.fn();
        pintarPropio({ onEdit, onAlreadyHave });

        expect(screen.getByTestId('wish-detail-surprise')).toHaveTextContent(
            'Tus regalos son sorpresa: aquí no verás si alguien lo ha reservado, ni quién. Ni siquiera un hueco en blanco.',
        );
        const quien = screen.getByTestId('wish-detail-visibility');
        expect(within(quien).getByText('¿Quién puede verlo?')).toBeInTheDocument();
        expect(within(quien).getByText('Solo lo ve Familia Martín')).toBeInTheDocument();
        expect(within(quien).getByText('Amigos de la Uni no lo ve.')).toBeInTheDocument();

        expect(screen.queryByText('De tu lista')).not.toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-edit')).toHaveTextContent('Editar');
        expect(screen.getByTestId('wish-detail-edit')).not.toHaveTextContent('Editar deseo');
        expect(screen.getByRole('button', { name: 'Editar: Cafetera italiana Bialetti 6 tazas' })).toBeInTheDocument();
        // T9a2 · S24: en el detalle propio el botón también dice que el deseo se mueve a Recibidos.
        expect(
            screen.getByRole('button', {
                name: 'Ya lo tengo: mover a Recibidos Cafetera italiana Bialetti 6 tazas',
            }),
        ).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('wish-detail-edit'));
        fireEvent.click(screen.getByText('Cambiar los grupos'));
        fireEvent.click(screen.getByTestId('wish-detail-already-have'));
        expect(onEdit).toHaveBeenCalledTimes(2);
        expect(onEdit.mock.calls[0][0].id).toBe('w1');
        expect(onAlreadyHave).toHaveBeenCalledTimes(1);

        // Ni reservas ni la persona: es tu deseo.
        expect(screen.queryByTestId('wish-detail-action-bar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-reservation')).not.toBeInTheDocument();
        // El lápiz del artboard en «Editar».
        expect(within(screen.getByTestId('wish-detail-edit')).getByTestId('wish-detail-edit-icon')).toBeInTheDocument();
    });

    it('sin enlace ni nota no pinta la línea «pregúntale a X» del deseo ajeno (08 · P6)', () => {
        fijarAncho(390);
        // Aunque llegara la persona, en tu propio deseo no hay a quién preguntarle.
        pintarPropio({ item: deseo({ links: [], notes: undefined }), person: JAVIER });
        expect(screen.queryByTestId('wish-detail-empty')).not.toBeInTheDocument();
    });

    it('escritorio: «De tu lista», «Editar deseo» y la sorpresa sin la segunda frase', () => {
        fijarAncho(1280);
        // Con estado de reserva y manejadores de reserva a propósito: ni así se pinta la decisión.
        pintarPropio({
            item: deseo({ notes: 'De inducción.', reservationState: 'reserved_by_me' }),
            onReserve: vi.fn(),
            onCancelReserve: vi.fn(),
            onEdit: vi.fn(),
            onAlreadyHave: vi.fn(),
        });

        expect(screen.queryByTestId('wish-detail-reservation')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-action-bar')).not.toBeInTheDocument();
        expect(screen.queryByText('Este regalo está libre')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-cancel-reserve-button')).not.toBeInTheDocument();

        expect(screen.getByText('De tu lista')).toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-edit')).toHaveTextContent('Editar deseo');
        expect(screen.getByTestId('wish-detail-surprise')).toHaveTextContent(
            'Tus regalos son sorpresa: aquí no verás si alguien lo ha reservado, ni quién.',
        );
        expect(screen.getByTestId('wish-detail-surprise')).not.toHaveTextContent('Ni siquiera');
        expect(screen.getByTestId('wish-detail-visibility')).toBeInTheDocument();
    });

    it('sin manejadores no ofrece nada que escriba', () => {
        fijarAncho(390);
        pintarPropio();
        expect(screen.queryByTestId('wish-detail-edit')).not.toBeInTheDocument();
        expect(screen.queryByTestId('wish-detail-already-have')).not.toBeInTheDocument();
        expect(screen.queryByText('Cambiar los grupos')).not.toBeInTheDocument();
        expect(screen.getByTestId('wish-detail-surprise')).toBeInTheDocument();
    });
});

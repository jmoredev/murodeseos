import { describe, expect, it } from 'vitest';
import {
    ALREADY_RESERVED_TOAST,
    CANCEL_RESERVE_HINT,
    RESERVE_ACTION_HINT,
    RESERVE_SHEET_BODY,
    RESERVE_SHEET_CANCEL,
    RESERVE_SHEET_CONFIRM,
    RESERVE_SHEET_TITLE,
    RESERVED_BY_ME_LABEL,
    RESERVED_BY_OTHER_LABEL,
    RESERVED_BY_OTHER_NOTE,
    UNAVAILABLE_LABEL,
    UNKNOWN_LABEL,
    reservationPanel,
    reserveSheetWish,
} from '@/lib/wishlist/reservation';

/**
 * Las palabras del estado de reserva (artboard `design/rediseno-muro/08-detalle-deseo.html`,
 * T5b · S4, S7, S16).
 *
 * El contrato es el texto, y por eso vive en un módulo y se prueba sin render: la hoja del móvil,
 * el diálogo de escritorio y la barra fija dicen lo mismo con las mismas palabras.
 *
 * Reglas del artboard que se fijan aquí:
 *
 * - **El estado se dice con palabras** (08 · P3, P4): «Lo regalas tú» o «Ya lo regala otra
 *   persona»; nunca un hueco gris que haya que interpretar.
 * - **Nadie desvela quién** (08 · P4): la ficha de «reservado por otra persona» lleva una frase
 *   **fija**, sin nombre ni hueco para ponerlo — el estado sólo distingue «lo reservaste tú» de
 *   «lo reservó otra persona».
 * - **Sin fecha de reserva** (decisión del propietario, S16): «Lo regalas tú» y nada más; no hay
 *   «Reservado el 26 de noviembre».
 * - **Reservar pide confirmación y dejarlo libre no** (S16): sólo la acción de reservar pasa por
 *   la hoja «¿Lo regalas tú?».
 */

describe('estado de la reserva dicho con palabras (08 · P1, P3, P4)', () => {
    it('libre: «Lo regalo yo» con el aviso de que sólo tú verás el estado', () => {
        expect(reservationPanel('available')).toEqual({
            banner: null,
            note: null,
            blocked: null,
            action: { kind: 'reserve', label: 'Lo regalo yo' },
            hint: RESERVE_ACTION_HINT,
        });
        expect(RESERVE_ACTION_HINT).toBe(
            'Solo tú verás «Lo regalas tú». El grupo solo verá que está reservado.',
        );
    });

    it('reservado por ti: el aviso verde y «Dejar de reservarlo», sin fecha', () => {
        const panel = reservationPanel('reserved_by_me');

        expect(panel.banner).toBe(RESERVED_BY_ME_LABEL);
        expect(RESERVED_BY_ME_LABEL).toBe('Lo regalas tú');
        expect(panel.action).toEqual({ kind: 'cancel', label: 'Dejar de reservarlo' });
        expect(panel.hint).toBe(CANCEL_RESERVE_HINT);
        expect(CANCEL_RESERVE_HINT).toBe(
            'Si lo dejas libre, el deseo vuelve a estar disponible para el grupo.',
        );
        // Sin fecha: el propietario descartó «Reservado el <fecha>» (S16).
        expect(panel.note).toBeNull();
        expect(JSON.stringify(panel)).not.toMatch(/Reservado el/);
    });

    it('reservado por otra persona: lo dice sin nombre y ofrece la vuelta a libre', () => {
        const panel = reservationPanel('reserved_by_other');

        expect(panel.banner).toBe(RESERVED_BY_OTHER_LABEL);
        expect(RESERVED_BY_OTHER_LABEL).toBe('Ya lo regala otra persona');
        // «Si esa persona cambia de idea, volverá a quedar libre»: sin prometer aviso (eso es T8).
        expect(panel.note).toBe(RESERVED_BY_OTHER_NOTE);
        expect(RESERVED_BY_OTHER_NOTE).toBe('Si esa persona cambia de idea, volverá a quedar libre.');
        expect(panel.blocked).toEqual({
            title: UNAVAILABLE_LABEL,
            detail: 'La app no dice quién lo ha reservado: así el regalo sigue siendo su sorpresa.',
        });
        expect(UNAVAILABLE_LABEL).toBe('No puedes reservarlo');
        // No hay botón: el estado lo pone otra persona, no tú.
        expect(panel.action).toBeNull();
        expect(panel.hint).toBeNull();
    });

    it('el estado reservado por otra persona no admite un nombre: es una frase fija', () => {
        // El estado que devuelve la base sólo distingue «es mía» de «es de otra persona»; el nombre
        // de quien reserva no sale de `get_wishlist_reservation_states`. Si la frase se construyera
        // con un nombre, esta igualdad exacta dejaría de cumplirse.
        const panel = reservationPanel('reserved_by_other');
        expect([panel.banner, panel.note, panel.blocked?.title, panel.blocked?.detail]).toEqual([
            'Ya lo regala otra persona',
            'Si esa persona cambia de idea, volverá a quedar libre.',
            'No puedes reservarlo',
            'La app no dice quién lo ha reservado: así el regalo sigue siendo su sorpresa.',
        ]);
    });

    it('estado degradado: lo dice en vez de ofrecer reservar', () => {
        const panel = reservationPanel('unknown');

        expect(panel.blocked?.title).toBe(UNKNOWN_LABEL);
        expect(panel.blocked?.title).toBe('No sabemos si está reservado');
        expect(panel.blocked?.detail).toBe(
            'No hemos podido comprobar las reservas. Recarga la página para verlo con certeza.',
        );
        expect(panel.action).toBeNull();
    });
});

describe('la hoja «¿Lo regalas tú?» (08 · P2)', () => {
    it('dice el título, el deseo con su precio y por qué se pide confirmación', () => {
        expect(RESERVE_SHEET_TITLE).toBe('¿Lo regalas tú?');
        expect(RESERVE_SHEET_BODY).toBe(
            'El resto del grupo lo verá como reservado y nadie lo repetirá. Si cambias de idea, podrás dejarlo libre cuando quieras.',
        );
        expect(RESERVE_SHEET_CONFIRM).toBe('Sí, lo regalo yo');
        expect(RESERVE_SHEET_CANCEL).toBe('Ahora no');
    });

    it('la línea del deseo lleva el título, el precio con su moneda y la categoría, como el artboard 08', () => {
        const wish = reserveSheetWish({
            title: 'Cafetera italiana',
            price: 34.95,
            currency: 'EUR',
            category: 'home',
        });

        expect(wish.title).toBe('Cafetera italiana');
        // T9b2 · S25: «34,95 € · Hogar y cocina». El dato se lee, no se deduce del dibujo.
        expect(wish.detail).toMatch(/^34,95\s€ · Hogar y cocina$/);
    });

    it('sin precio la línea lo dice, no queda vacía', () => {
        // Sin precio se dice el precio ausente… y la categoría, que no depende de él.
        expect(reserveSheetWish({ title: 'Cafetera italiana', price: null }).detail).toBe(
            'Sin precio · Otro regalo',
        );
    });

    it('una categoría que no es de las doce se lee como «Otro regalo»', () => {
        expect(
            reserveSheetWish({ title: 'X', price: null, category: 'inventada' }).detail,
        ).toBe('Sin precio · Otro regalo');
    });
});

describe('la carrera de dos reservas lo dice con la verdad (S16)', () => {
    it('el aviso de «ya lo regala otra persona» no culpa al usuario ni invita a reintentar', () => {
        expect(ALREADY_RESERVED_TOAST).toBe('Ese regalo ya lo regala otra persona.');
        expect(ALREADY_RESERVED_TOAST).not.toMatch(/reintent|vuelve a intentarlo/i);
    });
});

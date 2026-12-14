import { describe, expect, it } from 'vitest';
import type { Notification } from '@/lib/notification-utils';
import { AVISOS_COPY } from '@/lib/avisos/copy';
import { avisoRowLabel, buildAvisoRow, type AvisoHref } from '@/lib/avisos/rows';

/**
 * La frase de cada aviso y a dónde lleva (09 · T8a · S4, S21).
 *
 * El artboard manda en lo que se lee: cada aviso es **una frase con nombre propio** —«Javier ha
 * añadido «El infinito en un junco».»— con el nombre delante y el título entre comillas angulares.
 * El grupo y la hora no van en la frase, sino en su línea de metadatos, menos en la fila de deseo
 * eliminado y en la del deseo que ya tiene su dueño, que el artboard dibuja con la frase
 * tranquilizadora «No hace falta que la compres».
 *
 * Lo que se conserva del código de hoy es el **destino**: un aviso de deseo añadido abre la lista
 * de quien lo publicó con el `?wish=` que abre ese deseo exacto (S16), y `wish_deleted_by_owner` es
 * la única fila que no navega (S21).
 */

const HOY = new Date(2026, 10, 26, 9, 41);
const HACE_20_MIN = new Date(HOY.getTime() - 20 * 60_000).toISOString();

function aviso(extra: Omit<Partial<Notification>, 'type'> & { type: string }): Notification {
    return {
        id: 'n-1',
        user_id: 'yo',
        actor_id: 'actor-1',
        is_read: false,
        created_at: HACE_20_MIN,
        metadata: {},
        actor: { display_name: 'Javier', avatar_url: '🎸' },
        group: { name: 'Familia Martín' },
        ...extra,
    } as unknown as Notification;
}

describe('deseo añadido (09 · P1)', () => {
    it('«Javier ha añadido «El infinito en un junco».»', () => {
        const fila = buildAvisoRow(
            aviso({ type: 'wish_added', wish_id: 'wish-1', wish: { title: 'El infinito en un junco' } }),
            HOY,
        );

        expect(fila.actorName).toBe('Javier');
        expect(fila.rest).toBe('ha añadido «El infinito en un junco».');
        expect(fila.sentence).toBe('Javier ha añadido «El infinito en un junco».');
        expect(fila.groupName).toBe('Familia Martín');
        expect(fila.time).toBe('hace 20 min');
        expect(fila.kind).toBe('added');
    });

    it('el título del metadata manda sobre el de la tabla (el deseo puede haberse borrado)', () => {
        const fila = buildAvisoRow(
            aviso({
                type: 'wish_added',
                metadata: { wish_title: 'Cafetera italiana de 6 tazas' },
                wish: { title: 'Otro título' },
            }),
            HOY,
        );

        expect(fila.rest).toBe('ha añadido «Cafetera italiana de 6 tazas».');
    });

    it('sin título se dice «un deseo», no se dejan las comillas vacías', () => {
        const fila = buildAvisoRow(aviso({ type: 'wish_added' }), HOY);

        expect(fila.rest).toBe('ha añadido «un deseo».');
    });

    it('abre la lista de quien lo publicó y ese deseo exacto, como hoy (S16)', () => {
        const fila = buildAvisoRow(
            aviso({ type: 'wish_added', actor_id: 'actor-1', wish_id: 'wish-9' }),
            HOY,
        );

        // Exactamente el mismo contrato que tenía `NotificationMenu.handleNotificationClick` (retirada en T8c).
        expect(fila.href).toEqual({
            pathname: '/wishlist/[id]',
            params: { id: 'actor-1', name: 'Javier', wish: 'wish-9' },
        });
    });

    it('sin `wish_id` el enlace no lleva el parámetro `wish`', () => {
        const fila = buildAvisoRow(aviso({ type: 'wish_added', actor_id: 'actor-1' }), HOY);

        expect(fila.href).toEqual({
            pathname: '/wishlist/[id]',
            params: { id: 'actor-1', name: 'Javier' },
        });
    });

    it('sin perfil legible, navega igual con «Usuario» (el respaldo de hoy)', () => {
        const fila = buildAvisoRow(
            aviso({ type: 'wish_added', actor_id: 'actor-1', actor: undefined }),
            HOY,
        );

        expect(fila.actorName).toBe('Alguien');
        expect((fila.href as Extract<AvisoHref, { pathname: string }>).params.name).toBe('Usuario');
    });
});

describe('deseo reservado (09 · P1)', () => {
    it('«La abuela Carmen ha reservado «Cafetera italiana de 6 tazas».»', () => {
        const fila = buildAvisoRow(
            aviso({
                type: 'wish_reserved',
                actor: { display_name: 'La abuela Carmen', avatar_url: '👵' },
                wish: { title: 'Cafetera italiana de 6 tazas' },
            }),
            HOY,
        );

        expect(fila.sentence).toBe('La abuela Carmen ha reservado «Cafetera italiana de 6 tazas».');
        expect(fila.kind).toBe('reserved');
        expect(fila.href).toBeNull();
    });
});

describe('deseo eliminado por su dueño (09 · P2)', () => {
    const fila = buildAvisoRow(
        aviso({
            type: 'wish_deleted_by_owner',
            actor: { display_name: 'Marta', avatar_url: '📚' },
            wish: { title: 'Lámpara de mesa de madera' },
        }),
        HOY,
    );

    it('«Marta ha eliminado «Lámpara de mesa de madera», que tenías reservada.»', () => {
        expect(fila.sentence).toBe(
            'Marta ha eliminado «Lámpara de mesa de madera», que tenías reservada.',
        );
        expect(fila.kind).toBe('deleted');
    });

    it('es la única fila que no navega (S21)', () => {
        expect(fila.href).toBeNull();
    });

    it('lleva la frase tranquilizadora en la línea de metadatos, y no el grupo (09 · P2)', () => {
        expect(fila.emphasis).toBe(AVISOS_COPY.deletedReassurance);
        expect(fila.groupName).toBeNull();
    });
});

describe('celebraciones (09 · Notas)', () => {
    it('cumpleaños: se conserva el significado de hoy, sin grupo en la frase', () => {
        const fila = buildAvisoRow(aviso({ type: 'birthday' }), HOY);

        expect(fila.sentence).toBe('Javier cumple años pronto.');
        expect(fila.kind).toBe('birthday');
    });

    it('onomástica: se conserva el significado de hoy, sin grupo en la frase', () => {
        const fila = buildAvisoRow(
            aviso({ type: 'name_day', actor: { display_name: 'Carmen', avatar_url: '👵' } }),
            HOY,
        );

        expect(fila.sentence).toBe('Carmen celebra su onomástica pronto.');
        expect(fila.kind).toBe('name_day');
    });
});

describe('sorteo y tipos desconocidos', () => {
    it('el sorteo conserva las palabras de hoy', () => {
        const fila = buildAvisoRow(
            aviso({ type: 'draw_performed', actor: { display_name: 'Pablo', avatar_url: '🚲' } }),
            HOY,
        );

        expect(fila.sentence).toBe('Pablo ha realizado el sorteo del Amigo Invisible.');
        expect(fila.kind).toBe('draw');
    });

    it('un tipo que la base de hoy no crea se lee como un aviso, sin decir «Notificación»', () => {
        const fila = buildAvisoRow(aviso({ type: 'algo_nuevo', actor: undefined }), HOY);

        expect(fila.sentence).toBe('Alguien te ha enviado un aviso.');
        expect(fila.kind).toBe('unknown');
        expect(fila.href).toBeNull();
    });
});

describe('«Sin leer» en palabras (09 · nota 4)', () => {
    it('la etiqueta accesible es la frase entera y suma «Sin leer» cuando toca', () => {
        const sinLeer = buildAvisoRow(aviso({ type: 'wish_added', wish: { title: 'Un libro' } }), HOY);
        const leido = buildAvisoRow(
            aviso({ type: 'wish_added', is_read: true, wish: { title: 'Un libro' } }),
            HOY,
        );

        expect(avisoRowLabel(sinLeer)).toBe('Javier ha añadido «Un libro». Sin leer');
        expect(avisoRowLabel(leido)).toBe('Javier ha añadido «Un libro».');
    });

    it('el avatar es el del perfil y el tipo se guarda para el distintivo de la fila', () => {
        const fila = buildAvisoRow(aviso({ type: 'wish_reserved' }), HOY);

        expect(fila.avatar).toBe('🎸');
        expect(fila.unread).toBe(true);
    });
});

describe('reserva retirada (T8f · S22)', () => {
    function retirada(extra: Omit<Partial<Notification>, 'type'> = {}): Notification {
        return aviso({
            type: 'wish_unreserved',
            actor_id: null,
            actor: undefined,
            wish_id: 'wish-9',
            wish: { title: 'Otro título' },
            metadata: { wish_title: 'Cafetera italiana de 6 tazas', owner_id: 'duena-1', owner_name: 'Marta' },
            ...extra,
        } as Omit<Partial<Notification>, 'type'> & { type: string });
    }

    it('«Alguien ha dejado libre «…».», anónimo y con su grupo', () => {
        const fila = buildAvisoRow(retirada(), HOY);

        expect(fila.kind).toBe('unreserved');
        expect(fila.actorName).toBe('Alguien');
        expect(fila.rest).toBe('ha dejado libre «Cafetera italiana de 6 tazas».');
        expect(fila.sentence).toBe('Alguien ha dejado libre «Cafetera italiana de 6 tazas».');
        expect(fila.groupName).toBe('Familia Martín');
        expect(fila.emphasis).toBeNull();
        expect(fila.avatar).toBeNull();
        expect(avisoRowLabel(fila)).toBe('Alguien ha dejado libre «Cafetera italiana de 6 tazas». Sin leer');
    });

    it('abre ese deseo en la lista de su dueña, que ya se puede reservar', () => {
        const fila = buildAvisoRow(retirada(), HOY);

        expect(fila.href).toEqual<AvisoHref>({
            pathname: '/wishlist/[id]',
            params: { id: 'duena-1', name: 'Marta', wish: 'wish-9' },
        });
    });

    it('sin dueña en el metadata no navega; sin su nombre usa el respaldo de siempre', () => {
        expect(buildAvisoRow(retirada({ metadata: { wish_title: 'X' } }), HOY).href).toBeNull();
        expect(buildAvisoRow(retirada({ wish_id: undefined }), HOY).href).toBeNull();
        expect(
            buildAvisoRow(retirada({ metadata: { wish_title: 'X', owner_id: 'duena-1' } }), HOY).href,
        ).toEqual<AvisoHref>({
            pathname: '/wishlist/[id]',
            params: { id: 'duena-1', name: 'Usuario', wish: 'wish-9' },
        });
    });

    it('aunque llegue un actor, el aviso sigue siendo anónimo y no usa su id como destino', () => {
        const fila = buildAvisoRow(
            retirada({ actor_id: 'quien-retira', actor: { display_name: 'Javier', avatar_url: '🎸' } }),
            HOY,
        );

        expect(fila.actorName).toBe('Alguien');
        expect(fila.avatar).toBeNull();
        expect(fila.href?.params.id).toBe('duena-1');
    });
});

/**
 * «Ya tiene «…», que tenías reservado» (T9a2 · S24).
 *
 * El dueño marca recibido un deseo que alguien tenía reservado: quien lo reservó deja de poder
 * comprarlo y se entera. La fila se pinta con la misma frase tranquilizadora y el mismo estilo que
 * el deseo eliminado —no navega, porque el deseo ya no se ve— y **no** es `wish_deleted_by_owner`
 * ni `wish_unreserved` (S24).
 */
describe('el deseo que ya tiene su dueño (T9a2 · S24)', () => {
    it('«<Dueño> ya tiene «<título>», que tenías reservado.»', () => {
        const fila = buildAvisoRow(
            aviso({
                type: 'wish_received',
                actor: { display_name: 'Marta', avatar_url: '🌻' },
                wish_id: 'wish-1',
                metadata: { wish_title: 'Cafetera italiana de 6 tazas' },
            }),
            HOY,
        );

        expect(fila.kind).toBe('received');
        expect(fila.actorName).toBe('Marta');
        expect(fila.rest).toBe('ya tiene «Cafetera italiana de 6 tazas», que tenías reservado.');
        expect(fila.sentence).toBe(
            'Marta ya tiene «Cafetera italiana de 6 tazas», que tenías reservado.',
        );
    });

    it('con su propia frase tranquilizadora —no la del deseo eliminado— y sin navegar (R2-002)', () => {
        const fila = buildAvisoRow(
            aviso({ type: 'wish_received', wish_id: 'wish-1', metadata: { wish_title: 'X' } }),
            HOY,
        );

        // La frase es la de **esta** fila: la elige el predicado de `received`, no el de `deleted`.
        expect(fila.emphasis).toBe(AVISOS_COPY.receivedReassurance);
        expect(fila.groupName).toBeNull();
        expect(fila.href).toBeNull();
    });

    it('no se confunde con los otros dos avisos de deseo', () => {
        expect(buildAvisoRow(aviso({ type: 'wish_received' }), HOY).kind).not.toBe('deleted');
        expect(buildAvisoRow(aviso({ type: 'wish_received' }), HOY).kind).not.toBe('unreserved');
    });
});

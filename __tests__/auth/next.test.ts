import { describe, expect, it } from 'vitest';
import { joinNextPath, joinTargetFromNext, sanitizeNext } from '@/lib/auth/next';

/**
 * El destino interno tras el acceso (S26: «el destino tras el acceso (`next`) sólo admite rutas
 * internas»). Se acepta únicamente `/groups/join` (con sus parámetros) y `/`; todo lo que pueda
 * sacar de la app o salirse de la lista blanca se rechaza sin lanzar.
 */
describe('sanitizeNext', () => {
    it('acepta la invitación interna con sus parámetros y la portada', () => {
        expect(sanitizeNext('/groups/join?code=K7P2QX&de=abc123')).toBe(
            '/groups/join?code=K7P2QX&de=abc123',
        );
        expect(sanitizeNext('/')).toBe('/');
    });

    it.each([
        ['//evil.com', 'protocolo relativo'],
        ['https://evil.com', 'URL absoluta'],
        ['/\\evil.com', 'barra invertida'],
        ['javascript:alert(1)', 'esquema javascript'],
        ['/profile/setup', 'ruta fuera de la lista'],
        ['/groups/joinx', 'prefijo que no es la ruta'],
        ['/groups/join/../evil', 'travesía'],
        ['/groups/join?code=K7P2QX&url=https://evil.com', 'esquema escondido en la consulta'],
        ['groups/join', 'sin barra inicial'],
        ['', 'vacío'],
    ])('rechaza %s (%s)', (raw) => {
        expect(sanitizeNext(raw)).toBeNull();
    });

    it('rechaza lo que no es una cadena', () => {
        expect(sanitizeNext(undefined)).toBeNull();
        expect(sanitizeNext(null)).toBeNull();
        expect(sanitizeNext(42)).toBeNull();
    });
});

describe('joinNextPath y joinTargetFromNext', () => {
    it('construye el next de la invitación y lo vuelve a leer', () => {
        const conEtiqueta = joinNextPath('K7P2QX', 'etiqueta123');

        expect(conEtiqueta).toBe('/groups/join?code=K7P2QX&de=etiqueta123');
        expect(joinTargetFromNext(conEtiqueta)).toEqual({ code: 'K7P2QX', tag: 'etiqueta123' });
        expect(joinNextPath('K7P2QX')).toBe('/groups/join?code=K7P2QX');
        expect(joinTargetFromNext('/groups/join?code=K7P2QX')).toEqual({
            code: 'K7P2QX',
            tag: null,
        });
    });

    it('no lee una invitación de un next rechazado ni de una ruta sin código', () => {
        expect(joinTargetFromNext('/')).toBeNull();
        expect(joinTargetFromNext('/groups/join')).toBeNull();
        expect(joinTargetFromNext('//evil.com/groups/join?code=K7P2QX')).toBeNull();
    });
});

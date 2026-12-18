import { afterEach, describe, expect, it } from 'vitest';
import {
    PENDING_INVITE_JOIN_KEY,
    consumePendingInviteJoin,
    markPendingInviteJoin,
    readPendingInviteJoin,
} from '@/lib/auth/pending-invite';

/**
 * La marca de «vengo del acceso o del alta de esta invitación» (T10b3 · S26).
 *
 * Vive en `sessionStorage`, nunca en la URL, y es de un solo uso: la consume la ruta de
 * invitación al montar con sesión. Si el almacenamiento no se puede leer, se comporta como si no
 * hubiera marca para que la ruta pregunte (fail closed).
 */

const original = (globalThis as any).sessionStorage;

afterEach(() => {
    (globalThis as any).sessionStorage = original;
    original?.clear();
});

describe('marca de invitación pendiente', () => {
    it('se escribe normalizada y se consume una sola vez para el mismo código', () => {
        markPendingInviteJoin(' k7p2 qx ');

        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBe('K7P2QX');
        expect(readPendingInviteJoin()).toBe('K7P2QX');
        expect(consumePendingInviteJoin('K7P2QX')).toBe(true);
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
    });

    it('no consume la marca de otro código', () => {
        markPendingInviteJoin('OTRO12');

        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBe('OTRO12');
        expect(consumePendingInviteJoin('OTRO12')).toBe(true);
    });

    it('sin sessionStorage no lanza y no hay marca que consumir', () => {
        (globalThis as any).sessionStorage = undefined;

        expect(() => markPendingInviteJoin('K7P2QX')).not.toThrow();
        expect(readPendingInviteJoin()).toBeNull();
        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
    });

    it('si sessionStorage lanza al leer, no hay marca (se preguntará)', () => {
        (globalThis as any).sessionStorage = {
            getItem: () => {
                throw new Error('SecurityError');
            },
            setItem: () => {
                throw new Error('SecurityError');
            },
            removeItem: () => {
                throw new Error('SecurityError');
            },
        };

        expect(() => markPendingInviteJoin('K7P2QX')).not.toThrow();
        expect(readPendingInviteJoin()).toBeNull();
        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
    });
});

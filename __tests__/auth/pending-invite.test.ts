import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    PENDING_INVITE_JOIN_KEY,
    clearPendingInviteJoin,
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
    vi.useRealTimers();
    (globalThis as any).sessionStorage = original;
    original?.clear();
});

describe('marca de invitación pendiente', () => {
    it('se escribe normalizada y con su hora, y se consume una sola vez para el mismo código', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
        markPendingInviteJoin(' k7p2 qx ');
        expect(JSON.parse(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY) as string)).toEqual({ code: 'K7P2QX', at: Date.now() });
        vi.advanceTimersByTime(9 * 60 * 1000);
        expect(readPendingInviteJoin()).toBe('K7P2QX');
        expect(consumePendingInviteJoin('K7P2QX')).toBe(true);
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
    });

    it('no consume la marca de otro código', () => {
        markPendingInviteJoin('OTRO12');
        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
        expect(JSON.parse(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY) as string)).toEqual({ code: 'OTRO12', at: expect.any(Number) });
        expect(consumePendingInviteJoin('OTRO12')).toBe(true);
    });

    it('pasados diez minutos la marca caducada se borra y no se consume (R1)', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
        markPendingInviteJoin('K7P2QX');
        vi.advanceTimersByTime(10 * 60 * 1000 + 1);
        expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        markPendingInviteJoin('K7P2QX');
        vi.advanceTimersByTime(10 * 60 * 1000 + 1);
        expect(readPendingInviteJoin()).toBeNull();
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
    });

    it('un valor roto o del formato viejo (texto plano) cuenta como ausente y se borra (R1)', () => {
        const rotos = ['K7P2QX', '{', '{"code":"K7P2QX"}', '{"code":"K7P2QX","at":"ayer"}', '{"code":42,"at":0}', 'null', '[]', ''];
        for (const roto of rotos) {
            sessionStorage.setItem(PENDING_INVITE_JOIN_KEY, roto);
            expect(readPendingInviteJoin()).toBeNull();
            expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
            sessionStorage.setItem(PENDING_INVITE_JOIN_KEY, roto);
            expect(consumePendingInviteJoin('K7P2QX')).toBe(false);
            expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        }
    });

    it('clearPendingInviteJoin borra la marca y sin sessionStorage no lanza (R1)', () => {
        markPendingInviteJoin('K7P2QX');
        clearPendingInviteJoin();
        expect(sessionStorage.getItem(PENDING_INVITE_JOIN_KEY)).toBeNull();
        expect(readPendingInviteJoin()).toBeNull();
        (globalThis as any).sessionStorage = undefined;
        expect(() => clearPendingInviteJoin()).not.toThrow();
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

import {
    notifyWishAdded,
} from '@/lib/notification-utils';
import { supabase } from '@/lib/supabase';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Mock Supabase directamente en la factory para evitar problemas de inicialización
vi.mock('@/lib/supabase', () => {
    const mockMethods = {
        from: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        insert: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        neq: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        single: vi.fn(),
        then: vi.fn(),
        auth: {
            getUser: vi.fn(),
        },
    };
    return {
        supabase: mockMethods
    };
});

describe('Notification Utils', () => {
    const mockSupabase = supabase as any;

    beforeEach(() => {
        vi.clearAllMocks();
        // Reset chainable mock por defecto
        mockSupabase.from.mockReturnThis();
        mockSupabase.select.mockReturnThis();
        mockSupabase.eq.mockReturnThis();
        mockSupabase.in.mockReturnThis();
        mockSupabase.neq.mockReturnThis();
        mockSupabase.then.mockImplementation((callback: any) => Promise.resolve({ data: [], error: null }).then(callback));
        mockSupabase.insert.mockImplementation(() => Promise.resolve({ error: null }));
    });

    describe('notifyWishAdded', () => {
        it('should create notifications for all group members except the actor', async () => {
            const actorId = 'actor-1';
            const wishId = 'wish-1';

            // 1. Llamada a obtener grupos del autor
            mockSupabase.then
                .mockImplementationOnce((callback: any) => Promise.resolve({ data: [{ group_id: 'group-1' }], error: null }).then(callback))
                // 2. Llamada a obtener miembros
                .mockImplementationOnce((callback: any) => Promise.resolve({
                    data: [
                        { user_id: 'user-2', group_id: 'group-1' },
                        { user_id: 'user-3', group_id: 'group-1' }
                    ],
                    error: null
                }).then(callback));

            await notifyWishAdded(actorId, wishId);

            expect(mockSupabase.insert).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({ user_id: 'user-2', actor_id: actorId, wish_id: wishId }),
                expect.objectContaining({ user_id: 'user-3', actor_id: actorId, wish_id: wishId })
            ]));
        });
    });

    describe('getNotifications', () => {
        it('should fetch notifications for a user', async () => {
            const userId = 'user-1';
            const mockData = [{ id: 'notif-1', user_id: userId }];

            mockSupabase.then.mockImplementationOnce((callback: any) =>
                Promise.resolve({ data: mockData, error: null }).then(callback)
            );

            const { getNotifications } = await import('@/lib/notification-utils');
            const result = await getNotifications(userId);

            expect(mockSupabase.from).toHaveBeenCalledWith('notifications');
            expect(mockSupabase.eq).toHaveBeenCalledWith('user_id', userId);
            expect(result).toEqual(mockData);
        });
    });

    describe('markAsRead', () => {
        it('should update is_read to true for a specific notification', async () => {
            const notifId = 'notif-1';

            mockSupabase.then.mockImplementationOnce((callback: any) =>
                Promise.resolve({ error: null }).then(callback)
            );

            const { markAsRead } = await import('@/lib/notification-utils');
            await markAsRead(notifId);

            expect(mockSupabase.update).toHaveBeenCalledWith({ is_read: true });
            expect(mockSupabase.eq).toHaveBeenCalledWith('id', notifId);
        });
    });

    describe('markAllAsRead', () => {
        it('should update all unread notifications for a user', async () => {
            const userId = 'user-1';

            mockSupabase.then.mockImplementationOnce((callback: any) =>
                Promise.resolve({ error: null }).then(callback)
            );

            const { markAllAsRead } = await import('@/lib/notification-utils');
            await markAllAsRead(userId);

            expect(mockSupabase.update).toHaveBeenCalledWith({ is_read: true });
            expect(mockSupabase.eq).toHaveBeenCalledWith('user_id', userId);
            expect(mockSupabase.eq).toHaveBeenCalledWith('is_read', false);
        });
    });

    describe('getNotificationCounts', () => {
        it('cuenta el total y los sin leer con dos consultas exactas, no sobre las 20 cargadas (S21)', async () => {
            mockSupabase.then
                .mockImplementationOnce((callback: any) =>
                    Promise.resolve({ count: 7, error: null }).then(callback)
                )
                .mockImplementationOnce((callback: any) =>
                    Promise.resolve({ count: 2, error: null }).then(callback)
                );

            const { getNotificationCounts } = await import('@/lib/notification-utils');
            const counts = await getNotificationCounts('user-1');

            expect(counts).toEqual({ total: 7, unread: 2 });
            // `head: true` no trae filas: sólo la cuenta.
            expect(mockSupabase.select).toHaveBeenCalledTimes(2);
            expect(mockSupabase.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
            expect(mockSupabase.eq).toHaveBeenCalledWith('user_id', 'user-1');
            expect(mockSupabase.eq).toHaveBeenCalledWith('is_read', false);
            expect(mockSupabase.limit).not.toHaveBeenCalled();
        });

        it('sin cuenta devuelta cuenta cero, en vez de NaN', async () => {
            mockSupabase.then
                .mockImplementationOnce((callback: any) => Promise.resolve({ count: null, error: null }).then(callback))
                .mockImplementationOnce((callback: any) => Promise.resolve({ error: null }).then(callback));

            const { getNotificationCounts } = await import('@/lib/notification-utils');

            await expect(getNotificationCounts('user-1')).resolves.toEqual({ total: 0, unread: 0 });
        });

        it('un error de la consulta no se convierte en «0 sin leer»', async () => {
            mockSupabase.then.mockImplementation((callback: any) =>
                Promise.resolve({ count: null, error: new Error('sin permiso') }).then(callback)
            );

            const { getNotificationCounts } = await import('@/lib/notification-utils');

            await expect(getNotificationCounts('user-1')).rejects.toThrow('sin permiso');
        });
    });

    describe('notifySecretSantaDraw', () => {
        it('should create notifications for all members when a draw is performed', async () => {
            const groupId = 'group-1';
            const memberIds = ['user-1', 'user-2'];
            const adminId = 'admin-1';

            // Mock auth.getUser
            mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: adminId } }, error: null });

            mockSupabase.then.mockImplementationOnce((callback: any) =>
                Promise.resolve({ error: null }).then(callback)
            );

            const { notifySecretSantaDraw } = await import('@/lib/notification-utils');
            await notifySecretSantaDraw(groupId, memberIds);

            expect(mockSupabase.insert).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({ user_id: 'user-1', actor_id: adminId, group_id: groupId, type: 'draw_performed' }),
                expect.objectContaining({ user_id: 'user-2', actor_id: adminId, group_id: groupId, type: 'draw_performed' })
            ]));
        });
    });
});

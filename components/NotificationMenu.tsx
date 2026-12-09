'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useClientMounted } from '@/lib/use-client-mounted';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { supabase } from '@/lib/supabase';
import { getNotifications, markAsRead, markAllAsRead, Notification } from '@/lib/notification-utils';
import { ensureBirthdayReminders } from '@/lib/reminder-utils';
import { NotificationItem } from './NotificationItem';
import { createPortal } from 'react-dom';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTourTarget } from '@/components/tour/TourTargetProvider';

// Sufijo único por suscripción. Tiene que ser único entre instancias y montajes,
// no solo dentro de una instancia: `supabase.channel()` devuelve el canal ya
// existente cuando el tema coincide, y un canal suscrito rechaza callbacks
// nuevos. Con un contador por instancia, navegar entre dos páginas que montan
// este menú volvía a producir el mismo tema —`removeChannel` es asíncrono— y
// lanzaba "cannot add postgres_changes callbacks ... after subscribe()", con el
// overlay de errores tapando la pantalla y ningún clic llegando a la interfaz.
let notificationChannelSequence = 0;

interface NotificationMenuProps {
    userId: string;
}

export function NotificationMenu({ userId }: NotificationMenuProps) {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    // El ancho es un estado externo (falso en el servidor) vía `useIsDesktop`;
    // no algo que se fije con un efecto.
    const isDesktop = useIsDesktop();
    const isMounted = useClientMounted();
    const menuRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const dialogTitleId = 'notifications-dialog-title';
    const previouslyFocused = useRef<HTMLElement | null>(null);
    // Objetivo del tour (S3, S7): la campana. Va en un `View` envolvente y no en el `<button>`
    // porque es un nodo DOM crudo: no tiene `measureInWindow`, y esparcir `onLayout` en un `<button>`
    // deja un atributo que no existe. El `View` de react-native-web sí mide y sí tiene `onLayout`.
    const objetivoNotificaciones = useTourTarget('notificaciones');

    // Cargar notificaciones iniciales y configurar suscripción
    const loadNotifications = async () => {
        if (!userId) return;
        try {
            const data = await getNotifications(userId);
            setNotifications(data);
            setUnreadCount(data.filter(n => !n.is_read).length);
        } catch (error) {
            console.error('Error loading notifications:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // Reminder generation for birthdays/name days: once per mount, not inside
        // `loadNotifications`, which also runs on every realtime INSERT (one RPC
        // per row would be wasteful). Fire-and-forget so the first paint of the
        // list is not delayed: the subscription on `user_id` picks up the rows the
        // RPC inserts on its next reload.
        void ensureBirthdayReminders();

        // La carga arranca en un límite asíncrono explícito: no fija estado de forma
        // síncrona, y así el análisis estático puede comprobarlo.
        void (async () => {
            await loadNotifications();
        })();

        // Tema único por suscripción, por lo explicado junto al contador.
        notificationChannelSequence += 1;

        const channel = supabase
            .channel(`notifications_${userId}_${notificationChannelSequence}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${userId}`
                },
                () => {
                    loadNotifications();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
        // `loadNotifications` sólo depende de `userId`, que ya está en la lista; se omite
        // para no reabrir la suscripción en cada render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]);

    // Cerrar al hacer click fuera (solo modo escritorio)
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (isDesktop && menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isDesktop]);

    // Focus management + Escape close (web)
    useEffect(() => {
        if (!isOpen) return;

        previouslyFocused.current = document.activeElement as HTMLElement | null;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                setIsOpen(false);
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        // Defer focus until DOM is painted.
        const t = window.setTimeout(() => {
            const el = document.getElementById(dialogTitleId);
            el?.focus?.();
        }, 0);

        return () => {
            window.clearTimeout(t);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    useEffect(() => {
        if (isOpen) return;
        // Restore focus after closing.
        (previouslyFocused.current || buttonRef.current)?.focus?.();
    }, [isOpen]);

    const handleNotificationClick = async (notif: Notification) => {
        if (!notif.is_read) {
            await markAsRead(notif.id);
            setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        }

        // Un aviso de deseo añadido lleva directo a la lista de quien lo publicó; el
        // parámetro `wish` abre además el detalle de ese deseo al llegar.
        if (notif.type === 'wish_added' && notif.actor_id) {
            setIsOpen(false);
            router.push({
                pathname: '/wishlist/[id]',
                params: {
                    id: notif.actor_id,
                    name: notif.actor?.display_name || 'Usuario',
                    ...(notif.wish_id ? { wish: notif.wish_id } : {}),
                },
            } as any);
        }
    };

    const handleMarkAllRead = async () => {
        await markAllAsRead(userId);
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        setUnreadCount(0);
    };

    const NotificationList = (
        <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col">
            {loading ? (
                <div className="flex-1 flex items-center justify-center p-12 text-on-surface/70 italic text-sm font-sans">
                    <div className="flex flex-col items-center gap-3">
                        <div className="w-8 h-8 border-2 border-primary/25 border-t-primary rounded-full animate-spin"></div>
                        <span>Cargando notificaciones...</span>
                    </div>
                </div>
            ) : notifications.length > 0 ? (
                <div className="flex flex-col gap-1 py-2">
                    {notifications.map(n => (
                        <NotificationItem
                            key={n.id}
                            notification={n}
                            onClick={handleNotificationClick}
                        />
                    ))}
                </div>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center h-full">
                    <div className="text-6xl mb-6 opacity-20">🔔</div>
                    <h4 className="text-on-background font-display text-xl mb-2">Sin notificaciones</h4>
                    <p className="text-on-surface/70 text-sm max-w-[240px] leading-relaxed font-sans">
                        Te avisaremos cuando pase algo importante en tus grupos o listas de deseos.
                    </p>
                </div>
            )}
        </div>
    );

    if (!isMounted) return null;

    return (
        <div className="relative" ref={menuRef}>
            {/* Botón de Campana */}
            <View {...objetivoNotificaciones}>
                <button
                    ref={buttonRef}
                    onClick={() => setIsOpen(!isOpen)}
                    className="relative p-2 min-w-[44px] min-h-[44px] items-center justify-center rounded-xl text-on-surface/70 hover:bg-surface-container-low transition-all active:scale-90"
                    aria-label="Ver notificaciones"
                >
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 bg-primary text-on-primary text-xs font-bold rounded-full flex items-center justify-center ring-2 ring-surface-container-lowest animate-in zoom-in-50 duration-300">
                            {unreadCount > 9 ? '+9' : unreadCount}
                        </span>
                    )}
                </button>
            </View>

            {/* VISTA ESCRITORIO (Bocadillo Flotante) */}
            {isOpen && isDesktop && (
                <div
                    className="absolute right-0 mt-3 w-96 bg-surface/90 backdrop-blur-xl rounded-3xl shadow-ambient-lg overflow-hidden z-50 animate-in fade-in slide-in-from-top-4 duration-300 flex flex-col ring-1 ring-outline-variant/10"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={dialogTitleId}
                >
                    <div className="p-5 bg-surface-container-low flex justify-between items-center shrink-0">
                        <h3 id={dialogTitleId} tabIndex={-1} className="font-display text-lg text-on-background">
                            Notificaciones
                        </h3>
                        {unreadCount > 0 && (
                            <button
                                onClick={handleMarkAllRead}
                                className="text-xs font-sans-bold text-primary hover:opacity-80 transition-colors"
                            >
                                Leer todas
                            </button>
                        )}
                    </div>

                    <div className="max-h-[500px] flex flex-col overflow-hidden">
                        {NotificationList}
                    </div>

                    {notifications.length > 0 && (
                        <div className="p-3 bg-surface-container-low text-center shrink-0">
                            <span className="text-xs uppercase tracking-widest font-sans-bold text-on-surface/70">Sólo las últimas 20</span>
                        </div>
                    )}
                </div>
            )}

            {/* VISTA MÓVIL (Pantalla Completa Real) */}
            {isOpen && !isDesktop && createPortal(
                <div
                    className="fixed inset-0 z-[200] bg-surface flex flex-col animate-in slide-in-from-bottom duration-300"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={dialogTitleId}
                >
                    <div className="flex items-center justify-between p-4 h-20 shrink-0 bg-surface-container-low">
                        <div className="flex flex-col">
                            <h2 id={dialogTitleId} tabIndex={-1} className="text-2xl font-display text-on-background">
                                Notificaciones
                            </h2>
                            {unreadCount > 0 && <span className="text-xs font-sans-medium text-primary">Tienes {unreadCount} por leer</span>}
                        </div>
                        <button
                            onClick={() => setIsOpen(false)}
                            className="w-12 h-12 flex items-center justify-center rounded-2xl bg-surface-container-lowest text-on-background active:scale-90 transition-transform shadow-ambient"
                            aria-label="Cerrar notificaciones"
                        >
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>

                    <div className="flex-1 overflow-hidden flex flex-col">
                        {unreadCount > 0 && (
                            <div className="p-4 bg-surface-container-low shrink-0">
                                <button
                                    onClick={handleMarkAllRead}
                                    className="w-full py-3 bg-surface-container-lowest rounded-xl text-center text-sm font-sans-bold text-primary shadow-ambient ring-1 ring-outline-variant/10"
                                >
                                    Marcar todas como leídas
                                </button>
                            </div>
                        )}
                        <div className="flex-1 overflow-y-auto overflow-x-hidden">
                            {NotificationList}
                        </div>
                    </div>

                    <div
                        className="p-6 bg-surface-container-low shrink-0"
                        style={{
                            // `pb-safe` no existe en este proyecto (no emite nada): el patrón
                            // real es este calc, como en la antigua hoja de avisos del grupo. En
                            // escritorio `env()` = 0px → el calc reduce a 1.5rem, el valor
                            // actual de p-6.
                            paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
                        }}
                    >
                        <button
                            onClick={() => setIsOpen(false)}
                            className="w-full py-4 bg-on-background text-surface-container-lowest rounded-2xl font-sans-bold text-lg shadow-ambient-lg active:scale-95 transition-all"
                        >
                            Cerrar
                        </button>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}

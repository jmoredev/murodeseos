'use client';

import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { useToast } from '@/components/Toast';
import {
    getNotificationCounts,
    getNotifications,
    markAllAsRead,
    markAsRead,
    type Notification,
    type NotificationCounts,
} from '@/lib/notification-utils';
import { supabase } from '@/lib/supabase';
import { useAvisosUnreadRefresh } from '@/components/ResponsiveLayout';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { AVISOS_COPY, summaryLine } from '@/lib/avisos/copy';
import {
    DAY_SECTION_LABELS,
    DAY_SECTION_ORDER,
    daySectionFor,
    groupAvisosByDay,
    type AvisoDaySection,
    type DaySectionKey,
} from '@/lib/avisos/grouping';
import { AVISOS_LIST_LIMIT, buildAvisoRows, type AvisoRow } from '@/lib/avisos/rows';
import { buildCelebrationRows, splitCelebrationNotifications } from '@/lib/avisos/celebrations';
import { AvisoRowView } from './AvisoRowView';
import { AvisosSkeleton } from './AvisosSkeleton';
import { AvisosEmptyState, AvisosLoadError } from './AvisosStates';
import { AvisosSettingsCard, AvisosSettingsEntry } from './AvisosSettings';

/**
 * La pantalla «Avisos» (09 · T8a · S4, S7, S20, S21).
 *
 * Es una pieza **suelta**: la monta la cuarta pestaña del armazón (`?tab=avisos`, T8c), que es quien
 * pinta el número de sin leer en la pestaña con `useUnreadAvisos`. Desde T8c la campana de la cabecera
 * ya no existe: esta pantalla es la única forma de leer los avisos.
 *
 * Y por eso pide el refresco del número al armazón (`useAvisosUnreadRefresh`): marcar leído aquí
 * cambia la cuenta que se pinta arriba, y esperar el eco de la suscripción de tiempo real sería
 * dejar el número mintiendo un instante sin necesidad. La generación de avisos de cumpleaños —que
 * era de la campana— no está aquí: vive en el armazón, que es lo que monta toda pantalla con sesión
 * (una llamada por montaje, la misma de antes).
 *
 * Lo que la pantalla decide y por qué:
 *
 * - **Dos cuentas exactas** (`getNotificationCounts`, S21): el hilo carga las últimas 20 filas, pero
 *   la cabecera dice cuántas hay en total. Contar las 20 sería mentir en cuanto hubiera más.
 * - **Las palabras salen del modelo** (`lib/avisos/`), no de aquí: las frases por tipo, los días,
 *   la hora relativa y el destino de cada fila se prueban sin render.
 * - **Marcar al abrir**: una fila con destino se marca leída **antes** de navegar, como la campana
 *   de hoy; si la escritura falla se navega igual y el error sólo se registra, porque el toque del
 *   usuario no puede quedarse sin respuesta. Las filas sin destino no se marcan al tocarlas (no son
 *   un control): para eso está «Marcar todo como leído».
 * - **«Marcar todo como leído» desaparece cuando no hay nada sin leer** (09 · P3, nota 1): no se
 *   enseña un botón que no hace nada. Si la escritura falla, se dice con el brindis de error y no
 *   se anuncia un guardado que no ocurrió.
 * - **Los estados son los de T6a**: el esqueleto de T2a con la forma de la pantalla, el fallo con
 *   `AuthAlert` + «Reintentar», y el vacío de P3 con sus dos salidas.
 * - **Escritorio como D1**: el hilo en la tarjeta ancha y, a la derecha, las celebraciones y los
 *   ajustes por grupo. El interruptor del dispositivo **no entra** (S20: no hay push).
 *
 * Huecos de los tramos siguientes, para que no haya que reescribir esta pantalla:
 *
 * - `celebrations` — «Próximas celebraciones» (T8d). En el móvil va entre la entrada a los ajustes y
 *   el hilo; en escritorio, arriba de la columna derecha. La pieza trae su propio dibujo, su título
 *   y su tarjeta: aquí no se le pone marco.
 * - `updatesRow` — la fila sintética de Novedades (T8e), **con su fecha**: se coloca dentro del
 *   tramo del día que le toca (al final de ese tramo, después de los avisos reales) y no hace falta
 *   tocar el agrupado. La fila **viaja con el hilo**: sin avisos reales manda el vacío de P3 (S20,
 *   «… y el vacío»), que es la pantalla que explica qué llegará y ofrece sus dos salidas, y P3 no
 *   dibuja ninguna fila de Novedades —enseñar un tramo del día con una sola fila sintética no es ni
 *   el hilo ni el vacío—.
 */

/**
 * Tema único por suscripción y por montaje, con la misma lección que `NotificationMenu`: un canal
 * suscrito rechaza callbacks nuevos y el tema repetido hacía que volver a la pestaña no escuchara.
 */
let avisosScreenChannelSequence = 0;

/** Un tramo del hilo ya resuelto para pintar, con el hueco de T8e si cae aquí. */
interface SeccionDelHilo {
    key: DaySectionKey;
    label: string;
    countLabel: string;
    rows: AvisoRow[];
}

export interface AvisosUpdatesRow {
    /** La fecha de la novedad: decide en qué tramo del hilo se pinta. */
    createdAt: string;
    /** La fila completa, ya construida por T8e (incluida su ventana de T2a). */
    node: React.ReactNode;
}

export interface AvisosScreenProps {
    userId: string;
    /**
     * Hueco de T8d: «Próximas celebraciones». Recibe los avisos que ya cargó la pantalla y su único
     * «ahora», para no hacer otra consulta ni contradecir las fechas del hilo.
     */
    celebrations?: (context: { notifications: Notification[]; now: Date }) => React.ReactNode;
    /** Hueco de T8e: la fila de Novedades y la fecha que la coloca. */
    updatesRow?: AvisosUpdatesRow;
}

function MarkAllButton({ onPress }: { onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={AVISOS_COPY.markAll}
            testID="avisos-mark-all"
            className="min-h-[48px] flex-row items-center justify-center gap-[7px] rounded-full border-2 border-border-strong bg-surface-container-lowest px-3.5 py-2 active:bg-primary-soft"
        >
            <AppIcon
                name="check"
                size={19}
                className="text-primary-dark"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="text-[17px] font-display-extrabold text-primary-dark">
                {AVISOS_COPY.markAll}
            </Text>
        </Pressable>
    );
}

function DayHeading({ label, countLabel }: { label: string; countLabel: string }) {
    return (
        <View className="mt-4 flex-row items-center gap-2.5">
            <Text
                accessibilityRole="header"
                className="text-[19px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink"
            >
                {label}
            </Text>
            {countLabel ? (
                <Text className="text-[16px] font-sans-bold leading-[1.2] text-ink-2">
                    {countLabel}
                </Text>
            ) : null}
            <View
                className="h-0.5 flex-1 rounded-full bg-border"
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            />
        </View>
    );
}

export function AvisosScreen({ userId, celebrations, updatesRow }: AvisosScreenProps) {
    const router = useRouter();
    const isDesktop = useIsDesktop();
    const { showToast, ToastComponent } = useToast();
    // El número de la pestaña lo pinta el armazón; aquí sólo se le pide que se vuelva a contar.
    const refrescarNumeroDeLaPestana = useAvisosUnreadRefresh();

    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [counts, setCounts] = useState<NotificationCounts>({ unread: 0, total: 0 });
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    // Cambiar la clave reejecuta la carga: lo usa «Reintentar».
    const [retryNonce, setRetryNonce] = useState(0);

    useEffect(() => {
        let cancelled = false;

        const load = async (silent: boolean) => {
            if (!silent) setStatus('loading');

            try {
                // Las dos lecturas van juntas: sin filas no hay hilo y sin cuentas la cabecera
                // mentiría. Sólo una de las dos puede fallar sin que la pantalla lo note.
                const [list, nextCounts] = await Promise.all([
                    getNotifications(userId, AVISOS_LIST_LIMIT),
                    getNotificationCounts(userId),
                ]);
                if (cancelled) return;

                setNotifications(list);
                setCounts(nextCounts);
                setStatus('ready');
            } catch (error) {
                if (cancelled) return;
                console.error('Error cargando los avisos:', error);
                // Una recarga por tiempo real que falla no borra lo que ya se está leyendo.
                if (!silent) setStatus('error');
            }
        };

        // Los avisos de cumpleaños y onomástica los genera un RPC **una vez por montaje del armazón**
        // (`ResponsiveLayout`, donde vivía la campana), no en cada recarga: sería una llamada por
        // fila. La suscripción recoge lo que inserte.
        void load(false);

        avisosScreenChannelSequence += 1;

        const channel = supabase
            .channel(`avisos_${userId}_${avisosScreenChannelSequence}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${userId}`,
                },
                () => {
                    void load(true);
                },
            )
            .subscribe();

        return () => {
            cancelled = true;
            supabase.removeChannel(channel);
        };
    }, [userId, retryNonce]);

    const abrirAviso = async (row: AvisoRow) => {
        if (row.unread) {
            try {
                await markAsRead(row.id);
                setNotifications((prev) =>
                    prev.map((n) => (n.id === row.id ? { ...n, is_read: true } : n)),
                );
                setCounts((prev) => ({ ...prev, unread: Math.max(0, prev.unread - 1) }));
                refrescarNumeroDeLaPestana();
            } catch (error) {
                // El toque no puede quedarse sin respuesta: se navega igual y el aviso sigue sin
                // leer, que es lo que la base tiene.
                console.error('Error marcando el aviso como leído:', error);
            }
        }

        if (row.href) router.push({ ...row.href } as Parameters<typeof router.push>[0]);
    };

    const marcarTodoLeido = async () => {
        try {
            await markAllAsRead(userId);
            setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
            setCounts((prev) => ({ ...prev, unread: 0 }));
            refrescarNumeroDeLaPestana();
        } catch (error) {
            console.error('Error marcando todos los avisos como leídos:', error);
            showToast(AVISOS_COPY.markAllFailed, 'error');
        }
    };

    if (status === 'loading') return <AvisosSkeleton isDesktop={isDesktop} />;
    if (status === 'error') {
        return <AvisosLoadError onRetry={() => setRetryNonce((nonce) => nonce + 1)} />;
    }

    // Un solo «ahora» para todo el pintado: si cada fila mirara el reloj, un aviso podría caer en
    // «Hoy» por su sección y en «ayer» por su hora en la misma pantalla.
    const now = new Date();
    // S21: con el hueco de celebraciones, los cumpleaños y santos van arriba y no se repiten en el
    // hilo. Sin el hueco no se pierden: se quedan en el hilo (revisión R2-001).
    const delHilo = celebrations
        ? splitCelebrationNotifications(notifications).others
        : notifications;
    const rows = buildAvisoRows(delHilo, now);
    const hayCelebraciones = Boolean(celebrations) && buildCelebrationRows(notifications, now).length > 0;
    // El bloque decide solo si pinta algo; `hayCelebraciones` sólo decide si el vacío de P3 sobra.
    const celebraciones = celebrations?.({ notifications, now }) ?? null;
    const sections = groupAvisosByDay(rows, now);
    // El hilo son los avisos reales. Sin ninguno manda el vacío de P3 (S20, «… y el vacío») salvo que
    // haya celebraciones arriba (R4-001), también cuando hay una novedad que pintar: la fila de Novedades es **una fila
    // del hilo** (T8e) y no hay hilo que la sostenga, así que no se pinta (P3 tampoco la dibuja).
    const hayFilasEnElHilo = rows.length > 0;
    const tramoDeNovedades =
        hayFilasEnElHilo && updatesRow ? daySectionFor(updatesRow.createdAt, now) : null;

    // El tramo donde cae la novedad de T8e, cuando el día aún no tiene avisos reales (p. ej. la
    // novedad es de ayer y los avisos son de hoy): el tramo se crea vacío para colgarla.
    const porTramo = new Map<DaySectionKey, AvisoDaySection<AvisoRow>>(
        sections.map((section) => [section.key, section]),
    );
    if (tramoDeNovedades && !porTramo.has(tramoDeNovedades)) {
        porTramo.set(tramoDeNovedades, {
            key: tramoDeNovedades,
            label: DAY_SECTION_LABELS[tramoDeNovedades],
            count: 0,
            countLabel: '',
            items: [],
        });
    }

    const secciones: SeccionDelHilo[] = DAY_SECTION_ORDER.filter((key) => porTramo.has(key)).map(
        (key) => {
            const section = porTramo.get(key) as AvisoDaySection<AvisoRow>;

            return {
                key,
                label: section.label,
                countLabel: section.countLabel,
                rows: section.items,
            };
        },
    );

    // La frase se compone una sola vez (`summaryLine`) y aquí sólo se parte para poner en negrita
    // su primer trozo, como el artboard: la copia no vive en dos sitios.
    const summary = summaryLine(counts.unread, counts.total);
    const parteSinLeer = `${counts.unread} sin leer`;

    const cabecera = (
        <View className="min-w-0">
            <Text
                accessibilityRole="header"
                className="text-[29px] font-display-extrabold leading-[1.14] tracking-[-0.02em] text-ink"
            >
                {AVISOS_COPY.title}
            </Text>
            <Text testID="avisos-summary" className="mt-1 text-[17px] leading-[1.3] text-ink-2">
                {counts.unread > 0 ? (
                    <>
                        <Text className="font-display-extrabold text-primary-dark">
                            {parteSinLeer}
                        </Text>
                        {summary.slice(parteSinLeer.length)}
                    </>
                ) : (
                    summary
                )}
            </Text>
        </View>
    );

    // Con sólo celebraciones no hay hilo ni vacío: decir «Todavía no hay avisos» debajo de
    // «Próximas celebraciones» se contradiría (revisión R4-001).
    const hilo = hayFilasEnElHilo ? (
        <View>
            {secciones.map((seccion) => (
                <View key={seccion.key} testID={`aviso-dia-${seccion.key}`}>
                    <DayHeading label={seccion.label} countLabel={seccion.countLabel} />
                    <View className="mt-2 gap-1.5">
                        {seccion.rows.map((row) => (
                            <AvisoRowView
                                key={row.id}
                                row={row}
                                onPress={abrirAviso}
                                isDesktop={isDesktop}
                            />
                        ))}
                        {tramoDeNovedades === seccion.key ? updatesRow?.node : null}
                    </View>
                </View>
            ))}

            {hayFilasEnElHilo ? (
                <Text className="mt-3 text-center text-[16px] leading-[1.35] text-ink-2">
                    {AVISOS_COPY.footer}
                </Text>
            ) : null}
        </View>
    ) : hayCelebraciones ? null : (
        <AvisosEmptyState
            onGroups={() =>
                router.push(AVISOS_COPY.groupsTabHref as Parameters<typeof router.push>[0])
            }
            onSettings={() =>
                router.push(AVISOS_COPY.groupSettingsHref as Parameters<typeof router.push>[0])
            }
        />
    );

    const irAAjustes = () =>
        router.push(AVISOS_COPY.groupSettingsHref as Parameters<typeof router.push>[0]);

    if (isDesktop) {
        return (
            <View testID="avisos" className="flex-1 bg-surface">
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 24, paddingBottom: 40 }}
                >
                    <View className="w-full max-w-[1180px] self-center grid grid-cols-[1fr_340px] items-start gap-6">
                        <View className="min-w-0 rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-sh-1">
                            <View className="flex-row items-start justify-between gap-5">
                                {cabecera}
                                {counts.unread > 0 ? (
                                    <View className="shrink-0 pt-0.5">
                                        <MarkAllButton onPress={marcarTodoLeido} />
                                    </View>
                                ) : null}
                            </View>

                            {hilo}
                        </View>

                        <View className="min-w-0 gap-3">
                            {celebraciones}
                            <AvisosSettingsCard onPress={irAAjustes} />
                        </View>
                    </View>
                </ScrollView>

                {ToastComponent}
            </View>
        );
    }

    return (
        <View testID="avisos" className="flex-1 bg-surface">
            <ScrollView
                className="flex-1"
                contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
            >
                {cabecera}

                {counts.unread > 0 ? (
                    <View className="mt-1.5 flex-row">
                        <MarkAllButton onPress={marcarTodoLeido} />
                    </View>
                ) : null}

                <AvisosSettingsEntry onPress={irAAjustes} />

                {celebraciones ? <View className="mt-3.5">{celebraciones}</View> : null}

                {hilo}
            </ScrollView>

            {ToastComponent}
        </View>
    );
}

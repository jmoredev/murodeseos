'use client';

import React, { useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { openWhatsNew } from '@/components/WhatsNewModal';
import type { AvisosUpdatesRow } from '@/components/avisos/AvisosScreen';
import {
    UPDATES_COPY,
    buildNovedadesRow,
    novedadesRowLabel,
    type NovedadesRowModel,
} from '@/lib/avisos/updates';
import { getLatestUpdate, readLastSeenUpdateId, subscribeUpdateSeen, type AppUpdate } from '@/lib/updates';

/**
 * La fila «Novedades de la app» del hilo de Avisos (09 · P2 · T8e · S9, S20, S21).
 *
 * Es una fila **sintética**: no viene de la tabla `notifications`, es la última entrada de
 * `lib/updates.ts` —la misma que anuncia la ventana de T2a— pintada como una fila más. La forma es
 * la del artboard: cara con el distintivo de campana sobre arena, frase con el nombre en negrita y
 * la meta «Nuevo» · «Versión 2026.11.26» · «el lunes», y la flecha de lo que se puede abrir.
 *
 * Tres reglas que no son cosméticas:
 *
 * 1. **Tocarla abre la ventana de T2a** con `openWhatsNew`, el mismo almacén que usa la fila
 *    «Novedades» del perfil (T3a). No se monta un segundo modal ni se duplica su contenido.
 * 2. **Marcar como visto es cosa de la ventana**, no de la fila: al cerrarse guarda el `id` de la
 *    entrada como hacía siempre (`markUpdateSeen`). La fila sólo se suscribe a ese aviso para
 *    dejar de decir «Nuevo» en el acto, sin esperar a cambiar de pestaña.
 * 3. **La fecha la pone el modelo** (`createdAt`, la de la entrada): T8c la pasa a `AvisosScreen`,
 *    que la coloca en su tramo del hilo. Aquí no se agrupa nada.
 *
 * La cara es la marca de Novedades (estrella de la familia única de la app), porque el emoji del
 * artboard es el avatar de la persona de ejemplo y no una marca de la app; el distintivo sí es el
 * del artboard (campana sobre arena, 09:833).
 */

export interface NovedadesRowProps {
    row: NovedadesRowModel;
}

export function NovedadesRow({ row }: NovedadesRowProps) {
    const etiqueta = novedadesRowLabel(row);

    return (
        <Pressable
            testID="novedades-row"
            onPress={openWhatsNew}
            // Abre una ventana, no navega: por eso es un botón y no un enlace, igual que las filas
            // del hilo que no llevan a ningún sitio.
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
            className="min-h-[56px] flex-row items-start gap-2.5 rounded-[16px] border-[1.5px] border-border bg-surface-sunken p-2.5 active:bg-hover-row"
        >
            <View className="relative h-[42px] w-[42px] shrink-0">
                <View
                    className="h-[42px] w-[42px] items-center justify-center rounded-full border-2 border-border-strong bg-primary-soft"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <AppIcon
                        name="star"
                        size={19}
                        className="text-primary-dark"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                </View>

                <View
                    className="absolute -bottom-1.5 -right-1.5 h-[23px] w-[23px] items-center justify-center rounded-[9px] border-2 border-surface-container-lowest bg-sand"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <AppIcon
                        name="bell"
                        size={13}
                        className="text-sand-ink"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                </View>
            </View>

            <View className="min-w-0 flex-1">
                <Text className="text-[18px] leading-[1.3] text-ink">
                    <Text className="font-display-extrabold">{row.title}</Text>
                    {row.rest}
                </Text>

                <View className="mt-1 flex-row flex-wrap items-center gap-x-2 gap-y-1">
                    {row.isNew ? (
                        <Text className="rounded-full bg-accent-soft px-2.5 py-[1px] text-[15px] font-display-extrabold leading-[1.4] text-accent-ink">
                            {UPDATES_COPY.newWord}
                        </Text>
                    ) : null}

                    <Text className="text-[16px] leading-[1.25] text-ink-2">{row.versionLabel}</Text>

                    {row.timeLabel ? (
                        <>
                            <View
                                className="h-1 w-1 rounded-full bg-border-strong"
                                accessibilityElementsHidden
                                importantForAccessibility="no-hide-descendants"
                            />
                            <Text className="text-[16px] leading-[1.25] text-ink-2">
                                {row.timeLabel}
                            </Text>
                        </>
                    ) : null}
                </View>
            </View>

            <View className="mt-2.5 shrink-0" aria-hidden importantForAccessibility="no-hide-descendants">
                <AppIcon
                    name="chevron-right"
                    size={18}
                    className="text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
        </Pressable>
    );
}

/**
 * El cableado que T8c necesita: devuelve **exactamente** lo que `AvisosScreen` espera en
 * `updatesRow` (`{ createdAt, node }`) o `null` cuando `lib/updates.ts` no tiene ninguna entrada.
 *
 * ```
 * const updatesRow = useUpdatesRow();
 * <AvisosScreen userId={userId} updatesRow={updatesRow ?? undefined} celebrations={…} />
 * ```
 *
 * El «visto» se lee de `lib/updates.ts` (no de un estado propio) y se re-lee cuando la ventana
 * guarda una entrada como vista; `now` se puede fijar para probar el reloj, como en el resto del
 * hilo. `update` sólo existe para inyectar una entrada en las pruebas: en la app va la última.
 */
export function useUpdatesRow(now: Date = new Date(), update?: AppUpdate | null): AvisosUpdatesRow | null {
    const lastSeenId = useSyncExternalStore(
        subscribeUpdateSeen,
        readLastSeenUpdateId,
        () => null,
    );

    const row = buildNovedadesRow({
        now,
        lastSeenId,
        update: update === undefined ? getLatestUpdate() : update,
    });

    if (!row) return null;

    return { createdAt: row.createdAt, node: <NovedadesRow key={row.id} row={row} /> };
}

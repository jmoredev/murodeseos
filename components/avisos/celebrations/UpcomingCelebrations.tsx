'use client';

import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { useIsDesktop } from '@/lib/use-is-desktop';
import type { Notification } from '@/lib/notification-utils';
import {
    CELEBRATIONS_COPY,
    buildCelebrationRows,
    type CelebrationRow,
} from '@/lib/avisos/celebrations';
import { CelebrationRowView } from './CelebrationRowView';

/**
 * «Próximas celebraciones»: el bloque que `AvisosScreen` coloca en su hueco `celebrations`
 * (09 · P1 y D1 · T8d · S20, S21).
 *
 * El hueco lo pinta la pantalla **sin marco** (ver su comentario): esta pieza trae su título, su
 * píldora y, en escritorio, su tarjeta. En el móvil queda entre la entrada a «Avisos por grupo» y
 * el hilo del día; en escritorio, arriba de la columna derecha, encima de «Avisos por grupo».
 *
 * **No hay consulta propia.** Recibe los avisos que la pantalla ya cargó y se queda con las filas
 * `birthday` / `name_day` (`buildCelebrationRows`, en `lib/avisos/celebrations.ts`). El mismo
 * contrato sirve para lo otro que pide S21: el host separa esas filas con
 * `splitCelebrationNotifications` antes de agrupar el hilo, así que una celebración no se repite en
 * la lista por días.
 *
 * **Sin celebraciones devuelve `null`**: el hueco desaparece y no queda un título vacío.
 *
 * Lo que se toca lleva a algo (clave 3 del artboard): una celebración abre la lista de esa persona
 * con el contrato de siempre (`/wishlist/[id]` + `id` + `name`, el mismo que `PersonRow` y
 * `ParticipantList`), y en escritorio «Ver todas en Personas» lleva a la vista «Grupos» con el
 * `?tab=` que ya existía (S7).
 */

export interface UpcomingCelebrationsProps {
    /** Los avisos que la pantalla ya tiene cargados: de aquí salen las celebraciones. */
    notifications: readonly Notification[];
    /** El reloj, para poder fijarlo en los tests. Por defecto, ahora. */
    now?: Date;
    /** Ancho de escritorio; por defecto lo mide `useIsDesktop` (umbral `> 768`). */
    isDesktop?: boolean;
}

export function UpcomingCelebrations({ notifications, now, isDesktop }: UpcomingCelebrationsProps) {
    const router = useRouter();
    const medido = useIsDesktop();
    const enEscritorio = isDesktop ?? medido;

    const rows = buildCelebrationRows(notifications, now ?? new Date());
    if (rows.length === 0) return null;

    const abrir = (row: CelebrationRow) => {
        if (!row.href) return;
        router.push({ ...row.href } as Parameters<typeof router.push>[0]);
    };

    const lista = (
        <View className="mt-2 gap-[7px]">
            {rows.map((row) => (
                <CelebrationRowView
                    key={row.id}
                    row={row}
                    onPress={abrir}
                    isDesktop={enEscritorio}
                />
            ))}
        </View>
    );

    if (enEscritorio) {
        return (
            <View
                testID="celebraciones"
                className="rounded-[20px] border border-border bg-surface-container-lowest px-[17px] py-[15px] shadow-sh-1"
            >
                <View className="flex-row flex-wrap items-center gap-2">
                    <Text
                        accessibilityRole="header"
                        className="text-[19px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                    >
                        {CELEBRATIONS_COPY.heading}
                    </Text>
                    <Text className="rounded-full bg-accent-soft px-2.5 py-[2px] text-[16px] font-display-extrabold leading-[1.4] text-accent-ink">
                        {CELEBRATIONS_COPY.newPillDesktop}
                    </Text>
                </View>

                <Text className="mt-[3px] text-[16px] leading-[1.32] text-ink-2">
                    {CELEBRATIONS_COPY.desktopSubtitle}
                </Text>

                {lista}

                <Pressable
                    onPress={() =>
                        router.push(
                            CELEBRATIONS_COPY.seeAllHref as Parameters<typeof router.push>[0],
                        )
                    }
                    accessibilityRole="link"
                    accessibilityLabel={CELEBRATIONS_COPY.seeAll}
                    testID="celebraciones-ver-todas"
                    className="mt-1 min-h-[44px] flex-row items-center gap-1.5 self-start rounded-[12px] px-2 py-1 active:bg-primary-soft"
                >
                    <Text className="text-[16px] font-display-extrabold text-primary-dark underline">
                        {CELEBRATIONS_COPY.seeAll}
                    </Text>
                    <AppIcon
                        name="chevron-right"
                        size={17}
                        className="text-primary-dark"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                </Pressable>
            </View>
        );
    }

    return (
        <View testID="celebraciones">
            <View className="flex-row flex-wrap items-center gap-2">
                <Text
                    accessibilityRole="header"
                    className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    {CELEBRATIONS_COPY.heading}
                </Text>
                <Text className="rounded-full bg-accent-soft px-2.5 py-[2px] text-[16px] font-display-extrabold leading-[1.4] text-accent-ink">
                    {CELEBRATIONS_COPY.newPillMobile}
                </Text>
            </View>

            {lista}
        </View>
    );
}

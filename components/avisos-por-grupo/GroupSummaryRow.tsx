import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { groupSummaryLine } from '@/lib/avisos-por-grupo/summary';
import type { AvisosPorGrupoRow } from '@/lib/avisos-por-grupo/load';
import { AVISOS_POR_GRUPO_COPY } from './copy';

/**
 * Una fila de «Avisos por grupo» (09 · P6 `.av-group` y la misma fila en la tarjeta de D1).
 *
 * Dice dos cosas y nada más: **de qué grupo es** y **qué te llega de él**. El resumen sale del
 * sumador puro (`groupSummaryLine`) con tus preferencias y tu antelación ya cargadas, así que la fila
 * no consulta nada: es la misma frase que se lee sin entrar, como pide el artboard.
 *
 * Diferencias deliberadas con el dibujo, por lo que hay de verdad en la app:
 *
 * - **El icono es el del grupo** (`groups.icon`, en su círculo), no la pila de tres emojis de
 *   miembros del artboard: los avatares de los demás no se cargan en esta pantalla, y el icono del
 *   grupo es el que ya usa la lista de grupos.
 * - **El resumen pierde el «avisa» en escritorio**: es la única diferencia entre P6 («Todo activado ·
 *   avisa 7 días antes») y D1 («Todo activado · 7 días antes»), y la decide `isDesktop`.
 */

export interface GroupSummaryRowProps {
    row: AvisosPorGrupoRow;
    /** El ancho de la ventana decide la forma del resumen (P6 en móvil, D1 en escritorio). */
    isDesktop?: boolean;
    /** Abre los avisos de ese grupo (`/groups/[id]/avisos`, T7f). */
    onPress: () => void;
}

export function GroupSummaryRow({ row, isDesktop = false, onPress }: GroupSummaryRowProps) {
    const summary = groupSummaryLine(row.preferences, row.leadDays, { desktop: isDesktop });

    return (
        <Pressable
            testID={`avisos-grupo-${row.id}`}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={AVISOS_POR_GRUPO_COPY.rowLabel(row.name, summary)}
            className="min-h-[56px] w-full flex-row items-center gap-[11px] rounded-[16px] border-[1.5px] border-border bg-surface px-2.5 py-2 active:bg-hover-control"
        >
            <View
                className="h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <Text className="text-[18px] leading-[22px]" style={emojiInCircle(18)}>
                    {row.icon}
                </Text>
            </View>

            <View className="min-w-0 flex-1">
                <Text
                    testID={`avisos-grupo-nombre-${row.id}`}
                    className="text-[16.5px] font-display-extrabold leading-[1.25] text-ink"
                    numberOfLines={2}
                    ellipsizeMode="tail"
                >
                    {row.name}
                </Text>
                <Text
                    testID={`avisos-grupo-resumen-${row.id}`}
                    className="mt-px text-[15.5px] font-sans leading-[1.28] text-ink-2"
                >
                    {summary}
                </Text>
            </View>

            <AppIcon
                name="chevron-right"
                size={20}
                className="shrink-0 text-primary-dark"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
        </Pressable>
    );
}

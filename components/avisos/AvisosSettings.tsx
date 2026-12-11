import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { AVISOS_COPY } from '@/lib/avisos/copy';

/**
 * La entrada a los ajustes por grupo, en sus dos formas (09 · P1 y D1 · T8a · S21).
 *
 * - **En el móvil** es la fila de `.av-set`: «Avisos por grupo» / «Elige qué te avisamos de cada
 *   grupo», con su icono y su flecha. Lleva a `/avisos/grupos`, la ruta que T8b construye y que
 *   desde allí abre los avisos de cada grupo (T7f).
 * - **En escritorio** el artboard no deja una fila: deja una tarjeta en la columna derecha con los
 *   grupos y, debajo, el interruptor del dispositivo. El interruptor **no entra** (S20: no hay
 *   push), así que la tarjeta se queda con su título y su nota, y es ella la que abre la lista.
 *
 * La nota es literal del artboard: «Lo que cambies aquí solo te afecta a ti.» —la decisión es por
 * persona y por grupo, nunca del grupo entero—.
 */

export function AvisosSettingsEntry({ onPress }: { onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="link"
            accessibilityLabel={AVISOS_COPY.settingsEntryTitle}
            testID="avisos-settings-entry"
            className="mt-2.5 min-h-[56px] w-full flex-row items-center gap-2.5 rounded-[14px] border-[1.5px] border-border-strong bg-sand px-2.5 py-1.5 active:bg-active-soft"
        >
            <View
                className="h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border-[1.5px] border-border-strong bg-surface-container-lowest"
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name="bell" size={19} className="text-sand-ink" />
            </View>

            <View className="min-w-0 flex-1">
                <Text className="text-[17px] font-display-extrabold leading-[1.25] text-ink">
                    {AVISOS_COPY.settingsEntryTitle}
                </Text>
                <Text className="mt-px text-[16px] leading-[1.3] text-ink-2">
                    {AVISOS_COPY.settingsEntrySubtitle}
                </Text>
            </View>

            <AppIcon
                name="chevron-right"
                size={18}
                className="shrink-0 text-primary-dark"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
        </Pressable>
    );
}

export function AvisosSettingsCard({ onPress }: { onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="link"
            accessibilityLabel={AVISOS_COPY.settingsEntryTitle}
            testID="avisos-settings-card"
            className="rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-sh-1 active:bg-hover-row"
        >
            <View className="flex-row items-start justify-between gap-3">
                <Text
                    accessibilityRole="header"
                    className="text-[19px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    {AVISOS_COPY.settingsEntryTitle}
                </Text>
                <AppIcon
                    name="chevron-right"
                    size={18}
                    className="mt-1 shrink-0 text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </View>
            <Text className="mt-1 text-[16px] leading-[1.32] text-ink-2">
                {AVISOS_COPY.desktopSettingsNote}
            </Text>
        </Pressable>
    );
}

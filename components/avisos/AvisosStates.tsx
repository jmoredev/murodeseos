import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { AppIcon } from '@/components/ui/AppIcon';
import { AVISOS_COPY } from '@/lib/avisos/copy';

/**
 * Los dos estados que el artboard sí dibuja y el que no dibuja (09 · P3 · T8a · S4).
 *
 * - **El vacío** es la pantalla 3: no una pantalla muda, sino la explicación de qué llegará aquí y
 *   dos salidas reales. «Ver mis grupos» sigue usando el `?tab=groups` de siempre (S7) y «Ajustes
 *   de avisos» lleva a la ruta nueva de T8b (S21).
 * - **El fallo de carga** no lo dibuja el artboard y no se le inventan palabras: se reusan las de
 *   T6a y la forma de `ProfileLoadError` / `GroupPageLoadError` —el `AuthAlert` de las pantallas de
 *   acceso y la píldora de reintento de la banda «Sin conexión»—, para que un fallo de red no se
 *   pueda leer como una cuenta sin avisos.
 */

/** El botón secundario del artboard (contorno, 48 px): «Ver mis grupos» y «Ajustes de avisos». */
function SecondaryAction({ label, onPress }: { label: string; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            className="min-h-[48px] w-full flex-row items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 py-2.5 active:bg-hover-control"
        >
            <Text className="text-[17px] font-sans-bold text-ink">{label}</Text>
        </Pressable>
    );
}

export interface AvisosEmptyStateProps {
    /** «Ver mis grupos»: la vista «Grupos» de la pestaña de Personas. */
    onGroups: () => void;
    /** «Ajustes de avisos»: los avisos por grupo. */
    onSettings: () => void;
}

export function AvisosEmptyState({ onGroups, onSettings }: AvisosEmptyStateProps) {
    return (
        <View
            testID="avisos-empty"
            className="mt-5 rounded-[20px] border-[1.5px] border-border-strong bg-surface-container-lowest px-4 py-5 shadow-sh-1"
        >
            <View
                className="mx-auto mb-3 h-[62px] w-[62px] items-center justify-center rounded-[20px] bg-primary-soft"
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name="bell" size={36} className="text-primary-dark" />
            </View>

            <Text
                accessibilityRole="header"
                className="text-center text-[21px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
            >
                {AVISOS_COPY.emptyTitle}
            </Text>
            <Text className="mt-2 text-center text-[17px] leading-[1.38] text-ink-2">
                {AVISOS_COPY.emptyBody}
            </Text>

            <View className="mt-4 gap-2">
                <Pressable
                    onPress={onGroups}
                    accessibilityRole="button"
                    accessibilityLabel={AVISOS_COPY.emptyPrimaryAction}
                    className="min-h-[48px] w-full items-center justify-center rounded-full bg-primary px-5 py-2.5 shadow-sh-cta active:bg-primary-dark"
                >
                    <Text className="text-[17px] font-display-extrabold text-on-primary">
                        {AVISOS_COPY.emptyPrimaryAction}
                    </Text>
                </Pressable>
                <SecondaryAction label={AVISOS_COPY.emptySecondaryAction} onPress={onSettings} />
            </View>
        </View>
    );
}

export function AvisosLoadError({ onRetry }: { onRetry: () => void }) {
    return (
        <View testID="avisos-error" className="flex-1 justify-center px-4 py-10">
            <View className="w-full max-w-[560px] self-center">
                <AuthAlert variant="error" title={AVISOS_COPY.loadFailed} testID="avisos-load-error" />
                <Pressable
                    onPress={onRetry}
                    accessibilityRole="button"
                    accessibilityLabel={AVISOS_COPY.retry}
                    testID="avisos-retry"
                    className="mt-3 min-h-[48px] self-center flex-row items-center justify-center gap-[7px] rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 active:bg-hover-control"
                >
                    <View aria-hidden importantForAccessibility="no-hide-descendants">
                        <AppIcon name="refresh-cw" size={20} className="text-ink" />
                    </View>
                    <Text className="text-[17px] font-display-extrabold text-ink">
                        {AVISOS_COPY.retry}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

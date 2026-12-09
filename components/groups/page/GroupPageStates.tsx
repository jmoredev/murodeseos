import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { AppIcon } from '@/components/ui/AppIcon';
import { GROUP_PAGE_COPY } from './copy';

/**
 * Las dos esperas que no son la ficha (S18: «Reusar las palabras y el esqueleto de T6a»).
 *
 * - **El fallo de carga**: el `AuthAlert` de las pantallas de acceso y la píldora de reintento de la
 *   banda «Sin conexión», con las palabras de T6a y el botón que vuelve a pedir los datos. Un fallo
 *   de red no es un grupo vacío.
 * - **El grupo que no existe** (o que no puedes ver): el grupo de un enlace mal copiado, el que ya
 *   se han eliminado o el del tour con el tour cerrado. Dice qué pasa, la causa más frecuente y da
 *   una salida («Volver a Personas»), como `app/+not-found.tsx` — nunca deja el atrás del navegador
 *   como única puerta.
 */

export function GroupPageLoadError({ onRetry }: { onRetry: () => void }) {
    return (
        <View testID="grupo-error" className="flex-1 justify-center px-4 py-10">
            <View className="w-full max-w-[560px] self-center">
                <AuthAlert variant="error" title={GROUP_PAGE_COPY.loadFailed} testID="grupo-load-error" />
                <Pressable
                    onPress={onRetry}
                    accessibilityRole="button"
                    accessibilityLabel={GROUP_PAGE_COPY.retry}
                    testID="grupo-retry"
                    className="mt-3 min-h-[48px] flex-row items-center justify-center gap-[7px] rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 active:bg-hover-control"
                >
                    <View aria-hidden importantForAccessibility="no-hide-descendants">
                        <AppIcon name="refresh-cw" size={20} className="text-ink" />
                    </View>
                    <Text className="font-display-extrabold text-[17px] text-ink">
                        {GROUP_PAGE_COPY.retry}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

export function GroupPageNotFound({ onBack }: { onBack: () => void }) {
    return (
        <View testID="grupo-not-found" className="flex-1 items-center justify-center px-[26px] py-10">
            <View
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                className="h-[76px] w-[76px] items-center justify-center rounded-[24px] bg-sand shadow-sh-1"
            >
                <AppIcon name="users" size={38} className="text-sand-ink" />
            </View>

            <Text className="mt-[18px] text-center font-display-extrabold text-[26px] leading-[1.15] tracking-[-0.02em] text-ink">
                {GROUP_PAGE_COPY.notFoundTitle}
            </Text>
            <Text className="mt-2 max-w-[306px] text-center text-[17px] leading-[1.45] text-ink-2">
                {GROUP_PAGE_COPY.notFoundBody}
            </Text>

            <View className="mt-[22px] w-full max-w-[306px]">
                <Pressable
                    onPress={onBack}
                    accessibilityRole="button"
                    accessibilityLabel={GROUP_PAGE_COPY.notFoundAction}
                    testID="grupo-not-found-back"
                    className="min-h-[48px] items-center justify-center rounded-full bg-primary px-5 py-2.5 shadow-sh-cta active:bg-primary-dark"
                >
                    <Text className="font-display-extrabold text-[17px] leading-[1.25] text-on-primary">
                        {GROUP_PAGE_COPY.notFoundAction}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

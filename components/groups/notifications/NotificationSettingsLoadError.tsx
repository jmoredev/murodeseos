import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { AppIcon } from '@/components/ui/AppIcon';
import { NOTIFICATIONS_COPY } from './copy';

/**
 * El aviso de que los avisos del grupo no se han podido leer, con su «Reintentar».
 *
 * Es la forma del aviso de un apartado del perfil (`ProfileLoadError`): el `AuthAlert` de las
 * pantallas de acceso y la píldora de reintento de la banda «Sin conexión», con las **palabras de
 * T6a** («No se han podido cargar…», «Inténtalo de nuevo.»). El artboard no dibuja este estado y no
 * se le inventa nada. Lo usan las dos esperas de la ruta: la de la sesión y el nombre del grupo, y
 * la de las preferencias y la antelación.
 */
export function NotificationSettingsLoadError({ onRetry }: { onRetry: () => void }) {
    return (
        <View testID="avisos-error" className="flex-1 justify-center px-4 py-10">
            <View className="w-full max-w-[560px] self-center">
                <AuthAlert variant="error" title={NOTIFICATIONS_COPY.loadFailed} testID="avisos-load-error" />
                <Pressable
                    onPress={onRetry}
                    accessibilityRole="button"
                    accessibilityLabel={NOTIFICATIONS_COPY.retry}
                    testID="avisos-retry"
                    className="mt-3 min-h-[48px] flex-row items-center justify-center gap-[7px] rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 active:bg-hover-control"
                >
                    <View aria-hidden importantForAccessibility="no-hide-descendants">
                        <AppIcon name="refresh-cw" size={20} className="text-ink" />
                    </View>
                    <Text className="font-display-extrabold text-[17px] text-ink">
                        {NOTIFICATIONS_COPY.retry}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

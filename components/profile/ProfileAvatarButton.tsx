import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { AVATARS } from '@/lib/profile/avatars';

/**
 * El dibujo del perfil como botón (10 · P3 · `.pr-avbtn`): el círculo con su lápiz, que abre la hoja
 * de los doce emoji. Vive aquí porque lo usan la tarjeta «Tú» del índice y la tarjeta del nombre de
 * «Tus datos y fechas»: el mismo toque, el mismo nombre accesible y el mismo guardado al elegir.
 *
 * Un emoji guardado que no esté entre los doce se sigue viendo (S11); el nombre se busca en la
 * lista y, si no está, se omite del nombre accesible sin romper nada.
 */

export interface ProfileAvatarButtonProps {
    avatar: string;
    onPress: () => void;
    /** Lado del círculo en px: 72 en el índice y en el móvil, 64 en el panel de escritorio. */
    size?: number;
    testID?: string;
}

export function ProfileAvatarButton({
    avatar,
    onPress,
    size = 72,
    testID = 'profile-avatar-button',
}: ProfileAvatarButtonProps) {
    const nombre = AVATARS.find((opcion) => opcion.emoji === avatar)?.name ?? null;
    const badge = 28;

    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`Cambiar tu dibujo${nombre ? `. Ahora es ${nombre}` : ''}`}
            testID={testID}
            style={{ width: size + 4, height: size + 4 }}
            className="items-center justify-center rounded-full active:opacity-90"
        >
            <View
                style={{ width: size, height: size }}
                className="items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest shadow-sh-1"
            >
                <Text style={{ fontSize: size / 2, lineHeight: size / 2 + 4 }}>{avatar}</Text>
            </View>
            <View
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{ width: badge, height: badge }}
                className="absolute bottom-0 right-0 items-center justify-center rounded-full border-2 border-surface-container-lowest bg-primary"
            >
                <AppIcon name="edit-2" size={14} className="text-on-primary" />
            </View>
        </Pressable>
    );
}

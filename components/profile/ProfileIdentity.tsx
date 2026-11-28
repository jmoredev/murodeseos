import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { AVATARS } from '@/lib/profile/avatars';

/**
 * La tarjeta «Tú» del índice (10 · P3 · `.pr-card.pr-me`): dibujo de 72 px con su lápiz, nombre,
 * cumpleaños, santo y el correo de la cuenta.
 *
 * El dibujo es un **botón**: es la puerta a la hoja de los doce emoji. Su nombre accesible dice qué
 * hace y, cuando el dibujo tiene nombre, cuál es; un emoji guardado que no esté entre los doce se
 * sigue pidiendo igual (S11), porque el nombre se busca en la lista y, si no está, se omite sin
 * romper nada.
 */

export interface ProfileIdentityProps {
    avatar: string;
    displayName: string;
    /** «14 de marzo», ya formateado (o `null` si no hay cumpleaños). */
    birthday: string | null;
    /** «13 de diciembre», ya formateado (o `null` si no hay santo). */
    nameDay: string | null;
    email: string;
    onOpenAvatar: () => void;
}

function nombreDelDibujo(emoji: string): string | null {
    return AVATARS.find((opcion) => opcion.emoji === emoji)?.name ?? null;
}

export function ProfileIdentity({
    avatar,
    displayName,
    birthday,
    nameDay,
    email,
    onOpenAvatar,
}: ProfileIdentityProps) {
    const nombre = nombreDelDibujo(avatar);

    return (
        <View className="flex-row items-start gap-3.5 rounded-[18px] border border-border bg-surface-container-lowest px-3 py-2.5 shadow-sh-1">
            <Pressable
                onPress={onOpenAvatar}
                accessibilityRole="button"
                accessibilityLabel={`Cambiar tu dibujo${nombre ? `. Ahora es ${nombre}` : ''}`}
                testID="profile-avatar-button"
                className="h-[76px] w-[76px] items-center justify-center rounded-full active:opacity-90"
            >
                <View className="h-[72px] w-[72px] items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest shadow-sh-1">
                    <Text style={{ fontSize: 36, lineHeight: 40 }}>{avatar}</Text>
                </View>
                <View
                    aria-hidden
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full border-2 border-surface-container-lowest bg-primary"
                >
                    <AppIcon name="edit-2" size={14} className="text-on-primary" />
                </View>
            </Pressable>

            <View className="min-w-0 flex-1">
                <Text className="text-[22px] font-display-extrabold leading-[1.15] tracking-[-0.015em] text-ink">
                    {displayName}
                </Text>

                {birthday ? (
                    <View className="mt-0.5 flex-row items-start gap-[7px]">
                        <AppIcon
                            name="gift"
                            size={18}
                            className="mt-px text-primary-dark"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="flex-1 text-[15.5px] leading-[1.25] text-ink-2">
                            Cumple el {birthday}
                        </Text>
                    </View>
                ) : null}

                {nameDay ? (
                    <View className="mt-0.5 flex-row items-start gap-[7px]">
                        <AppIcon
                            name="sun"
                            size={18}
                            className="mt-px text-primary-dark"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="flex-1 text-[15.5px] leading-[1.25] text-ink-2">
                            Santo el {nameDay}
                        </Text>
                    </View>
                ) : null}

                {email ? (
                    <Text className="mt-1 text-[15px] font-sans-bold leading-[1.3] text-ink">
                        {email}
                    </Text>
                ) : null}
            </View>
        </View>
    );
}

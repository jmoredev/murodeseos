import React from 'react';
import { Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';

/**
 * La franja de invitación del acceso (11 · P6, T10b2 · S26): va encima del formulario, en móvil y
 * en escritorio, y dice a qué grupo se unirá la persona y quién la ha invitado.
 */
export function InviteBanner({
    title,
    body,
    testID = 'invite-banner',
}: {
    title: string;
    body: string;
    testID?: string;
}) {
    return (
        <View
            testID={testID}
            className="mt-4 flex-row items-start gap-3 rounded-[16px] border border-border bg-primary-soft p-3.5"
        >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-container-lowest">
                <AppIcon name="gift" size={20} className="text-primary-dark" />
            </View>
            <View className="min-w-0 flex-1">
                <Text className="text-[17px] font-sans-bold leading-[1.3] text-ink">{title}</Text>
                <Text className="mt-0.5 text-[15px] font-sans leading-[1.35] text-ink-2">
                    {body}
                </Text>
            </View>
        </View>
    );
}

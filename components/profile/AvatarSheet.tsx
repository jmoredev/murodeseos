import React from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { AVATARS } from '@/lib/profile/avatars';

/**
 * La hoja «Elige tu dibujo» (10 · P3): los doce emoji del artboard, en cuatro columnas, con su
 * marca de elegido.
 *
 * **Se guarda al elegir** (nota 5 del artboard): no hay botón de guardar porque el toque ya es la
 * escritura. El pie sólo cierra la hoja con «Listo, ya está elegido», que es lo que el usuario
 * termina buscando al soltar el dibujo.
 *
 * Accesibilidad: cada opción es un `radio` con su nombre (`Guitarra`) y su estado (`checked`), que
 * es lo que la marca de la esquina dice visualmente; el pie lleva la nota «Solo emoji: no hay que
 * subir ninguna foto.» para que nadie busque un botón de subir nada.
 *
 * Mientras el guardado está en vuelo las opciones se deshabilitan: dos toques seguidos escribirían
 * dos veces y la última respuesta podría ganar a la elección más reciente.
 */

export interface AvatarSheetProps {
    isOpen: boolean;
    avatar: string;
    saving: boolean;
    onChoose: (emoji: string) => void;
    onClose: () => void;
}

export function AvatarSheet({ isOpen, avatar, saving, onChoose, onClose }: AvatarSheetProps) {
    if (!isOpen) return null;

    // El velo y la hoja cubren la ventana entera. En web `fixed` lo garantiza aunque el índice haga
    // scroll dentro de su contenedor; en nativo basta el absoluto sobre la pestaña.
    // `fixed` no está en los tipos de RN (sí en react-native-web): mismo cast que GroupsTab.
    const webFixed = Platform.OS === 'web' ? { position: 'fixed' as any } : null;
    const webDialog = Platform.OS === 'web' ? ({ 'aria-modal': true } as unknown as Record<string, unknown>) : {};

    return (
        <View
            className="absolute inset-0 z-[100] justify-end bg-ink/[0.52]"
            style={webFixed}
            testID="avatar-sheet"
        >
            {/* El velo cierra al tocarlo, pero no es un control para el lector de pantalla: el botón
                × de la cabecera ya hace ese trabajo y dos «Cerrar» confundirían. */}
            <Pressable
                className="absolute inset-0"
                aria-hidden
                accessible={false}
                importantForAccessibility="no"
                onPress={onClose}
            />

            <View
                role="dialog"
                aria-label="Elige tu dibujo"
                {...webDialog}
                accessibilityViewIsModal
                className="w-full rounded-t-[28px] bg-surface-container-lowest px-[18px] pb-6 pt-2.5 shadow-sh-sheet"
                style={{ maxHeight: '85dvh' } as object}
            >
                <View
                    aria-hidden
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    className="mx-auto mb-2 h-[5px] w-11 rounded-full bg-border-strong"
                />

                <View className="flex-row items-start justify-between gap-3">
                    <Text
                        accessibilityRole="header"
                        className="pt-2 text-[22px] font-display-extrabold leading-[1.25] tracking-[-0.015em] text-ink"
                    >
                        Elige tu dibujo
                    </Text>
                    <Pressable
                        onPress={onClose}
                        accessibilityRole="button"
                        accessibilityLabel="Cerrar"
                        testID="avatar-sheet-close"
                        className="h-12 w-12 items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest active:opacity-90"
                    >
                        <AppIcon name="x" size={24} className="text-ink" />
                    </Pressable>
                </View>

                <Text className="mt-1.5 text-[17px] leading-[1.4] text-ink-2">
                    Es el dibujo que ven tus grupos. Se guarda al elegir.
                </Text>

                <ScrollView className="mt-3.5" contentContainerStyle={{ gap: 10 }}>
                    <View className="flex-row flex-wrap gap-2.5">
                        {AVATARS.map(({ emoji, name }) => {
                            const elegido = emoji === avatar;

                            return (
                                <Pressable
                                    key={emoji}
                                    onPress={() => onChoose(emoji)}
                                    disabled={saving}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: elegido, disabled: saving }}
                                    aria-checked={elegido}
                                    accessibilityLabel={elegido ? `${name} · Elegido` : name}
                                    className={`relative h-[68px] w-[68px] items-center justify-center rounded-2xl border-2 active:opacity-90 ${
                                        elegido
                                            ? 'border-primary bg-selected'
                                            : 'border-border-strong bg-surface-container-lowest'
                                    }`}
                                >
                                    <Text style={{ fontSize: 30, lineHeight: 34 }}>{emoji}</Text>
                                    {elegido ? (
                                        <View
                                            aria-hidden
                                            accessibilityElementsHidden
                                            importantForAccessibility="no-hide-descendants"
                                            className="absolute -right-2 -top-2 h-6 w-6 items-center justify-center rounded-full bg-primary shadow-sh-1"
                                        >
                                            <AppIcon name="check" size={14} className="text-on-primary" />
                                        </View>
                                    ) : null}
                                </Pressable>
                            );
                        })}
                    </View>
                </ScrollView>

                <View className="mt-4 border-t-2 border-border pt-3.5">
                    <Pressable
                        onPress={onClose}
                        accessibilityRole="button"
                        testID="avatar-sheet-done"
                        className="min-h-[48px] w-full items-center justify-center rounded-full bg-primary px-5 py-3 shadow-sh-cta active:opacity-90"
                    >
                        <Text className="text-[17px] font-sans-bold text-on-primary">
                            Listo, ya está elegido
                        </Text>
                    </Pressable>
                    <Text className="mt-2 text-center text-[16px] leading-[1.35] text-ink-2">
                        Solo emoji: no hay que subir ninguna foto.
                    </Text>
                </View>
            </View>
        </View>
    );
}

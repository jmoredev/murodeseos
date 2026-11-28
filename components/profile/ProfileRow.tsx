import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';

/**
 * Una fila del índice del perfil (10 · P3 · `.pr-row` / `.pr-drow`): icono opcional en tile, título,
 * resumen y chevrón.
 *
 * Tres detalles que vienen del artboard y no son decoración:
 *
 * 1. **El resumen es el dato**, no una promesa: «Lucía · 14 de marzo · santo 13 dic» o «Sin fechas».
 *    Lo compone la pantalla con `lib/profile/summary.ts`; esta pieza sólo lo pinta.
 * 2. **La etiqueta «nuevo»** es la píldora verde de la ficha (§10 · `.pr-new`), dentro del título para
 *    que un lector de pantalla la lea con él.
 * 3. **Todo es un botón con nombre**: la fila entera se toca y el nombre accesible es el título (más
 *    el resumen cuando lo hay), nunca el chevrón.
 */

export interface ProfileRowProps {
    title: string;
    description?: string;
    /** Glifo Feather del tile. Sin icono, la fila va sin tile (así son las de navegación en móvil). */
    icon?: AppIconName;
    /** Tile verde para lo que la ficha marca como acento. */
    accentIcon?: boolean;
    /** Píldora «nuevo» junto al título. */
    isNew?: boolean;
    onPress: () => void;
    disabled?: boolean;
    testID?: string;
    /**
     * La fila es la elegida en el panel de escritorio: se marca en la pantalla y en `aria-current`,
     * que es lo que anuncia el lector («página actual»). En el índice móvil no se usa: allí la fila
     * navega y no hay nada seleccionado.
     */
    current?: boolean;
}

export function ProfileRow({
    title,
    description,
    icon,
    accentIcon = false,
    isNew = false,
    onPress,
    disabled = false,
    testID,
    current = false,
}: ProfileRowProps) {
    // `aria-current` no está en los tipos de React Native, pero react-native-web lo pinta tal cual;
    // se pasa con el mismo molde que los atributos web de `AvatarSheet`.
    const ariaCurrent = current
        ? ({ 'aria-current': 'page' } as unknown as Record<string, unknown>)
        : {};

    return (
        <Pressable
            {...ariaCurrent}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={description ? `${title}. ${description}` : title}
            accessibilityState={{ disabled }}
            testID={testID}
            className={`min-h-[54px] flex-row items-center gap-3 rounded-2xl border-[1.5px] bg-surface-container-lowest px-3 py-1.5 shadow-sh-1 transition-colors hover:bg-hover-control active:opacity-90 ${
                current ? 'border-primary bg-selected' : 'border-border-strong'
            } ${disabled ? 'opacity-60' : ''}`}
        >
            {icon ? (
                <View
                    aria-hidden
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    className={`h-[38px] w-[38px] items-center justify-center rounded-xl ${
                        accentIcon ? 'bg-accent-soft' : 'bg-sand'
                    }`}
                >
                    <AppIcon
                        name={icon}
                        size={21}
                        className={accentIcon ? 'text-accent' : 'text-sand-ink'}
                    />
                </View>
            ) : null}

            <View className="min-w-0 flex-1">
                <View className="flex-row flex-wrap items-center gap-2">
                    <Text className="text-[16.5px] font-sans-bold leading-[1.25] text-ink">{title}</Text>
                    {isNew ? (
                        <Text className="rounded-full bg-accent-soft px-2 py-0.5 text-[13px] font-sans-bold leading-[1.35] text-accent-ink">
                            nuevo
                        </Text>
                    ) : null}
                </View>
                {description ? (
                    <Text className="mt-px text-[15.5px] leading-[1.25] text-ink-2">{description}</Text>
                ) : null}
            </View>

            <AppIcon
                name="chevron-right"
                size={18}
                className="text-primary-dark"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
        </Pressable>
    );
}

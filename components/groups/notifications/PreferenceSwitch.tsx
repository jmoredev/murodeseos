import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { NOTIFICATIONS_COPY } from './copy';

/**
 * El interruptor de un aviso (04 · P3 · `.gx-sw`): pista de 52 × 30 con su bolita y, al lado, el
 * estado en palabras —«Sí» / «No»—, como en el dibujo.
 *
 * Se construye a mano y no con el `Switch` de React Native (el que usaba el modal anterior) por dos
 * motivos: el dibujo lleva **la palabra del estado dentro del propio control**, y su forma —píldora
 * con borde de control de 2 px, verde cuando está activo— no es la del `Switch` de cada plataforma.
 *
 * Accesibilidad: es un `switch` de verdad (`role`/`aria-checked`), su nombre accesible es el
 * **título** del aviso y el subtítulo acompaña como descripción, igual que el `aria-labelledby` +
 * `aria-describedby` del artboard. El estado no se dice sólo por color: va escrito.
 */

export interface PreferenceSwitchProps {
    /** El título del aviso: es su nombre accesible. */
    title: string;
    /** El subtítulo del aviso: se anuncia como descripción. */
    description: string;
    checked: boolean;
    onToggle: () => void;
    /** Mientras se guarda: lo que se ve es lo que se está escribiendo, y no se toca. */
    disabled?: boolean;
}

export function PreferenceSwitch({ title, description, checked, onToggle, disabled }: PreferenceSwitchProps) {
    return (
        <Pressable
            onPress={onToggle}
            disabled={disabled}
            role="switch"
            accessibilityRole="switch"
            accessibilityLabel={title}
            accessibilityHint={description}
            accessibilityState={{ checked, disabled }}
            aria-checked={checked}
            className={`min-h-[48px] shrink-0 flex-row items-center gap-2.5 rounded-full border-2 py-[5px] pl-2 pr-3 ${
                disabled ? 'opacity-60' : 'active:opacity-90'
            } ${
                checked ? 'border-accent-line bg-accent-soft' : 'border-border-strong bg-surface-container-lowest'
            }`}
        >
            <View
                aria-hidden
                importantForAccessibility="no-hide-descendants"
                className={`h-[30px] w-[52px] flex-row items-center rounded-full border-2 px-[2px] ${
                    checked
                        ? 'justify-end border-accent bg-accent'
                        : 'justify-start border-ink-2 bg-surface-container-high'
                }`}
            >
                <View
                    className={`h-[22px] w-[22px] rounded-full border-2 bg-surface-container-lowest ${
                        checked ? 'border-accent' : 'border-ink-2'
                    }`}
                />
            </View>
            <Text
                className={`min-w-[22px] text-[17px] font-sans-bold leading-[1.2] ${
                    checked ? 'text-accent-ink' : 'text-ink-2'
                }`}
            >
                {checked ? NOTIFICATIONS_COPY.on : NOTIFICATIONS_COPY.off}
            </Text>
        </Pressable>
    );
}

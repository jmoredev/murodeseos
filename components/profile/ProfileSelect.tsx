import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';

/**
 * Un selector de lista del perfil (10 · P1/P2 · `.pr-select`): el campo cerrado y, al tocarlo, la
 * lista de opciones.
 *
 * Por qué no un `<select>` nativo: la app es la misma en web y en móvil, y un `<select>` del
 * navegador no existe en nativo. Este control es el mismo en los dos: un botón que dice el valor
 * elegido y despliega las opciones, cada una un botón con su marca de elegido. Con el teclado se
 * abre y se elige como cualquier botón (Enter/Espacio), y el lector de pantalla lee «Camiseta: L»
 * con `expandido` y la opción marcada.
 *
 * Lo que no cambia es lo que importa: 56 px de alto, contorno de control de 2 px (`--border-control`,
 * S5), el chevron a la derecha y el valor a la izquierda, como el dibujo.
 */

export interface ProfileSelectOption {
    /** Lo que se guarda. `''` es «sin valor» (sin talla, sin día). */
    value: string;
    /** Lo que se lee en el campo y en la lista. */
    label: string;
}

export interface ProfileSelectProps {
    /** Etiqueta visible del campo («Camiseta», «Día»). */
    label: string;
    value: string;
    options: readonly ProfileSelectOption[];
    onChange: (value: string) => void;
    /** Base del testID del campo; cada opción es `<testID>-option-<valor>`. */
    testID: string;
    /** La etiqueta visible no se pinta (la pone el grupo que lo envuelve). */
    hideLabel?: boolean;
    /** Ref al botón que abre la lista, para poder llevar el foco desde otra acción. */
    triggerRef?: React.Ref<any>;
}

export function ProfileSelect({
    label,
    value,
    options,
    onChange,
    testID,
    hideLabel = false,
    triggerRef,
}: ProfileSelectProps) {
    const [abierto, setAbierto] = useState(false);
    const elegida = options.find((opcion) => opcion.value === value);

    return (
        <View className="min-w-0">
            {hideLabel ? null : (
                <Text className="mb-1.5 text-[17px] font-sans-bold leading-[1.25] text-ink">
                    {label}
                </Text>
            )}

            <Pressable
                ref={triggerRef}
                onPress={() => setAbierto((actual) => !actual)}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${elegida?.label ?? ''}`}
                accessibilityState={{ expanded: abierto }}
                aria-expanded={abierto}
                testID={testID}
                className="h-14 w-full flex-row items-center justify-between gap-2 rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3.5 active:opacity-90"
            >
                <Text numberOfLines={1} className="flex-1 text-[17px] font-sans text-ink">
                    {elegida?.label ?? ''}
                </Text>
                <AppIcon
                    name="chevron-down"
                    size={20}
                    className="text-ink-2"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </Pressable>

            {abierto ? (
                <View
                    role="list"
                    aria-label={label}
                    className="mt-1.5 gap-1 rounded-[14px] border border-border bg-surface-container-lowest p-1.5 shadow-sh-2"
                >
                    {options.map((opcion) => {
                        const activa = opcion.value === value;

                        return (
                            <Pressable
                                key={opcion.value === '' ? 'sin-valor' : opcion.value}
                                onPress={() => {
                                    setAbierto(false);
                                    onChange(opcion.value);
                                }}
                                role="option"
                                aria-selected={activa}
                                accessibilityRole="button"
                                accessibilityState={{ selected: activa }}
                                accessibilityLabel={opcion.label}
                                testID={`${testID}-option-${opcion.value === '' ? 'none' : opcion.value}`}
                                className={`min-h-[44px] flex-row items-center justify-between gap-2 rounded-[10px] px-3 active:opacity-90 ${
                                    activa ? 'bg-selected' : ''
                                }`}
                            >
                                <Text className="text-[17px] font-sans text-ink">{opcion.label}</Text>
                                {activa ? (
                                    <AppIcon
                                        name="check"
                                        size={18}
                                        className="text-primary"
                                        accessibilityElementsHidden
                                        importantForAccessibility="no"
                                    />
                                ) : null}
                            </Pressable>
                        );
                    })}
                </View>
            ) : null}
        </View>
    );
}

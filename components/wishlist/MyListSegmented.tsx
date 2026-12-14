import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { receivedSegmentLabel, RECEIVED_COPY } from '@/lib/wishlist/received';

/**
 * El segmentado de «Mi lista» (05 · T9a2 · S23, S24): **Pendientes · N** / **Recibidos · N**.
 *
 * Es la misma pieza en móvil y en escritorio, la del artboard (`.ml-seg`): dos pestañas en una
 * pastilla con contorno, y la activa se lee por el peso, el subrayado y el visto —nunca sólo por el
 * color—. La cuenta va dentro de la palabra visible porque es lo que el artboard escribe; el nombre
 * accesible de cada pestaña es exactamente esa misma frase («Pendientes · 5»), así que lo que se ve
 * y lo que se oye no pueden divergir.
 *
 * La forma y los roles son los de `PersonasSegmented` (07 · P1), que ya resolvió la tablist en
 * react-native-web: `role="tablist"` con su `aria-label`, y cada pestaña `role="tab"` con
 * `aria-selected`.
 */

export type MyListView = 'pendientes' | 'recibidos';

export interface MyListSegmentedProps {
    view: MyListView;
    pendingCount: number;
    receivedCount: number;
    onChange: (view: MyListView) => void;
}

export function MyListSegmented({ view, pendingCount, receivedCount, onChange }: MyListSegmentedProps) {
    const botones: { id: MyListView; label: string }[] = [
        { id: 'pendientes', label: receivedSegmentLabel('pendientes', pendingCount) },
        { id: 'recibidos', label: receivedSegmentLabel('recibidos', receivedCount) },
    ];

    return (
        <View
            role="tablist"
            aria-label={RECEIVED_COPY.tablistLabel}
            className="grid grid-cols-2 gap-1 rounded-full border-[1.5px] border-border-strong bg-sand p-1"
        >
            {botones.map((boton) => {
                const activo = view === boton.id;

                return (
                    <Pressable
                        key={boton.id}
                        testID={`wishlist-view-${boton.id}`}
                        onPress={() => onChange(boton.id)}
                        role="tab"
                        aria-selected={activo}
                        accessibilityRole="tab"
                        accessibilityLabel={boton.label}
                        accessibilityState={{ selected: activo }}
                        className={`min-h-[48px] flex-row items-center justify-center gap-1.5 rounded-full border-2 px-2 py-2 ${
                            activo
                                ? 'border-ink bg-surface-container-lowest shadow-sh-1'
                                : 'border-transparent'
                        }`}
                    >
                        {activo ? (
                            <AppIcon
                                name="check"
                                size={19}
                                className="text-ink"
                                accessibilityElementsHidden
                                importantForAccessibility="no"
                            />
                        ) : null}
                        <Text
                            className={`text-[17px] leading-[1.2] ${
                                activo
                                    ? 'font-display-extrabold text-ink underline'
                                    : 'font-sans-bold text-ink-2'
                            }`}
                        >
                            {boton.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

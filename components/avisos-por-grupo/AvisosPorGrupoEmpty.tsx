import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { EMPTY_FOOTNOTE } from '@/components/people/pieces';
import { AVISOS_POR_GRUPO_COPY } from './copy';

/**
 * El vacío de «Avisos por grupo»: no perteneces a ningún grupo, así que no hay nada que ajustar.
 *
 * Es corto a propósito (el artboard no dibuja este estado y no se le inventa forma nueva):
 *
 * - **El título no se inventa**: es la frase que ya usa la columna «Tus grupos» de escritorio para
 *   «no estás en ningún grupo» (`components/GroupsTab.tsx:730`, `NO_GROUPS_TITLE`).
 * - **El pie sí se reusa tal cual de T6a** (`EMPTY_FOOTNOTE`, `components/people/pieces.tsx`): la app
 *   sigue funcionando sin grupos y tu lista no se toca. Se importa el literal en vez de copiarlo,
 *   para que las dos pantallas no puedan separarse.
 * - **La salida es una sola**: «Ver tus grupos», que lleva a `/?tab=groups` (la pestaña de siempre,
 *   S7), donde se crea un grupo o se entra con un código. Esta pantalla no ofrece crear ni unirse.
 */
export function AvisosPorGrupoEmpty({ onOpenGroups }: { onOpenGroups: () => void }) {
    return (
        <View testID="avisos-grupos-empty" className="mt-3">
            <View
                className="mb-3 h-16 w-16 items-center justify-center rounded-[20px] bg-sand"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name="users" size={36} className="text-sand-ink" />
            </View>

            <Text className="text-[25px] font-display-extrabold leading-[1.15] tracking-[-0.015em] text-ink">
                {AVISOS_POR_GRUPO_COPY.emptyTitle}
            </Text>
            <Text className="mt-2 text-[17px] font-sans leading-[1.4] text-ink-2">{EMPTY_FOOTNOTE}</Text>

            <View className="mt-3.5">
                <Pressable
                    onPress={onOpenGroups}
                    accessibilityRole="button"
                    accessibilityLabel={AVISOS_POR_GRUPO_COPY.emptyAction}
                    testID="avisos-grupos-ver-grupos"
                    className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 shadow-sh-cta active:bg-primary-dark"
                >
                    <Text className="text-[17px] font-sans-bold text-on-primary">
                        {AVISOS_POR_GRUPO_COPY.emptyAction}
                    </Text>
                </Pressable>
            </View>
        </View>
    );
}

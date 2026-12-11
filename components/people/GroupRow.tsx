import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '@/components/ui/AppIcon';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { groupMetaLine } from '@/lib/people/personas';
import { groupOptionsLabel } from '@/lib/groups/group-options';
import type { GroupRow as GroupRowData } from '@/lib/people/load';

/**
 * Una fila de la vista «Grupos» (07 · P2, P3, D1 · T6a · S17; ⋮ de T7d · S18, L61).
 *
 * Lo que cambia frente a la tarjeta de siempre (`components/GroupCard.tsx`):
 *
 * - **El nombre es el público** (`groups.name`): el alias privado de grupo
 *   (`group_members.group_alias`) ya no se lee ni se edita en ninguna parte de la interfaz (S17).
 * - **La fila entera se abre**: lleva a la ficha del grupo y dice cuántas personas sois y si
 *   administras tú («6 personas · administras tú»), **sin** la línea «entraste con un código», que
 *   no se guarda (S17).
 * - **El ⋮ abre la hoja «Opciones» de la ficha, no un menú propio** (T7d; L61: «La misma hoja
 *   «Opciones»»). Hasta T7d esta fila tenía su desplegable —«Cambiar nombre», «Eliminar grupo»— que
 *   había que cerrar a mano al tocar fuera, con Escape y al desmontarse (R3-003); ahora la fila no
 *   guarda ningún estado: dice **qué grupo** y quien la pinta decide qué hacer (`onOptions`), así
 *   que las opciones son las mismas que las de la ficha y hay un solo sitio que las mantiene.
 * - **El ⋮ lo ve todo el mundo** (S18: «En la ficha y en la pestaña»): quien no administra tiene ahí
 *   los avisos y «Salir del grupo». Lo que cambia por el papel son las filas de dentro, no el botón.
 * - **«Compartir grupo» sigue donde estaba** y lo sigue viendo todo el mundo: abre la hoja común de
 *   invitación (T7e), la misma que el «Invitar a alguien» de la ficha — su contenido no se inventa
 *   aquí, sólo se dice **de qué grupo** es.
 */

export interface GroupRowProps {
    group: GroupRowData;
    onShare?: (groupId: string) => void;
    /** «Opciones»: abre la hoja de la ficha para este grupo (la monta quien pinta la lista). */
    onOptions?: (group: GroupRowData) => void;
    /** Sin tour no hay ficha que abrir para un grupo de ejemplo: la fila se pinta pero no navega. */
    interactive?: boolean;
}

export function GroupRow({ group, onShare, onOptions, interactive = true }: GroupRowProps) {
    const router = useRouter();

    const abrirFicha = () => {
        if (!interactive) return;
        router.push(`/groups/${group.id}` as never);
    };

    return (
        <View
            testID={`group-item-${group.id}`}
            className="flex-row items-center gap-1 border-t border-border first:border-t-0"
        >
            <Pressable
                testID={`group-row-${group.id}`}
                onPress={abrirFicha}
                // `button` y no `link` a propósito: la fila lleva dentro sus propios controles
                // (compartir y opciones), y un enlace no puede contener botones.
                accessibilityRole="button"
                accessibilityLabel={`${group.name}, ${group.memberCount} participantes`}
                className="min-h-[56px] flex-1 flex-row items-center gap-3 rounded-[14px] px-1.5 py-1.5 hover-row active:opacity-90"
            >
                <View
                    className="h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-border bg-surface-container-low"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <Text className="text-[24px] leading-[28px]" style={emojiInCircle(22)}>
                        {group.icon}
                    </Text>
                </View>
                <View className="min-w-0 flex-1">
                    <Text
                        className="text-[18px] font-display-extrabold leading-[1.25] text-ink"
                        numberOfLines={2}
                        ellipsizeMode="tail"
                    >
                        {group.name}
                    </Text>
                    {/* Sin clamp: «6 personas · administras tú» no cabe en una línea en la columna
                        de 340 px de D1 ni en la banda de dos columnas, y cortarlo con puntos
                        suspensivos esconde justo lo que la fila tiene que decir. Se parte en dos
                        líneas antes que truncarse. */}
                    <Text
                        testID={`group-meta-${group.id}`}
                        className="text-[16px] leading-[1.3] text-ink-2"
                    >
                        {groupMetaLine(group.memberCount, group.isAdmin)}
                    </Text>
                </View>
                <AppIcon
                    name="chevron-right"
                    size={20}
                    className="shrink-0 text-primary-dark"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
            </Pressable>

            {onShare ? (
                <Pressable
                    onPress={() => onShare(group.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Compartir grupo"
                    className="ml-1 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-low"
                >
                    <AppIcon name="arrow-up-right" size={18} className="text-ink" />
                </Pressable>
            ) : null}

            {onOptions ? (
                <Pressable
                    onPress={() => onOptions(group)}
                    accessibilityRole="button"
                    // El mismo nombre que el botón «Opciones» de la ficha: dos disparadores, una hoja.
                    accessibilityLabel={groupOptionsLabel(group.name)}
                    className="min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-surface-container-low"
                >
                    <AppIcon name="more-vertical" size={18} className="text-ink" />
                </Pressable>
            ) : null}
        </View>
    );
}

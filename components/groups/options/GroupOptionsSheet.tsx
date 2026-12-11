import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import {
    groupOptionRows,
    groupOptionsTitle,
    type GroupOptionId,
    type GroupOptionsTarget,
} from '@/lib/groups/group-options';
import { SheetFrame } from './SheetFrame';

/**
 * La hoja «Opciones» de un grupo (04 · P2, T7d · S4, S7, S18).
 *
 * Es la **misma** hoja en la ficha y en la fila de la pestaña Grupos (S18: «En la ficha y en la
 * pestaña»; L61: «La misma hoja «Opciones»»): el dibujo vive aquí y las dos pantallas sólo la
 * abren con el grupo que han tocado.
 *
 * Las filas las decide el modelo (`lib/groups/group-options.ts`), no esta pieza: quien administra ve
 * avisos, cambiar el nombre, salir y —separada, en rojo— eliminar; quien no, sólo avisos y salir. El
 * último administrador ve «Salir del grupo» igual que los demás, con «Administras este grupo» debajo
 * (L61: «Visible, explica al tocar»), y es el gancho el que abre la explicación al tocarla.
 */

/** El icono de cada fila, los del artboard (`bell`, `pencil`, `exit`, `trash`). */
const ROW_ICONS: Record<GroupOptionId, AppIconName> = {
    avisos: 'bell',
    rename: 'edit-2',
    leave: 'log-out',
    delete: 'trash-2',
};

export interface GroupOptionsSheetProps {
    visible: boolean;
    target: GroupOptionsTarget;
    onClose: () => void;
    /** La fila tocada: el gancho decide qué hoja abre (o a dónde navega). */
    onSelect: (id: GroupOptionId) => void;
}

function OptionRow({
    id,
    title,
    subtitle,
    danger = false,
    onPress,
}: {
    id: GroupOptionId;
    title: string;
    subtitle: string;
    danger?: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            testID={`group-option-${id}`}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={title}
            className={`min-h-[74px] w-full flex-row items-center gap-3 rounded-[18px] border-[1.5px] px-3 py-2.5 active:bg-hover-control ${
                danger ? 'border-danger-line bg-surface' : 'border-border bg-surface'
            }`}
        >
            <View
                className={`h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${
                    danger ? 'bg-danger-soft' : 'bg-sand'
                }`}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                <AppIcon name={ROW_ICONS[id]} size={19} className={danger ? 'text-danger' : 'text-sand-ink'} />
            </View>
            <View className="min-w-0 flex-1">
                <Text
                    className={`text-[17px] font-sans-bold leading-[1.25] ${danger ? 'text-danger' : 'text-ink'}`}
                >
                    {title}
                </Text>
                <Text className={`mt-0.5 text-[16px] leading-[1.3] ${danger ? 'text-danger-dark' : 'text-ink-2'}`}>
                    {subtitle}
                </Text>
            </View>
            <AppIcon
                name="chevron-right"
                size={18}
                className="shrink-0 text-ink-2"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
        </Pressable>
    );
}

export function GroupOptionsSheet({ visible, target, onClose, onSelect }: GroupOptionsSheetProps) {
    if (!visible) return null;

    const rows = groupOptionRows(target);
    // La de eliminar va separada del resto por una línea (04 · P2, `.gx-sheet-sep`).
    const principales = rows.filter((fila) => !fila.danger);
    const peligrosa = rows.find((fila) => fila.danger);

    return (
        <SheetFrame
            visible={visible}
            title={groupOptionsTitle(target.name)}
            onClose={onClose}
            testID="group-options-sheet"
            withCloseButton
        >
            <View className="mt-3 gap-2">
                {principales.map((fila) => (
                    <OptionRow
                        key={fila.id}
                        id={fila.id}
                        title={fila.title}
                        subtitle={fila.subtitle}
                        onPress={() => onSelect(fila.id)}
                    />
                ))}
            </View>

            {peligrosa ? (
                <View className="mt-3.5 border-t-2 border-border pt-3.5">
                    <OptionRow
                        id={peligrosa.id}
                        title={peligrosa.title}
                        subtitle={peligrosa.subtitle}
                        danger
                        onPress={() => onSelect(peligrosa.id)}
                    />
                </View>
            ) : null}
        </SheetFrame>
    );
}

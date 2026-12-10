import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import {
    GROUP_OPTIONS_COPY,
    deleteSheetBody,
    lastAdminTitle,
    leaveSheetBody,
    leaveSheetTitle,
} from '@/lib/groups/group-options';
import { SheetActions, SheetButton, SheetFrame } from './SheetFrame';

/**
 * Las hojas que abre «Opciones» (T7d · S4, S7, S18): cambiar el nombre, eliminar el grupo, salir
 * (artboard 12, pantalla 11) y la explicación del último administrador (L61).
 *
 * Comparten la forma de `SheetFrame` y no guardan estado: cada una recibe lo que tiene que decir y
 * avisa con `onCancel` / la acción. Quien pide, bloquea y cuenta lo que pasa es el gancho
 * (`useGroupOptions.tsx`), que es el mismo para la ficha y para la pestaña.
 *
 * Las palabras de cambiar el nombre y de eliminar son **las que ya tenía la pestaña**: el
 * propietario pidió la misma hoja, no un texto nuevo, así que los e2e y quien lo conocía leen lo
 * mismo. La de salir es la del artboard 12, y ahí manda el artboard (L61): «Salir del grupo» es el
 * botón **primario** con icono neutro, porque nada se borra.
 */

export interface RenameGroupSheetProps {
    visible: boolean;
    value: string;
    busy: boolean;
    onChange: (value: string) => void;
    onCancel: () => void;
    onSubmit: () => void;
}

export function RenameGroupSheet({ visible, value, busy, onChange, onCancel, onSubmit }: RenameGroupSheetProps) {
    return (
        <SheetFrame
            visible={visible}
            title={GROUP_OPTIONS_COPY.renameSheetTitle}
            onClose={onCancel}
            testID="group-rename-sheet"
        >
            <TextInput
                testID="group-rename-input"
                value={value}
                onChangeText={onChange}
                accessibilityLabel={GROUP_OPTIONS_COPY.renamePlaceholder}
                placeholder={GROUP_OPTIONS_COPY.renamePlaceholder}
                placeholderTextColor="#5C4033"
                autoFocus
                className="mt-4 h-14 w-full rounded-[14px] border-2 border-border-strong bg-surface px-3.5 font-sans-bold text-[17px] text-ink"
                style={{ fontSize: 17 }}
            />

            <SheetActions>
                <SheetButton label={GROUP_OPTIONS_COPY.renameCancel} onPress={onCancel} testID="group-rename-cancel" />
                <SheetButton
                    label={GROUP_OPTIONS_COPY.renameSubmit}
                    onPress={onSubmit}
                    primary
                    disabled={busy}
                    testID="group-rename-submit"
                />
            </SheetActions>
        </SheetFrame>
    );
}

export interface DeleteGroupSheetProps {
    visible: boolean;
    groupName: string;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

export function DeleteGroupSheet({ visible, groupName, busy, onCancel, onConfirm }: DeleteGroupSheetProps) {
    return (
        <SheetFrame
            visible={visible}
            title={GROUP_OPTIONS_COPY.deleteSheetTitle}
            onClose={onCancel}
            testID="group-delete-sheet"
        >
            {/* Una sola frase, como la leía la confirmación de siempre: el nombre va dentro del
                texto y no en un `<Text>` anidado, para que se lea y se copie de una vez. */}
            <Text testID="group-delete-body" className="mt-2.5 text-[17px] leading-[1.4] text-ink-2">
                {deleteSheetBody(groupName)}
            </Text>

            <SheetActions>
                <SheetButton label={GROUP_OPTIONS_COPY.deleteCancel} onPress={onCancel} testID="group-delete-cancel" />
                <SheetButton
                    label={GROUP_OPTIONS_COPY.deleteConfirm}
                    onPress={onConfirm}
                    primary
                    danger
                    disabled={busy}
                    testID="group-delete-confirm"
                />
            </SheetActions>
        </SheetFrame>
    );
}

export interface LeaveGroupSheetProps {
    visible: boolean;
    groupName: string;
    code: string;
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

export function LeaveGroupSheet({ visible, groupName, code, busy, onCancel, onConfirm }: LeaveGroupSheetProps) {
    return (
        <SheetFrame
            visible={visible}
            title={leaveSheetTitle(groupName)}
            onClose={onCancel}
            testID="group-leave-sheet"
            // 12 · pantalla 11: el icono de salir va arriba, en neutro («no destructiva»), no en rojo.
            leading={
                <View
                    className="mt-1 h-14 w-14 items-center justify-center rounded-[18px] bg-sand"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <AppIcon name="log-out" size={26} className="text-sand-ink" />
                </View>
            }
        >
            <Text testID="group-leave-body" className="mt-2.5 text-[17px] leading-[1.45] text-ink-2">
                {leaveSheetBody(code)}
            </Text>
            <Text
                testID="group-leave-note"
                className="mt-2.5 rounded-[12px] bg-surface px-3 py-2.5 text-[16px] font-sans-bold leading-[1.35] text-ink-2"
            >
                {GROUP_OPTIONS_COPY.leaveNote}
            </Text>

            <SheetActions>
                <SheetButton label={GROUP_OPTIONS_COPY.leaveCancel} onPress={onCancel} testID="group-leave-cancel" />
                <SheetButton
                    label={GROUP_OPTIONS_COPY.leaveConfirm}
                    onPress={onConfirm}
                    primary
                    disabled={busy}
                    testID="group-leave-confirm"
                />
            </SheetActions>
        </SheetFrame>
    );
}

export interface LastAdminSheetProps {
    visible: boolean;
    groupName: string;
    onClose: () => void;
}

export function LastAdminSheet({ visible, groupName, onClose }: LastAdminSheetProps) {
    return (
        <SheetFrame
            visible={visible}
            title={lastAdminTitle(groupName)}
            onClose={onClose}
            testID="group-last-admin-sheet"
        >
            <Text className="mt-2.5 text-[17px] leading-[1.45] text-ink-2">
                {GROUP_OPTIONS_COPY.lastAdminBody}
            </Text>

            <SheetActions>
                <SheetButton label={GROUP_OPTIONS_COPY.lastAdminOk} onPress={onClose} primary testID="group-last-admin-ok" />
            </SheetActions>
        </SheetFrame>
    );
}

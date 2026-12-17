import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { SheetActions, SheetButton, SheetFrame } from '../options/SheetFrame';
import { copyInvite, inviteCopies } from '../page/invite';
import { useGroupInvite } from './useGroupInvite';

/**
 * La hoja «Invitar a alguien» de Inicio (02 · pantalla 2b · T10a · S18, S26).
 *
 * Desde Inicio no se sabe a qué grupo invitas, así que se pregunta antes de compartir nada: la
 * leyenda «¿A qué grupo quieres invitar?», tus grupos como opciones grandes con su cuenta de
 * participantes y la marca «Elegido» (texto, no sólo color). Con un solo grupo viene ya marcado;
 * con varios hay que elegir.
 *
 * Reusa las piezas de T7e: «Compartir invitación» abre la hoja común `InviteSheet` con el grupo
 * elegido (que es la que lleva «Copiar enlace», «Copiar código» y «Compartir…»), y «Copiar código»
 * copia el código del grupo elegido con la misma confirmación de siempre.
 */

export interface InviteGroupOption {
    id: string;
    name: string;
    icon?: string | null;
    memberCount: number;
}

export interface InviteGroupPickerSheetProps {
    visible: boolean;
    groups: readonly InviteGroupOption[];
    onClose: () => void;
}

function participantes(count: number): string {
    return `${count} ${count === 1 ? 'participante' : 'participantes'}`;
}

export function InviteGroupPickerSheet({ visible, groups, onClose }: InviteGroupPickerSheetProps) {
    const { open, sheets, notify } = useGroupInvite();
    const [pickedId, setPickedId] = useState<string | null>(null);
    // Un solo grupo viene ya elegido; con varios, lo que se haya tocado (y que siga existiendo).
    const selectedId =
        pickedId && groups.some((grupo) => grupo.id === pickedId)
            ? pickedId
            : groups.length === 1
              ? groups[0].id
              : null;
    const selected = groups.find((grupo) => grupo.id === selectedId) ?? null;

    const compartir = () => {
        if (!selected) return;
        onClose();
        open({ id: selected.id, name: selected.name, code: selected.id });
    };

    const copiarCodigo = async () => {
        if (!selected) return;
        const copias = inviteCopies(selected.id);
        notify(await copyInvite(copias.code));
    };

    return (
        <>
            <SheetFrame
                visible={visible}
                title="Invitar a alguien"
                onClose={onClose}
                testID="invite-group-picker"
                withCloseButton
            >
                <View className="mt-2">
                    <Text
                        testID="invite-group-question"
                        className="text-[17px] font-sans-bold leading-[1.3] text-ink"
                    >
                        ¿A qué grupo quieres invitar?
                    </Text>
                    <Text className="mt-1 text-[15px] leading-[1.35] text-ink-2">
                        Toca cualquier parte de la tarjeta para elegir el grupo
                    </Text>
                </View>

                <View role="radiogroup" aria-label="¿A qué grupo quieres invitar?" className="mt-3 gap-2.5">
                    {groups.map((grupo) => {
                        const elegido = grupo.id === selectedId;

                        return (
                            <Pressable
                                key={grupo.id}
                                testID={`invite-group-option-${grupo.id}`}
                                onPress={() => setPickedId(grupo.id)}
                                role="radio"
                                aria-checked={elegido}
                                accessibilityRole="radio"
                                accessibilityLabel={`${grupo.name}, ${participantes(grupo.memberCount)}`}
                                accessibilityState={{ checked: elegido }}
                                className={`min-h-[56px] flex-row items-center gap-3 rounded-[16px] border-2 px-3 py-2 active:opacity-90 ${
                                    elegido
                                        ? 'border-primary bg-primary-soft'
                                        : 'border-border-strong bg-surface-container-lowest'
                                }`}
                            >
                                <View className="h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border border-border bg-surface">
                                    {grupo.icon ? (
                                        <Text className="text-[22px] leading-[26px]">{grupo.icon}</Text>
                                    ) : (
                                        <AppIcon name="users" size={20} className="text-ink" />
                                    )}
                                </View>
                                <View className="min-w-0 flex-1">
                                    <Text className="text-[17px] font-display-extrabold leading-[1.25] text-ink">
                                        {grupo.name}
                                    </Text>
                                    <Text className="text-[15px] leading-[1.3] text-ink-2">
                                        {participantes(grupo.memberCount)}
                                    </Text>
                                </View>
                                {elegido ? (
                                    <View className="flex-row items-center gap-1">
                                        <AppIcon name="check" size={18} className="text-primary-dark" />
                                        <Text className="text-[15px] font-sans-bold text-primary-dark">Elegido</Text>
                                    </View>
                                ) : null}
                            </Pressable>
                        );
                    })}
                </View>

                {selected ? (
                    <Text className="mt-3 text-[15px] leading-[1.4] text-ink-2">
                        Le enviaremos un enlace para unirse a <Text className="font-sans-bold text-ink">{selected.name}</Text>.
                        Si ya usa la app, también puede escribir el código{' '}
                        <Text className="font-sans-bold text-ink">{selected.id}</Text> en «Personas».
                    </Text>
                ) : null}

                <SheetActions>
                    <SheetButton
                        label="Compartir invitación"
                        primary
                        testID="invite-group-share"
                        onPress={compartir}
                        disabled={!selected}
                    />
                    <SheetButton
                        label="Copiar código"
                        testID="invite-group-copy-code"
                        onPress={() => void copiarCodigo()}
                        disabled={!selected}
                    />
                </SheetActions>
            </SheetFrame>
            {sheets}
        </>
    );
}

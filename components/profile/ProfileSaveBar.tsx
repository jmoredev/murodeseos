import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SAVE_COPY } from '@/lib/profile/copy';

/**
 * La barra de guardado de un apartado (10 · P1/P2 · `.pr-save`): el mensaje que dice qué se guarda
 * —o qué ha pasado— y el botón, fijos sobre el final del contenido.
 *
 * Los estados cambian el texto, nunca la forma: los del artboard —en reposo, nombre inválido, sin
 * conexión y guardado— más dos que el artboard no dibuja y que sí pueden pasar (fecha a medias y
 * fila sin leer), con la misma forma y la misma clase de aviso:
 *
 * - **en reposo**: «Se guarda solo este apartado.»;
 * - **nombre inválido**: «Corrige tu nombre para poder guardar.» y el botón deshabilitado;
 * - **fecha a medias**: «Completa la fecha para poder guardar.» y el botón deshabilitado;
 * - **sin cargar**: «Reintenta la carga para poder guardar.» y el botón deshabilitado, porque sin la
 *   fila leída no hay nada con lo que comparar lo escrito;
 * - **sin conexión**: «Sin conexión. Puedes reintentarlo sin volver a escribirlo.» y «Reintentar»;
 * - **guardado**: «La fila del índice ya lo dice.».
 *
 * El estado lo decide la pantalla; aquí sólo se pinta. El botón es el mismo `PrimaryButton` de la
 * app (relleno plano `--primary`, 44 px) para que un apartado no invente su propio botón.
 */

export type SaveBarState = 'idle' | 'saved' | 'name-error' | 'date-error' | 'load-error' | 'offline';

/** Estados en los que el formulario todavía no se puede guardar. */
function bloqueado(state: SaveBarState): boolean {
    return state === 'name-error' || state === 'date-error' || state === 'load-error';
}

export interface ProfileSaveBarProps {
    state: SaveBarState;
    saving: boolean;
    onPress: () => void;
    testID: string;
}

export function ProfileSaveBar({ state, saving, onPress, testID }: ProfileSaveBarProps) {
    const esFallo = bloqueado(state) || state === 'offline';
    const mensaje =
        state === 'saved'
            ? SAVE_COPY.saved
            : state === 'name-error'
              ? SAVE_COPY.nameFix
              : state === 'date-error'
                ? SAVE_COPY.dateFix
                : state === 'load-error'
                  ? SAVE_COPY.loadFix
                  : state === 'offline'
                    ? SAVE_COPY.offline
                    : SAVE_COPY.idle;
    const etiqueta = state === 'offline' ? SAVE_COPY.retry : SAVE_COPY.save;
    const deshabilitado = saving || bloqueado(state);

    return (
        <View className="absolute inset-x-0 bottom-0 z-10 border-t border-border bg-surface px-4 pb-6 pt-2.5 shadow-sh-bar">
            <View className="mb-1.5 flex-row items-center gap-[7px]">
                <AppIcon
                    name={esFallo ? 'alert-triangle' : 'info'}
                    size={18}
                    className={esFallo ? 'text-danger' : 'text-ink-2'}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
                <Text
                    testID={`${testID}-msg`}
                    role={esFallo ? 'alert' : undefined}
                    className={`flex-1 text-[16px] font-sans-bold leading-[1.3] ${
                        esFallo ? 'text-danger-dark' : 'text-ink-2'
                    }`}
                >
                    {mensaje}
                </Text>
            </View>

            <PrimaryButton
                onPress={onPress}
                disabled={deshabilitado}
                accessibilityLabel={etiqueta}
                testID={testID}
                className="rounded-[14px]"
            >
                <Text className="text-[17px] font-sans-bold text-on-primary">{etiqueta}</Text>
            </PrimaryButton>
        </View>
    );
}

/** El botón de guardar del panel de escritorio: mismo texto y mismo alto mínimo de 44 px. */
export function ProfilePanelSaveButton({
    state,
    saving,
    onPress,
    testID,
}: ProfileSaveBarProps) {
    const etiqueta = state === 'offline' ? SAVE_COPY.retry : SAVE_COPY.save;
    const deshabilitado = saving || bloqueado(state);

    return (
        <Pressable
            onPress={onPress}
            disabled={deshabilitado}
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
            accessibilityState={{ disabled: deshabilitado }}
            testID={testID}
            className={`min-h-[44px] justify-center rounded-full bg-primary px-[18px] py-2.5 active:opacity-90 ${
                deshabilitado ? 'opacity-50' : ''
            }`}
        >
            <Text className="text-[17px] font-sans-bold text-on-primary">{etiqueta}</Text>
        </Pressable>
    );
}

import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { GROUP_PAGE_COPY, inviteCodeLabel } from './copy';
import { copyText, inviteLink } from './invite';

/**
 * La tarjeta «Invita a alguien» de escritorio (04 · D · T7b · S18).
 *
 * Es lo que el artboard dibuja en la columna derecha: el título, la frase que explica que quien no
 * tenga cuenta entra igual, el código del grupo en un campo **de sólo lectura** («K7P2QX»), y los
 * dos botones que ya saben hacer lo que prometen —«Copiar enlace» copia el enlace de invitación de
 * siempre (`/groups/join?code=…`) y «Copiar código» copia el código—, con la confirmación en el
 * brindis de la app.
 *
 * **Lo que no es**: la hoja «Invita a alguien» común con la pestaña (T7e). Por eso no hay hoja, ni
 * botón de compartir nativo, ni campo de código que se pueda escribir: la acción «Invitar a
 * alguien» de la cabecera sigue llamando a `shareGroup`, como hoy, hasta que T7e traiga la hoja.
 *
 * Con `demo` (el grupo de ejemplo del tour) los dos botones están y **no reparten nada**: ese grupo
 * no existe en la base de datos y su código no sirve para entrar, la misma regla que la tarjeta de
 * «Personas» con el grupo de bienvenida.
 */

export interface InviteCardProps {
    groupName: string;
    code: string;
    /** El aviso de copiado (o del fallo) lo pinta la pantalla, que es quien tiene el brindis. */
    onCopied: (message: string) => void;
    /** El grupo de ejemplo del tour: se enseña la tarjeta y no se copia nada. */
    demo?: boolean;
}

export function InviteCard({ groupName, code, onCopied, demo = false }: InviteCardProps) {
    const copiar = async (texto: string, mensaje: string) => {
        if (demo) return;

        onCopied((await copyText(texto)) ? mensaje : GROUP_PAGE_COPY.copyFailed);
    };

    return (
        <View testID="grupo-invita" className="rounded-[20px] border border-border bg-surface-container-lowest p-[18px] shadow-sh-1">
            <Text
                accessibilityRole="header"
                className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
            >
                {GROUP_PAGE_COPY.inviteCardTitle}
            </Text>
            <Text className="mt-1.5 text-[17px] font-sans leading-[1.4] text-ink-2">
                {GROUP_PAGE_COPY.inviteCardBody}
            </Text>

            <Text className="mt-3.5 text-[16px] font-sans-bold leading-[1.3] text-ink">
                {inviteCodeLabel(groupName)}
            </Text>
            <TextInput
                testID="grupo-codigo"
                accessibilityLabel={inviteCodeLabel(groupName)}
                value={code}
                editable={false}
                selectTextOnFocus
                autoCapitalize="characters"
                className="mt-1.5 min-h-[52px] rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3 py-3 text-[17px] font-sans-bold tracking-[0.08em] text-ink"
            />

            <View className="mt-3 gap-2.5">
                <Pressable
                    onPress={() => void copiar(inviteLink(code), GROUP_PAGE_COPY.linkCopied)}
                    disabled={demo}
                    accessibilityRole="button"
                    accessibilityLabel={GROUP_PAGE_COPY.copyLink}
                    accessibilityState={{ disabled: demo }}
                    testID="grupo-copiar-enlace"
                    className={`min-h-[48px] flex-row items-center justify-center gap-2 rounded-full bg-primary-soft px-5 py-2.5 active:opacity-90 ${
                        demo ? 'opacity-50' : ''
                    }`}
                >
                    <AppIcon
                        name="link"
                        size={20}
                        className="text-primary-dark"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                    <Text className="text-[17px] font-sans-bold text-primary-dark">
                        {GROUP_PAGE_COPY.copyLink}
                    </Text>
                </Pressable>

                <Pressable
                    onPress={() => void copiar(code, GROUP_PAGE_COPY.codeCopied)}
                    disabled={demo}
                    accessibilityRole="button"
                    accessibilityLabel={GROUP_PAGE_COPY.copyCode}
                    accessibilityState={{ disabled: demo }}
                    testID="grupo-copiar-codigo"
                    className={`min-h-[48px] flex-row items-center justify-center gap-2 rounded-full border-2 border-border-strong bg-surface-container-lowest px-5 py-2.5 active:opacity-90 ${
                        demo ? 'opacity-50' : ''
                    }`}
                >
                    <AppIcon
                        name="copy"
                        size={20}
                        className="text-ink"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                    <Text className="text-[17px] font-sans-bold text-ink">{GROUP_PAGE_COPY.copyCode}</Text>
                </Pressable>
            </View>
        </View>
    );
}

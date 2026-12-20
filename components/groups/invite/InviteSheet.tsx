import React from 'react';
import { Text, TextInput } from 'react-native';
import { canShareNatively } from '@/lib/groups/group-invite';
import { buildInviteLink } from '@/lib/groups/invite-link';
import { readInviteTag } from '@/lib/groups/invite-tag';
import { shareGroup } from '@/lib/group-utils';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { GROUP_PAGE_COPY, inviteCodeLabel } from '@/components/groups/page/copy';
import {
    copyInvite,
    inviteCopies,
    type InviteCopy,
} from '@/components/groups/page/invite';
import { SheetActions, SheetButton, SheetFrame } from '../options/SheetFrame';

/**
 * La hoja «Invita a alguien» (04 · D y la pestaña, T7e · S4, S7, S18).
 *
 * Es la **misma** hoja en la ficha y en la pestaña (S18: «hoja común con la pestaña»), y no
 * pregunta a qué grupo invitas: quien la abre ya lo sabe (04 · nota 4: «no pregunta nada y abre
 * directamente el enlace y el código»). Dice lo que dice la tarjeta de escritorio del artboard
 * —título, frase, «Código de «Familia Martín»», el código en un campo de sólo lectura y los dos
 * botones—, sólo que con la forma de las hojas de T7d (`SheetFrame`): hoja en el móvil, diálogo de
 * 520 px en escritorio, y se cierra con la ✕, tocando el velo, con el gesto de atrás y con Escape.
 *
 * Las dos acciones del artboard son literales: «Copiar enlace» deja el enlace de invitación de
 * siempre (`/groups/join?code=…`) y «Copiar código» el código, que es lo que se escribe en
 * «Personas › Unirme con un código» (02 · nota 5). Y desde L64 se les suma un tercero,
 * **«Compartir…»**, que abre el compartir del sistema: aparece **sólo en el móvil y donde el
 * dispositivo lo permita** (`canShareNatively`, la misma respuesta para la ficha y la pestaña) y
 * en escritorio no existe, porque allí invitar es la tarjeta «Invita a alguien» del artboard
 * (S18). Cerrar la hoja del sistema no es un error y no dice nada; un fallo de verdad se cuenta
 * con un brindis.
 *
 * Lo que se copia y lo que se dice vive en `components/groups/page/invite.ts`: la tarjeta de
 * escritorio y esta hoja comparten la misma invitación, así que no hay dos listas de palabras que
 * se puedan separar. La confirmación la pinta quien monta la hoja (`onCopied`), que es quien tiene
 * el brindis, y un compartir que falla tiene el suyo (`onShareFailed`): una copia y un fallo no se
 * cuentan con el mismo canal (R2-001). La hoja **no se cierra** al copiar ni al compartir: los
 * otros botones quedan a un toque y, al volver de la hoja del sistema, sigues donde estabas.
 */

/** El grupo al que invita la hoja: lo que ya sabía quien la abrió. */
export interface GroupInvite {
    id: string;
    name: string;
    /** El código del grupo (es su id): lo que se copia y lo que vuelve a entrar sin enlace. */
    code: string;
}

export interface InviteSheetProps {
    visible: boolean;
    target: GroupInvite;
    onClose: () => void;
    /**
     * La confirmación de una copia (R2-001): la de «Copiar enlace» / «Copiar código», o la de un
     * «Compartir…» que cayó al portapapeles (R2-002). El brindis lo pinta quien monta la hoja.
     */
    onCopied: (message: string) => void;
    /**
     * El aviso de un compartir que **falló** (R2-001): uno más de los brindis de quien monta la
     * hoja, pero separado de `onCopied` para que un fallo nunca se cuente como una copia.
     */
    onShareFailed: (message: string) => void;
}

export function InviteSheet({ visible, target, onClose, onCopied, onShareFailed }: InviteSheetProps) {
    const isDesktop = useIsDesktop();
    const copias = inviteCopies(target.code);
    const etiqueta = inviteCodeLabel(target.name);
    // El tercer botón (L64): ni en escritorio —allí invitar es la tarjeta— ni donde el navegador no
    // sabe compartir. Es la misma decisión para la ficha y para la pestaña.
    const puedeCompartir = !isDesktop && canShareNatively();

    const copiar = async (accion: InviteCopy) => {
        onCopied(await copyInvite(accion));
    };

    // El enlace de esta hoja lleva `de=<invite_tag>` de tu membresía si se puede leer; si no,
    // sale el enlace de siempre y copiar/compartir no se bloquean (T10b2 · L117).
    const copiarEnlace = async () => {
        const tag = await readInviteTag(target.code);
        await copiar({
            text: buildInviteLink(target.code, tag),
            done: GROUP_PAGE_COPY.linkCopied,
        });
    };

    const compartir = async () => {
        const tag = await readInviteTag(target.code);
        const salida = await shareGroup(target.name, target.code, tag);

        // Copiar no es compartir (R2-001, R2-002): cada uno tiene su aviso, y el que no habla
        // —compartido o cancelado— no dice nada.
        if (salida === 'copied') onCopied(GROUP_PAGE_COPY.linkCopied);
        else if (salida === 'failed') onShareFailed(GROUP_PAGE_COPY.shareFailed);
    };

    return (
        <SheetFrame
            visible={visible}
            title={GROUP_PAGE_COPY.inviteCardTitle}
            onClose={onClose}
            testID="group-invite-sheet"
            withCloseButton
        >
            <Text className="mt-2 text-[17px] font-sans leading-[1.4] text-ink-2">
                {GROUP_PAGE_COPY.inviteCardBody}
            </Text>

            <Text className="mt-3.5 text-[16px] font-sans-bold leading-[1.3] text-ink">{etiqueta}</Text>
            <TextInput
                testID="group-invite-code"
                accessibilityLabel={etiqueta}
                value={target.code}
                editable={false}
                selectTextOnFocus
                autoCapitalize="characters"
                className="mt-1.5 min-h-[52px] rounded-[14px] border-2 border-border-control bg-surface-container-lowest px-3 py-3 text-[17px] font-sans-bold tracking-[0.08em] text-ink"
            />

            {/* Los dos botones del artboard, en su orden: primero el enlace (la acción principal de
                la hoja) y después el código, que es lo que se escribe a mano ya dentro de la app. */}
            <SheetActions>
                <SheetButton
                    label={GROUP_PAGE_COPY.copyLink}
                    primary
                    testID="group-invite-copy-link"
                    onPress={() => void copiarEnlace()}
                />
                <SheetButton
                    label={GROUP_PAGE_COPY.copyCode}
                    testID="group-invite-copy-code"
                    onPress={() => void copiar(copias.code)}
                />
                {/* El tercero, sólo en el móvil y donde el dispositivo sepa compartir (L64). Va
                    después de las dos copias del artboard, que no se tocan. */}
                {puedeCompartir ? (
                    <SheetButton
                        label={GROUP_PAGE_COPY.share}
                        testID="group-invite-share"
                        onPress={() => void compartir()}
                    />
                ) : null}
            </SheetActions>
        </SheetFrame>
    );
}

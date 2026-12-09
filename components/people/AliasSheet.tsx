import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { emojiInCircle } from '@/lib/circle-glyph-styles';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useIsDesktop } from '@/lib/use-is-desktop';
import type { PersonCelebration } from '@/lib/people/personas';
import {
    ALIAS_LABEL,
    ALIAS_REMOVE,
    ALIAS_REMOVE_ERROR,
    ALIAS_SAVE,
    ALIAS_SAVE_ERROR,
    ALIAS_SHEET_SUBTITLE,
    aliasFailureMessage,
    aliasGroupsNote,
    aliasHint,
    aliasSheetTitle,
    aliasWhoMetaLine,
    avatarTextual,
    esFotoDeAvatar,
    normalizarAlias,
    puedeGuardarAlias,
} from '@/lib/people/alias';

/**
 * La hoja «Alias de X» (07 · P7, T6c · S4, S7, S17).
 *
 * Es la forma que eligió el propietario (S17): el alias de persona se edita **desde su ficha**
 * (`/wishlist/[id]`), con un botón «Editar alias» que abre esta hoja. Es el mismo patrón de
 * `components/people/JoinGroupSheet.tsx` y de `components/wishlist/ReserveConfirmSheet.tsx`: hoja con
 * asa en móvil, diálogo en escritorio, `useBackToClose` para el gesto de atrás, Escape en web y ✕.
 *
 * Lo que pinta es P7 tal cual: el título con el nombre **público** de la persona, el subtítulo, el
 * bloque de quién es, «¿Cómo la llamas tú?», el campo con el alias guardado, la pista de que sólo lo
 * ves tú, la nota de que los grupos no tienen alias y los dos botones. El alias es privado y por
 * persona (`user_aliases`, `lib/aliases.ts`): la hoja **no** escribe, recibe `onSave` / `onRemove`.
 *
 * Reglas propias (el artboard no las dibuja; el propietario puede cambiarlas):
 *
 * - **El campo vacío o de sólo espacios no guarda nada**: lo que se envía va recortado, y para
 *   dejarlo sin alias está «Quitar el alias», que llama a `setUserAlias(id, '')`.
 * - **«Quitar el alias» no se ofrece si no hay alias que quitar** (el botón se apaga).
 * - **Un fallo se dice sin cerrar la hoja**: se lee el aviso y lo escrito sigue ahí. Nunca se pinta
 *   el nombre nuevo de algo que no se guardó.
 * - **Un resultado tardío no cae en otra hoja**: si se cierra con el guardado en vuelo y se vuelve a
 *   abrir, la respuesta de aquel intento no pinta su aviso ni su cierre en la nueva (R3-004, la
 *   misma lección de T6b). El dato sí se guarda: el nombre de la ficha lo aplica quien la abrió.
 */
export interface AliasSheetProps {
    visible: boolean;
    onClose: () => void;
    /** El nombre **público** de la persona: el título, la pista y el bloque de quién es. */
    publicName: string;
    /** Su avatar, si lo tiene: el bloque de quién es lo pinta en un círculo (foto si es una URL, si no su glifo). */
    avatar?: string | null;
    /** Los grupos que tenéis en común, para la nota de P7 y la línea de quién es. */
    groups?: readonly { id: string; name: string }[];
    /** La fecha que se acerca, ya resuelta (`nearestCelebration`), para esa misma línea. */
    celebration?: PersonCelebration | null;
    /** El alias guardado, si lo hay: es lo que el campo trae escrito. */
    alias: string | null;
    /** Guarda el alias **ya recortado**. Lanza si no se pudo guardar. */
    onSave: (alias: string) => Promise<void>;
    /** Quita el alias. Lanza si no se pudo quitar. */
    onRemove: () => Promise<void>;
}

export function AliasSheet({
    visible,
    onClose,
    publicName,
    avatar,
    groups,
    celebration = null,
    alias,
    onSave,
    onRemove,
}: AliasSheetProps) {
    const isDesktop = useIsDesktop();
    const [valor, setValor] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [quitando, setQuitando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    /**
     * Cuántas veces se ha abierto o cerrado la hoja. Un guardado guarda el valor con el que salió y,
     * si al volver ya no es el mismo, su resultado es de una hoja que ya no está.
     */
    const apertura = useRef(0);
    /** Un envío en vuelo: dos toques seguidos no son dos escrituras. */
    const enVuelo = useRef(false);

    useBackToClose(visible, onClose);

    useEffect(() => {
        apertura.current += 1;
    }, [visible]);

    // La hoja se reinicia **al abrirse**, no en cada cambio del alias: un resultado tardío de la
    // ficha no puede borrar lo que estás escribiendo en la hoja reabierta (R4-ALIAS-STALE).
    const campoDeLaApertura = useRef(-1);
    useEffect(() => {
        if (!visible || campoDeLaApertura.current === apertura.current) return;

        campoDeLaApertura.current = apertura.current;
        setValor(normalizarAlias(alias ?? ''));
        setGuardando(false);
        setQuitando(false);
        setError(null);
        enVuelo.current = false;
    }, [visible, alias]);

    useEffect(() => {
        if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;

        const alPulsar = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', alPulsar);

        return () => window.removeEventListener('keydown', alPulsar);
    }, [visible, onClose]);

    const aliasGuardado = normalizarAlias(alias ?? '');
    const puedeGuardar = puedeGuardarAlias(valor) && !guardando && !quitando;
    const puedeQuitar = aliasGuardado !== '' && !guardando && !quitando;

    const guardar = useCallback(async () => {
        const limpio = normalizarAlias(valor);
        if (!limpio || enVuelo.current) return;

        const mia = apertura.current;
        const sigueAbierta = () => mia === apertura.current;

        enVuelo.current = true;
        setGuardando(true);
        setError(null);

        try {
            await onSave(limpio);
            if (sigueAbierta()) onClose();
        } catch (fallo) {
            if (!sigueAbierta()) return;
            setError(aliasFailureMessage(fallo, ALIAS_SAVE_ERROR));
        } finally {
            // Un resultado de otra apertura no suelta el candado ni el spinner de la nueva (R4-ALIAS-STALE).
            if (sigueAbierta()) {
                enVuelo.current = false;
                setGuardando(false);
            }
        }
    }, [valor, onSave, onClose]);

    const quitar = useCallback(async () => {
        if (!puedeQuitar || enVuelo.current) return;

        const mia = apertura.current;
        const sigueAbierta = () => mia === apertura.current;

        enVuelo.current = true;
        setQuitando(true);
        setError(null);

        try {
            await onRemove();
            if (sigueAbierta()) onClose();
        } catch (fallo) {
            if (!sigueAbierta()) return;
            setError(aliasFailureMessage(fallo, ALIAS_REMOVE_ERROR));
        } finally {
            if (sigueAbierta()) {
                enVuelo.current = false;
                setQuitando(false);
            }
        }
    }, [puedeQuitar, onRemove, onClose]);

    if (!visible) return null;

    const titulo = aliasSheetTitle(publicName);
    const meta = aliasWhoMetaLine(groups, celebration);
    const nota = aliasGroupsNote(groups?.[0]?.name);
    /** La foto, sólo si el avatar guardado es una dirección: un emoji sigue siendo un emoji. */
    const avatarFoto = (avatar ?? '').trim();
    const avatarConFoto = esFotoDeAvatar(avatar);
    const avatarTexto = avatarTextual(avatar, publicName);

    return (
        <Modal
            visible={visible}
            animationType={isDesktop ? 'fade' : 'slide'}
            transparent
            onRequestClose={onClose}
            testID="alias-sheet-modal"
        >
            <View className={isDesktop ? 'flex-1 items-center justify-center bg-ink/30 px-4' : 'flex-1 justify-end bg-ink/[0.52]'}>
                {/* El velo cierra también en móvil (R3-005), como el de `AvatarSheet` y `ConfirmModal`.
                    En escritorio conserva su nombre de siempre («Cerrar», por eso el ✕ se busca dentro
                    de la hoja); en móvil va oculto al lector de pantalla, que ya tiene el ✕. */}
                <Pressable
                    testID="alias-sheet-backdrop"
                    className="absolute inset-0"
                    onPress={onClose}
                    accessibilityLabel={isDesktop ? 'Cerrar' : undefined}
                    accessibilityRole={isDesktop ? 'button' : undefined}
                    aria-hidden={isDesktop ? undefined : true}
                    accessible={isDesktop ? undefined : false}
                    importantForAccessibility={isDesktop ? 'auto' : 'no'}
                />

                <View
                    testID="alias-sheet"
                    aria-label={titulo}
                    role="dialog"
                    aria-modal
                    className={
                        isDesktop
                            ? 'relative z-10 w-full max-w-[520px] rounded-3xl bg-surface-container-lowest p-6 shadow-sh-dialog'
                            : 'relative z-10 w-full rounded-t-[28px] bg-surface-container-lowest px-5 pt-2.5 shadow-sh-sheet'
                    }
                    style={
                        isDesktop
                            ? undefined
                            : ({
                                  paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom))',
                              } as never)
                    }
                >
                    {isDesktop ? null : (
                        <View
                            testID="alias-sheet-handle"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            className="mx-auto mb-2.5 h-[5px] w-11 rounded-full bg-border-strong"
                        />
                    )}

                    <View className="flex-row items-start justify-between gap-3">
                        <View className="min-w-0 flex-1">
                            <Text
                                testID="alias-sheet-title"
                                accessibilityRole="header"
                                className="pt-1.5 text-[22px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                            >
                                {titulo}
                            </Text>
                            <Text className="mt-1 text-[17px] leading-[1.35] text-ink-2">{ALIAS_SHEET_SUBTITLE}</Text>
                        </View>
                        <Pressable
                            onPress={onClose}
                            accessibilityRole="button"
                            accessibilityLabel="Cerrar"
                            className="h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-border-strong bg-surface active:bg-hover-control"
                        >
                            <AppIcon name="x" size={22} className="text-ink" accessibilityElementsHidden importantForAccessibility="no" />
                        </Pressable>
                    </View>

                    <View
                        testID="alias-sheet-person"
                        className="mt-3 flex-row items-center gap-3 rounded-[16px] border border-border bg-bg px-3 py-2.5"
                    >
                        <View
                            testID="alias-avatar"
                            className="h-[46px] w-[46px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-container-low"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                        >
                            {avatarConFoto ? (
                                <Image
                                    source={{ uri: avatarFoto }}
                                    className="h-full w-full"
                                    resizeMode="cover"
                                />
                            ) : (
                                <Text className="text-[23px] leading-[27px]" style={emojiInCircle(23)}>
                                    {avatarTexto}
                                </Text>
                            )}
                        </View>
                        <View className="min-w-0 flex-1">
                            <Text testID="alias-who-name" className="text-[18px] font-display-extrabold leading-[1.25] text-ink">
                                {publicName}
                            </Text>
                            {meta ? (
                                <Text testID="alias-who-meta" className="text-[16px] leading-[1.3] text-ink-2">
                                    {meta}
                                </Text>
                            ) : null}
                        </View>
                    </View>

                    <Text className="mt-3.5 text-[17px] font-sans-bold leading-[1.25] text-ink">{ALIAS_LABEL}</Text>
                    <TextInput
                        testID="alias-input"
                        value={valor}
                        onChangeText={(siguiente) => {
                            setValor(siguiente);
                            setError(null);
                        }}
                        autoComplete="off"
                        autoCorrect={false}
                        aria-label={ALIAS_LABEL}
                        className="mt-1.5 h-14 w-full rounded-[14px] border-2 border-border-strong bg-surface px-3.5 font-sans text-[17px] font-sans-bold text-ink"
                        style={{ fontSize: 17 }}
                    />

                    <Text testID="alias-hint" className="mt-2.5 text-[16px] leading-[1.4] text-ink-2">
                        {aliasHint(publicName)}
                    </Text>

                    <View
                        testID="alias-note"
                        className="mt-3.5 flex-row items-start gap-2.5 rounded-[14px] border border-border-strong bg-sand px-3 py-2.5"
                    >
                        <AppIcon
                            name="info"
                            size={20}
                            className="mt-0.5 shrink-0 text-[#7A4A2A]"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="min-w-0 flex-1 text-[16px] leading-[1.35] text-ink">{nota}</Text>
                    </View>

                    {error ? (
                        <View
                            testID="alias-sheet-error"
                            role="alert"
                            className="mt-3 flex-row items-start gap-2.5 rounded-[14px] border-[1.5px] border-danger-line bg-danger-soft px-3 py-2.5"
                        >
                            <AppIcon
                                name="info"
                                size={20}
                                className="mt-0.5 shrink-0 text-danger"
                                accessibilityElementsHidden
                                importantForAccessibility="no"
                            />
                            <Text className="min-w-0 flex-1 text-[17px] leading-[1.35] text-danger-dark">{error}</Text>
                        </View>
                    ) : null}

                    <View className="mt-4 gap-2.5">
                        <PrimaryButton
                            onPress={() => void guardar()}
                            disabled={!puedeGuardar}
                            accessibilityLabel={ALIAS_SAVE}
                            className={`w-full ${puedeGuardar ? '' : 'opacity-60'}`}
                            textClassName="text-on-primary font-sans-bold text-[17px]"
                        >
                            {guardando ? <ActivityIndicator color="#FFFFFF" /> : ALIAS_SAVE}
                        </PrimaryButton>
                        <Pressable
                            onPress={() => void quitar()}
                            disabled={!puedeQuitar}
                            accessibilityRole="button"
                            accessibilityLabel={ALIAS_REMOVE}
                            accessibilityState={{ disabled: !puedeQuitar }}
                            className={`min-h-[52px] w-full items-center justify-center rounded-full border-2 border-border-strong bg-surface px-5 py-2.5 active:bg-hover-control ${
                                puedeQuitar ? '' : 'opacity-50'
                            }`}
                        >
                            {quitando ? (
                                <ActivityIndicator color="#5C4033" />
                            ) : (
                                <Text className="text-[17px] font-sans-bold text-ink">{ALIAS_REMOVE}</Text>
                            )}
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

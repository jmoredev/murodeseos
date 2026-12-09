import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useIsDesktop } from '@/lib/use-is-desktop';
import type { GroupMemberLine } from '@/lib/people/personas';
import {
    CLIPBOARD_UNAVAILABLE,
    CLIPBOARD_WITHOUT_CODE,
    JOIN_CODE_HINT,
    JOIN_CODE_LABEL,
    JOIN_CODE_PLACEHOLDER,
    JOIN_CODES_NOTE,
    JOIN_ERROR_BODY,
    JOIN_ERROR_TITLE,
    JOIN_LINK_NOTE,
    JOIN_PASTE,
    JOIN_SHEET_SUBTITLE,
    JOIN_SHEET_TITLE,
    JOIN_SUBMIT,
    MAX_CODE_LENGTH,
    alreadyMemberLine,
    alreadyMemberTitle,
    extractCodeFromText,
    isJoinableCode,
    isUnknownGroupCodeError,
    joinFailureMessage,
    membersListLabel,
    normalizeGroupCode,
} from '@/lib/people/join';

/**
 * La hoja «Unirme con un código» (07 · P4–P6, T6b · S4, S7, S17).
 *
 * Es la forma que eligió el propietario (S17): la acción de la pestaña abre esta hoja en vez de
 * llevar a `/groups/join`. La ruta de siempre **no se toca**: es la que abren los enlaces de
 * invitación (`/groups/join?code=…`) y sigue funcionando igual (S7).
 *
 * Tres estados, los tres del artboard, y en el mismo sitio:
 *
 * - **P4, el formulario**: título, subtítulo, «Código del grupo», «Ej.: K7P2QX», la pista de los 6
 *   caracteres, «Unirme al grupo», «Pegar el código» y la nota del enlace de invitación. El botón no
 *   se puede pulsar hasta tener un código de 6 caracteres: el campo vacío no manda nada.
 * - **P5, el código que no existe**: «Ese código no existe» con su explicación y, en el sitio de la
 *   nota del enlace, la de O/I/L. Sólo para ese fallo: un error de red dice lo que pasó, sin mandar a
 *   revisar un código que estaba bien.
 * - **P6, ya estás dentro**: «Ya estás en «X»», el subtítulo con la cuenta, las personas del grupo
 *   con sus deseos y su fecha, y «Ver el grupo» / «Seguir en Personas». Es lo que se ve al entrar de
 *   verdad y también cuando ya eras miembro.
 *
 * La hoja **no sabe unir**: recibe `onSubmit` (la pestaña es quien habla con `joinGroup`) y cuenta lo
 * que le devuelven. Se cierra con su ✕, con el velo, con el gesto de atrás (`useBackToClose`, la
 * misma capa de modales que el detalle de un deseo) y con Escape en web.
 *
 * «Pegar el código» lee el portapapeles y entiende lo que la gente copia: el código a secas o un
 * enlace `…/groups/join?code=…`. Si el navegador no deja leerlo, o lo copiado no es un código, lo
 * dice y deja el campo como estaba: nunca escribe basura ni se queda mudo.
 */

/** Lo que la hoja recibe cuando el alta ha ido bien. */
export interface JoinedGroup {
    id: string;
    name: string;
    members: readonly GroupMemberLine[];
    /**
     * Cuántas personas hay contándote: el subtítulo de P6 las dice en palabras. `null` cuando el alta
     * fue bien pero sus personas no se pudieron leer: P6 confirma sin recuento ni lista.
     */
    memberCount: number | null;
}

export interface JoinGroupSheetProps {
    visible: boolean;
    onClose: () => void;
    /**
     * Intenta unirse con ese código (ya normalizado). Devuelve el grupo si ha entrado —o si ya
     * estaba dentro— y lanza si no. La hoja no llama a `joinGroup`: eso es de la pestaña.
     */
    onSubmit: (code: string) => Promise<JoinedGroup>;
    /** Código con el que se abre (el de la tarjeta de escritorio, o vacío). */
    initialCode?: string;
    /** «Ver el grupo» de P6: abre la ficha del grupo que se acaba de encontrar. */
    onVerGrupo: (groupId: string) => void;
    /** «Seguir en Personas» de P6: cierra la hoja y deja la vista «Personas». */
    onSeguir?: () => void;
    /**
     * La tarjeta de escritorio (D1) ya tiene el código escrito y su botón: al abrirse, la hoja lo
     * manda sin pedir un segundo toque. Es la misma llamada y el mismo sitio para el resultado.
     */
    submitOnOpen?: boolean;
}

export function JoinGroupSheet({
    visible,
    onClose,
    onSubmit,
    initialCode = '',
    onVerGrupo,
    onSeguir,
    submitOnOpen = false,
}: JoinGroupSheetProps) {
    const isDesktop = useIsDesktop();
    const [code, setCode] = useState(initialCode);
    const [joining, setJoining] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [unknownCode, setUnknownCode] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [joined, setJoined] = useState<JoinedGroup | null>(null);
    /** El código ya se ha mandado al abrir: no se repite en cada render. */
    const enviadoAlAbrir = useRef(false);
    /**
     * Cuántas veces se ha abierto o cerrado la hoja. Un alta guarda el valor con el que salió y, si al
     * volver ya no es el mismo, su resultado es de una hoja que ya no está: no se pinta en la nueva.
     */
    const apertura = useRef(0);

    useBackToClose(visible, onClose);

    // Cada vez que se abre, la hoja empieza donde toca: el código que le pasen (el de la tarjeta de
    // escritorio) o el campo vacío, sin errores ni confirmaciones de la vez anterior.
    useEffect(() => {
        apertura.current += 1;
    }, [visible]);

    useEffect(() => {
        if (!visible) return;

        setCode(normalizeGroupCode(initialCode));
        setJoining(false);
        setError(null);
        setUnknownCode(false);
        setNotice(null);
        setJoined(null);
        enviadoAlAbrir.current = false;
    }, [visible, initialCode]);

    useEffect(() => {
        if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;

        const alPulsar = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', alPulsar);

        return () => window.removeEventListener('keydown', alPulsar);
    }, [visible, onClose]);

    /**
     * El alta, con el código que se le pase o con el del campo. El campo vacío (o corto) no manda
     * nada: el botón ya lo impide y esto lo vuelve a impedir por si llega por otra vía.
     */
    const unirse = useCallback(
        async (codigoEscrito?: string) => {
            const limpio = normalizeGroupCode(codigoEscrito ?? code);
            if (!isJoinableCode(limpio)) return;

            const mia = apertura.current;
            const sigueAbierta = () => mia === apertura.current;

            setJoining(true);
            setError(null);
            setUnknownCode(false);
            setNotice(null);

            try {
                const grupo = await onSubmit(limpio);
                if (sigueAbierta()) setJoined(grupo);
            } catch (fallo) {
                if (!sigueAbierta()) return;
                // Sólo «ese código no existe» lleva las palabras de P5: un fallo de red con ese
                // disfraz mandaría a revisar un código que estaba bien.
                setUnknownCode(isUnknownGroupCodeError(fallo));
                setError(joinFailureMessage(fallo));
            } finally {
                if (sigueAbierta()) setJoining(false);
            }
        },
        [code, onSubmit],
    );

    /**
     * Lo que pedía el botón de la tarjeta de escritorio: un toque, no dos. Se manda **una** vez por
     * apertura; después, la hoja se comporta como siempre.
     */
    useEffect(() => {
        if (!visible || !submitOnOpen || enviadoAlAbrir.current) return;

        const limpio = normalizeGroupCode(initialCode);
        if (!isJoinableCode(limpio)) return;

        enviadoAlAbrir.current = true;
        void unirse(limpio);
    }, [visible, submitOnOpen, initialCode, unirse]);

    if (!visible) return null;

    const puedeEnviar = isJoinableCode(code) && !joining;

    const pegar = async () => {
        setNotice(null);

        if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
            setNotice(CLIPBOARD_UNAVAILABLE);
            return;
        }

        let texto: string;

        try {
            texto = await navigator.clipboard.readText();
        } catch {
            setNotice(CLIPBOARD_UNAVAILABLE);
            return;
        }

        const pegado = extractCodeFromText(texto ?? '');

        if (!pegado) {
            setNotice(CLIPBOARD_WITHOUT_CODE);
            return;
        }

        setCode(pegado);
        setError(null);
        setUnknownCode(false);
    };

    const cerrarYVerGrupo = () => {
        const grupo = joined;
        onClose();
        if (grupo) onVerGrupo(grupo.id);
    };

    const campoDeCodigo = (
        <>
            <Text className="mt-3.5 text-[17px] font-sans-bold leading-[1.25] text-ink">{JOIN_CODE_LABEL}</Text>
            <TextInput
                testID="join-code-input"
                value={code}
                onChangeText={(valor) => {
                    setCode(normalizeGroupCode(valor));
                    setError(null);
                    setUnknownCode(false);
                }}
                placeholder={JOIN_CODE_PLACEHOLDER}
                placeholderTextColor="#5C4033"
                maxLength={MAX_CODE_LENGTH}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect={false}
                // En web, el atributo real; en nativo, la prop de RN (que expo ignora en web).
                inputMode="text"
                aria-label={JOIN_CODE_LABEL}
                aria-invalid={unknownCode}
                className={`mt-1.5 h-16 w-full rounded-[14px] border-2 bg-surface px-3.5 text-center font-mono text-[26px] font-display-extrabold tracking-[0.16em] text-ink ${
                    unknownCode ? 'border-danger bg-danger-soft' : 'border-border-strong'
                }`}
                style={{ fontSize: 26 }}
            />
            {unknownCode || error ? null : (
                <Text testID="join-code-hint" className="mt-2.5 text-[16px] leading-[1.4] text-ink-2">
                    {JOIN_CODE_HINT}
                </Text>
            )}
        </>
    );

    const avisoDeError = error ? (
        <View
            testID="join-sheet-error"
            role="alert"
            aria-label={unknownCode ? JOIN_ERROR_TITLE : undefined}
            className="mt-3 flex-row items-start gap-2.5 rounded-[14px] border-[1.5px] border-danger-line bg-danger-soft px-3 py-2.5"
        >
            <AppIcon name="info" size={20} className="mt-0.5 shrink-0 text-danger" accessibilityElementsHidden importantForAccessibility="no" />
            <Text className="min-w-0 flex-1 text-[17px] leading-[1.35] text-danger-dark">
                {unknownCode ? (
                    <>
                        <Text className="text-[17px] font-display-extrabold text-danger">{JOIN_ERROR_TITLE}</Text>
                        {'\n'}
                        {JOIN_ERROR_BODY}
                    </>
                ) : (
                    error
                )}
            </Text>
        </View>
    ) : null;

    const avisoDePortapapeles = notice ? (
        <Text testID="join-sheet-notice" className="mt-2 text-[16px] leading-[1.4] text-ink-2">
            {notice}
        </Text>
    ) : null;

    const formulario = (
        <>
            {campoDeCodigo}
            {avisoDeError}
            {avisoDePortapapeles}

            <View className="mt-4 gap-2.5">
                <PrimaryButton
                    onPress={() => void unirse()}
                    disabled={!puedeEnviar}
                    accessibilityLabel={JOIN_SUBMIT}
                    className={`w-full ${puedeEnviar ? '' : 'opacity-60'}`}
                    textClassName="text-on-primary font-sans-bold text-[17px]"
                >
                    {joining ? <ActivityIndicator color="#FFFFFF" /> : JOIN_SUBMIT}
                </PrimaryButton>
                <Pressable
                    onPress={pegar}
                    accessibilityRole="button"
                    accessibilityLabel={JOIN_PASTE}
                    className="min-h-[52px] w-full flex-row items-center justify-center gap-2 rounded-full border-2 border-border-strong bg-surface px-5 py-2.5 active:bg-hover-control"
                >
                    <Text className="text-[17px] font-sans-bold text-ink">{JOIN_PASTE}</Text>
                </Pressable>
            </View>

            <Text className="mt-2.5 text-[16px] leading-[1.4] text-ink-2">
                {unknownCode ? JOIN_CODES_NOTE : JOIN_LINK_NOTE}
            </Text>
        </>
    );

    const confirmacion = joined ? (
        <View testID="join-sheet-done">
            <View className="items-center pt-1">
                <View
                    className="h-16 w-16 items-center justify-center rounded-full bg-accent-soft"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                >
                    <AppIcon name="check" size={28} className="text-accent-ink" />
                </View>
                <Text
                    testID="join-sheet-done-title"
                    accessibilityRole="header"
                    className="mt-2.5 text-center text-[22px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    {alreadyMemberTitle(joined.name)}
                </Text>
                {joined.memberCount !== null ? (
                    <Text className="mt-1 text-center text-[17px] leading-[1.35] text-ink-2">
                        {alreadyMemberLine(joined.memberCount)}
                    </Text>
                ) : null}
            </View>

            {joined.memberCount !== null ? (
                <View
                    accessibilityLabel={membersListLabel(joined.name)}
                    className="mt-3.5 rounded-[18px] border border-border bg-surface px-2.5 py-0.5"
                >
                    {joined.members.map((miembro, indice) => (
                        <View
                            key={miembro.id}
                            testID={`join-member-${miembro.id}`}
                            className={`flex-row items-center gap-3 py-[7px] ${indice === 0 ? '' : 'border-t border-border'}`}
                        >
                            <View
                                className="h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-container-low"
                                accessibilityElementsHidden
                                importantForAccessibility="no-hide-descendants"
                            >
                                <Text className="text-[20px] leading-[24px]">{miembro.avatar || '👤'}</Text>
                            </View>
                            <View className="min-w-0 flex-1">
                                <Text className="text-[17px] font-display-extrabold leading-[1.25] text-ink">{miembro.name}</Text>
                                <Text className="text-[16px] leading-[1.3] text-ink-2">{miembro.meta}</Text>
                            </View>
                        </View>
                    ))}
                </View>
            ) : null}

            <View className="mt-4 gap-2.5">
                <PrimaryButton
                    onPress={cerrarYVerGrupo}
                    accessibilityLabel="Ver el grupo"
                    className="w-full"
                    textClassName="text-on-primary font-sans-bold text-[17px]"
                >
                    Ver el grupo
                </PrimaryButton>
                <Pressable
                    onPress={onSeguir ?? onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Seguir en Personas"
                    className="min-h-[52px] w-full items-center justify-center rounded-full border-2 border-border-strong bg-surface px-5 py-2.5 active:bg-hover-control"
                >
                    <Text className="text-[17px] font-sans-bold text-ink">Seguir en Personas</Text>
                </Pressable>
            </View>
        </View>
    ) : null;

    return (
        <Modal visible={visible} animationType={isDesktop ? 'fade' : 'slide'} transparent onRequestClose={onClose} testID="join-sheet-modal">
            <View className={isDesktop ? 'flex-1 items-center justify-center bg-ink/30 px-4' : 'flex-1 justify-end bg-ink/[0.52]'}>
                {isDesktop ? <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Cerrar" /> : null}

                <View
                    testID="join-sheet"
                    // El nombre accesible de la hoja: «Unirme con un código», el título de P4. En la
                    // confirmación el título es el de P6, pero el diálogo sigue siendo el mismo.
                    aria-label={JOIN_SHEET_TITLE}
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
                            testID="join-sheet-handle"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            className="mx-auto mb-2.5 h-[5px] w-11 rounded-full bg-border-strong"
                        />
                    )}

                    {joined ? (
                        confirmacion
                    ) : (
                        <>
                            <View className="flex-row items-start justify-between gap-3">
                                <View className="min-w-0 flex-1">
                                    <Text
                                        testID="join-sheet-title"
                                        accessibilityRole="header"
                                        className="pt-1.5 text-[22px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                                    >
                                        {JOIN_SHEET_TITLE}
                                    </Text>
                                    <Text className="mt-1 text-[17px] leading-[1.35] text-ink-2">{JOIN_SHEET_SUBTITLE}</Text>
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

                            {formulario}
                        </>
                    )}
                </View>
            </View>
        </Modal>
    );
}

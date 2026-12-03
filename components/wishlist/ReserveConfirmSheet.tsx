import React, { useEffect } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useIsDesktop } from '@/lib/use-is-desktop';
import {
    RESERVE_SHEET_BODY,
    RESERVE_SHEET_CANCEL,
    RESERVE_SHEET_CONFIRM,
    RESERVE_SHEET_TITLE,
    type ReserveSheetWish,
} from '@/lib/wishlist/reservation';

/**
 * La hoja «¿Lo regalas tú?» (08 · P2, T5b · S4, S7, S16).
 *
 * Es la confirmación de **reservar**, y es una pieza aparte de `components/ConfirmModal.tsx`
 * aunque comparta la forma (`ConfirmModal` con `data-layout` sheet/dialog, «Cancelar» antes que la
 * acción, velo del 52 % en móvil y del 30 % en escritorio):
 *
 * - **No reutiliza `ConfirmModal`** porque su contenido no cabe en `title` + `message`: entre los
 *   dos va la línea del deseo —título y precio—, que es lo que hace que la pregunta se refiera a
 *   algo concreto (08 · `.dd-sheet-wish`).
 * - Comparte la forma, no la copia: aquí manda el artboard 08 · P2, con la acción principal arriba
 *   y «Ahora no» debajo en la hoja, y alineadas a la derecha en el diálogo (§10.9, §10.10).
 * - Se cierra con el **gesto de atrás** (`useBackToClose`, la misma capa de modales que el detalle:
 *   el que cierra es siempre el de arriba, así que un atrás con la hoja abierta no se lleva por
 *   delante el detalle) y con Escape en web.
 * - Mientras la reserva está en vuelo, confirmar está deshabilitado: la carrera de dos reservas no
 *   se arregla reintentando, se arregla pidiéndola una sola vez.
 * - Cerrar **no** se deshabilita nunca, tampoco con la reserva en vuelo (R3-002): el vuelo sólo
 *   protege el botón de confirmar. Quien decide qué hacer al cerrar es la pantalla que la abre.
 * - En la hoja del móvil los dos botones ocupan la fila entera; en el diálogo de escritorio se
 *   ajustan a su texto (`reserveSheetActionClassName`), porque con `w-full` dentro de la fila
 *   «Ahora no» se salía de la caja (R3-001).
 *
 * La pinta la pantalla que la abre (`app/wishlist/[id]/index.tsx`), porque la comparten la tarjeta
 * de la lista y la barra fija del detalle: dos disparadores, una sola confirmación.
 */

/**
 * El tamaño de los dos botones de la hoja, que **no** es el mismo en las dos formas.
 *
 * En la hoja del móvil van uno debajo del otro y ocupan la fila entera (`w-full`). En el **diálogo
 * de escritorio** comparten una fila (`flex-row justify-end`), y ahí `w-full` es pedir el ancho
 * completo de la fila para cada uno: como en React Native el `flexShrink` por defecto es `0`, los
 * dos botones se salían de la caja y «Ahora no» se montaba sobre «Sí, lo regalo yo» (R3-001). En el
 * diálogo se ajustan a su texto con su propio relleno y se alinean a la derecha, como los de
 * `components/ConfirmModal.tsx`.
 */
export function reserveSheetActionClassName(desktop: boolean): string {
    return desktop ? 'min-h-[48px] px-5 py-2.5' : 'min-h-[52px] w-full px-5';
}

export interface ReserveConfirmSheetProps {
    visible: boolean;
    /** El deseo que se reserva: su título y su precio, los de la línea de la hoja. */
    wish: ReserveSheetWish | null;
    onClose: () => void;
    onConfirm: () => void;
    /** La reserva está en vuelo: no se puede volver a pedir. */
    busy?: boolean;
}

export function ReserveConfirmSheet({ visible, wish, onClose, onConfirm, busy = false }: ReserveConfirmSheetProps) {
    const isDesktop = useIsDesktop();

    // El gesto de atrás cierra la hoja, no el detalle que tiene debajo: la capa de `useBackToClose`
    // atiende siempre al modal de arriba y esta hoja se monta después.
    useBackToClose(visible, onClose);

    useEffect(() => {
        if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;

        const alPulsar = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', alPulsar);
        return () => window.removeEventListener('keydown', alPulsar);
    }, [visible, onClose]);

    if (!wish) return null;

    const confirmar = (
        <Pressable
            testID="reserve-sheet-confirm"
            onPress={onConfirm}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={RESERVE_SHEET_CONFIRM}
            accessibilityState={{ disabled: busy }}
            className={`${reserveSheetActionClassName(isDesktop)} items-center justify-center rounded-full bg-primary shadow-sh-cta active:bg-primary-dark ${
                busy ? 'opacity-60' : ''
            }`}
        >
            <Text className="text-[17px] font-sans-bold text-on-primary">{RESERVE_SHEET_CONFIRM}</Text>
        </Pressable>
    );

    const cancelar = (
        <Pressable
            testID="reserve-sheet-cancel"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={RESERVE_SHEET_CANCEL}
            className={`${reserveSheetActionClassName(isDesktop)} items-center justify-center rounded-full border-2 border-border-strong bg-surface active:bg-hover-control`}
        >
            <Text className="text-[17px] font-sans-bold text-ink">{RESERVE_SHEET_CANCEL}</Text>
        </Pressable>
    );

    const cuerpo = (
        <>
            <Text
                testID="reserve-sheet-title"
                className={`text-ink ${isDesktop ? 'text-[25px]' : 'text-[23px]'} font-display-extrabold leading-[1.2] tracking-[-0.015em]`}
            >
                {RESERVE_SHEET_TITLE}
            </Text>

            <View
                testID="reserve-sheet-wish"
                className="mt-2.5 rounded-[14px] border border-border bg-surface-container-low px-3 py-2.5"
            >
                <Text className="text-[17px] font-sans-bold leading-[1.3] text-ink">{wish.title}</Text>
                <Text className="mt-0.5 text-[16px] font-sans-bold leading-[1.3] text-ink-2">{wish.detail}</Text>
            </View>

            <Text className="mt-2.5 text-[17px] leading-[1.4] font-sans text-ink-2">{RESERVE_SHEET_BODY}</Text>
        </>
    );

    return (
        <Modal
            visible={visible}
            animationType={isDesktop ? 'fade' : 'slide'}
            transparent
            onRequestClose={onClose}
            testID="reserve-sheet-modal"
        >
            <View className={isDesktop ? 'flex-1 items-center justify-center bg-ink/30 px-4' : 'flex-1 justify-end bg-ink/[0.52]'}>
                {isDesktop ? (
                    <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Cerrar" />
                ) : null}

                {isDesktop ? (
                    <View
                        testID="reserve-sheet"
                        className="relative z-10 w-full max-w-[520px] rounded-3xl bg-surface-container-lowest p-6 shadow-sh-dialog"
                    >
                        {cuerpo}
                        <View className="mt-5 flex-row justify-end gap-2.5">
                            {cancelar}
                            {confirmar}
                        </View>
                    </View>
                ) : (
                    <View
                        testID="reserve-sheet"
                        className="relative z-10 w-full rounded-t-[28px] bg-surface-container-lowest px-5 pt-2.5 shadow-sh-sheet"
                        style={{
                            // Antes `pb-7` (28px) no cubría la barra de inicio de un iPhone (~34px).
                            // En escritorio `env()` = 0px → 1.75rem, el valor de la ficha (§10.9).
                            // Cast `any`: calc CSS de RNW fuera de `DimensionValue`.
                            paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom))' as any,
                        }}
                    >
                        {/* Asa de 44 × 5 (§10.9): decorativa, marca que la hoja se puede arrastrar. */}
                        <View
                            testID="reserve-sheet-handle"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            className="mx-auto mb-2.5 h-[5px] w-11 rounded-full bg-border-strong"
                        />
                        {cuerpo}
                        <View className="mt-4 gap-2.5">
                            {confirmar}
                            {cancelar}
                        </View>
                    </View>
                )}
            </View>
        </Modal>
    );
}

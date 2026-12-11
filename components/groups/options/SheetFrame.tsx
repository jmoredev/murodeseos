import React, { useEffect } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { GROUP_OPTIONS_COPY } from '@/lib/groups/group-options';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useIsDesktop } from '@/lib/use-is-desktop';

/**
 * La forma común de las hojas de un grupo (T7d · S4, S7, S18).
 *
 * Sigue a `components/wishlist/ReserveConfirmSheet.tsx` y a `components/people/JoinGroupSheet.tsx`
 * en vez de inventar otra: **hoja** en el móvil (asa de 44 × 5 y relleno de la barra de inicio) y
 * **diálogo** de 520 px en escritorio, con el velo del 52 % en el móvil y del 30 % en el escritorio
 * (§10.9 y §10.10). Se cierra con el ✕ —cuando el artboard lo dibuja—, tocando el velo, con el
 * gesto de atrás (`useBackToClose`: cierra la hoja de arriba, no la pantalla que la tiene debajo) y
 * con Escape en web.
 *
 * Vive aparte porque las cinco hojas del tramo —opciones, cambiar el nombre, eliminar, salir (12) y
 * la explicación del último administrador— comparten exactamente esa forma: sólo cambian el título
 * y lo que va dentro. Tenerla una sola vez es lo que hace que el gesto de atrás, el foco del
 * diálogo y el relleno del móvil no se separen hoja a hoja.
 */

export interface SheetFrameProps {
    visible: boolean;
    /** El título de la hoja: también su nombre accesible (`role="dialog"`). */
    title: string;
    onClose: () => void;
    testID: string;
    /**
     * Pinta el ✕ de la cabecera. El artboard 04 · P2 lo dibuja en «Opciones»; las hojas que se
     * cierran con «Cancelar» no lo llevan, para no ofrecer dos salidas que hacen lo mismo.
     */
    withCloseButton?: boolean;
    /** Lo que va **encima** del título (el icono neutro de salir, 12 · pantalla 11). */
    leading?: React.ReactNode;
    children: React.ReactNode;
}

export function SheetFrame({ visible, title, onClose, testID, withCloseButton = false, leading, children }: SheetFrameProps) {
    const isDesktop = useIsDesktop();

    useBackToClose(visible, onClose);

    useEffect(() => {
        if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;

        const alPulsar = (evento: KeyboardEvent) => {
            if (evento.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', alPulsar);

        return () => window.removeEventListener('keydown', alPulsar);
    }, [visible, onClose]);

    if (!visible) return null;

    const cabecera = (
        <View className={`flex-row items-start gap-3 ${withCloseButton ? 'justify-between' : ''}`}>
            <Text
                accessibilityRole="header"
                className={`min-w-0 flex-1 text-ink ${
                    isDesktop ? 'text-[24px]' : 'text-[22px]'
                } font-display-extrabold leading-[1.2] tracking-[-0.015em]`}
            >
                {title}
            </Text>
            {withCloseButton ? (
                <Pressable
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel={GROUP_OPTIONS_COPY.close}
                    className="h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-border-strong bg-surface active:bg-hover-control"
                >
                    <AppIcon
                        name="x"
                        size={22}
                        className="text-ink"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                </Pressable>
            ) : null}
        </View>
    );

    return (
        <Modal
            visible={visible}
            animationType={isDesktop ? 'fade' : 'slide'}
            transparent
            onRequestClose={onClose}
            testID={`${testID}-modal`}
        >
            <View
                className={isDesktop ? 'flex-1 items-center justify-center bg-ink/30 px-4' : 'flex-1 justify-end bg-ink/[0.52]'}
            >
                {/* El velo se toca para cerrar en las dos formas (R3-MOBILE-BACKDROP), pero no es
                    un control con nombre propio («Cerrar» es la ✕ de la cabecera, para no tener dos). */}
                <Pressable
                    testID={`${testID}-veil`}
                    className="absolute inset-0"
                    onPress={onClose}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    aria-hidden
                />

                <View
                    testID={testID}
                    role="dialog"
                    aria-modal
                    aria-label={title}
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
                            testID={`${testID}-handle`}
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            className="mx-auto mb-2.5 h-[5px] w-11 rounded-full bg-border-strong"
                        />
                    )}

                    {leading}
                    {cabecera}
                    {children}
                </View>
            </View>
        </Modal>
    );
}

/**
 * Los botones de una hoja: «Cancelar» (secundario) y la acción.
 *
 * Se pintan en el orden en que llegan, que es el de los artboards («Cancelar» primero, la acción
 * después). En el móvil van uno debajo del otro y ocupan la fila entera; en escritorio comparten
 * fila alineados a la derecha. `danger` sólo lo usa «Eliminar el grupo»: salir no es
 * destructivo (L61: manda el artboard 12, no `sistema-nuevo.md` §10.3).
 */
export function SheetActions({ children }: { children: React.ReactNode }) {
    const isDesktop = useIsDesktop();

    return <View className={isDesktop ? 'mt-5 flex-row justify-end gap-2.5' : 'mt-4 gap-2.5'}>{children}</View>;
}

export interface SheetButtonProps {
    label: string;
    onPress: () => void;
    /** La acción de la hoja: rellena. Si no, la secundaria con contorno. */
    primary?: boolean;
    danger?: boolean;
    disabled?: boolean;
    testID?: string;
}

export function SheetButton({ label, onPress, primary = false, danger = false, disabled = false, testID }: SheetButtonProps) {
    const isDesktop = useIsDesktop();
    const tamano = isDesktop ? 'min-h-[48px] px-5 py-2.5' : 'min-h-[52px] w-full px-5';

    const relleno = danger
        ? 'bg-danger shadow-sh-danger active:bg-danger-dark'
        : 'bg-primary shadow-sh-cta active:bg-primary-dark';
    const texto = danger ? 'text-white' : 'text-on-primary';

    return (
        <Pressable
            testID={testID}
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            className={`${tamano} items-center justify-center rounded-full ${
                primary ? relleno : 'border-2 border-border-strong bg-surface active:bg-hover-control'
            } ${disabled ? 'opacity-60' : ''}`}
        >
            <Text className={`text-[17px] font-sans-bold ${primary ? texto : 'text-ink'}`}>{label}</Text>
        </Pressable>
    );
}

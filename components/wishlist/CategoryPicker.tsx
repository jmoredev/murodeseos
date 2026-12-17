import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { CategoryTile } from '@/components/wishlist/CategoryIcon';
import { WISH_CATEGORIES, categoryMeta, type WishCategory } from '@/lib/wishlist/category';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useIsDesktop } from '@/lib/use-is-desktop';

/**
 * La hoja de las **12 categorías** que abre «Cambiar» en el formulario del deseo (T9b2 · S24, S25 ·
 * artboard `02`, «Al tocar «Cambiar» se abren las 12 categorías como opciones grandes»).
 *
 * Es la forma que ya usa la app para una decisión que no cabe en una fila: hoja en el móvil y
 * diálogo centrado en escritorio (`ReserveConfirmSheet`, `ConfirmModal`), con el atrás que cierra.
 *
 * Y es una **lista de radios**, no una rejilla de botones: la categoría es un valor único de doce y
 * el lector de pantalla tiene que poder decir cuál está puesta (`role="radiogroup"`, cada opción
 * `role="radio"` con su `aria-checked`). Cada opción lleva la caja de color de su familia y **su
 * nombre escrito**: §9.2 prohíbe que el color o el dibujo sean el único portador del dato.
 *
 * El orden es el de `sistema-nuevo.md` §9.1 —el mismo del selector y el que desempata la adivinanza
 * del título—, y «Otro regalo» va la última porque es el cajón, no una categoría más.
 */

export interface CategoryPickerProps {
    visible: boolean;
    /** La categoría de ahora: la opción que se marca. */
    value?: string | null;
    onClose: () => void;
    /** La clave guardada de la elegida (`tech`, `home`…), nunca su nombre en castellano. */
    onSelect: (category: WishCategory) => void;
}

/** El nombre accesible del grupo: la etiqueta del campo del formulario, sin más adorno. */
export const CATEGORY_PICKER_LABEL = 'Categoría del deseo';

/** El título de la hoja. */
export const CATEGORY_PICKER_TITLE = 'Elige la categoría';

export function CategoryPicker({ visible, value, onClose, onSelect }: CategoryPickerProps) {
    const isDesktop = useIsDesktop();

    // El gesto de atrás cierra la hoja y no el formulario que tiene debajo: `useBackToClose`
    // atiende siempre a la capa de arriba, y esta hoja se monta después.
    useBackToClose(visible, onClose);

    const elegida = categoryMeta(value).key;

    const opciones = (
        <View role="radiogroup" aria-label={CATEGORY_PICKER_LABEL} className={isDesktop ? 'flex-row flex-wrap gap-2' : 'gap-1.5'}>
            {WISH_CATEGORIES.map((meta) => {
                const esLaDeAhora = meta.key === elegida;

                return (
                    <Pressable
                        key={meta.key}
                        testID={`wish-category-option-${meta.key}`}
                        onPress={() => {
                            onSelect(meta.key);
                            onClose();
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: esLaDeAhora }}
                        aria-checked={esLaDeAhora}
                        accessibilityLabel={meta.name}
                        className={`min-h-[56px] flex-row items-center gap-3 rounded-[16px] border-2 px-3 py-1.5 active:opacity-90 ${
                            esLaDeAhora
                                ? 'border-primary bg-selected'
                                : 'border-border-control bg-surface-container-lowest'
                        } ${isDesktop ? 'w-[48%]' : 'w-full'}`}
                    >
                        <CategoryTile category={meta.key} size={56} />
                        <Text className="min-w-0 flex-1 text-[17px] font-sans-bold leading-[1.25] text-ink">
                            {meta.name}
                        </Text>
                        {esLaDeAhora ? (
                            <View className="flex-row items-center gap-1">
                                <Text className="text-[17px] font-sans-bold text-primary-dark">Elegida</Text>
                                <AppIcon
                                    name="check"
                                    size={18}
                                    className="text-primary-dark"
                                    accessibilityElementsHidden
                                    importantForAccessibility="no"
                                />
                            </View>
                        ) : null}
                    </Pressable>
                );
            })}
        </View>
    );

    const cabecera = (
        <View className="flex-row items-center gap-3">
            <Text
                accessibilityRole="header"
                className="min-w-0 flex-1 text-[23px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
            >
                {CATEGORY_PICKER_TITLE}
            </Text>
            <Pressable
                testID="wish-category-picker-close"
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-low active:bg-hover-control"
            >
                <AppIcon name="x" size={16} className="text-ink-2" />
            </Pressable>
        </View>
    );

    return (
        <Modal
            visible={visible}
            animationType={isDesktop ? 'fade' : 'slide'}
            transparent
            onRequestClose={onClose}
            testID="wish-category-picker"
        >
            <View className={isDesktop ? 'flex-1 items-center justify-center bg-ink/30 px-4' : 'flex-1 justify-end bg-ink/[0.52]'}>
                {isDesktop ? (
                    <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Cerrar" accessibilityElementsHidden importantForAccessibility="no" />
                ) : null}

                <View
                    className={
                        isDesktop
                            ? 'relative z-10 max-h-[85vh] w-full max-w-[560px] rounded-3xl bg-surface-container-lowest p-6 shadow-sh-dialog'
                            : 'relative z-10 max-h-[85%] w-full rounded-t-[28px] bg-surface-container-lowest px-5 pt-2.5 shadow-sh-sheet'
                    }
                    style={
                        isDesktop
                            ? { maxHeight: '85dvh' as never }
                            : {
                                  // El asa y el respiro de la barra de inicio, como en las demás hojas.
                                  paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom))' as never,
                              }
                    }
                >
                    {isDesktop ? null : (
                        <View
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                            className="mx-auto mb-2.5 h-[5px] w-11 rounded-full bg-border-strong"
                        />
                    )}

                    {cabecera}

                    <ScrollView className="mt-3" keyboardShouldPersistTaps="handled">
                        {opciones}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

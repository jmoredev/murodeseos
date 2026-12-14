import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { CategoryTile } from '@/components/wishlist/CategoryIcon';
import type { GiftItem } from '@/components/WishlistCard';
import { categoryMeta } from '@/lib/wishlist/category';
import {
    ASK_AGAIN_LABEL,
    RECEIVED_COPY,
    deleteForeverLabel,
    receivedDateLine,
} from '@/lib/wishlist/received';

/**
 * Una fila de **Recibidos** (05 · T9a2 · S23, S24).
 *
 * La forma es la del artboard (`.ml-rec`), y no es la tarjeta de los pendientes a propósito: un
 * deseo recibido no tiene ilusión que enseñar ni orden que elegir, tiene **cuándo llegó** y dos
 * decisiones —volver a pedirlo o borrarlo—. Por eso:
 *
 * - La banda es un tile de 52 px con el **icono de su categoría** y los colores de su familia
 *   (T9b2 · S24, S25), nunca la foto (S14), y el nombre de la categoría se escribe bajo el título
 *   (artboard `05`, `.ml-rec-meta`), porque el color no puede ser el único portador del dato.
 * - La fecha va en palabras —«Recibido el 26 de noviembre», con el año sólo si no es el de este
 *   año— y no como una fecha técnica.
 * - «Volver a pedirlo» es la acción secundaria (contorno) y «Borrar» es la de peligro, subrayada
 *   como en el artboard: se distinguen sin depender del color.
 * - Los dos botones llegan a 48 px de alto y llevan su nombre accesible con el deseo dentro.
 */
export interface ReceivedWishRowProps {
    item: GiftItem;
    /** «Hoy», para que el año de la fecha se pueda probar sin depender del reloj. */
    today?: Date;
    /** La fila está esperando a la base: sus dos acciones se apagan mientras tanto. */
    busy?: boolean;
    /** «Volver a pedirlo»: limpia `received_at` en la misma fila. */
    onAskAgain: (item: GiftItem) => void;
    /** «Borrar»: abre la confirmación de T4a. */
    onDelete: (item: GiftItem) => void;
}

export function ReceivedWishRow({ item, today, busy = false, onAskAgain, onDelete }: ReceivedWishRowProps) {
    const fecha = receivedDateLine(item.receivedAt, today ?? new Date());
    const categoria = categoryMeta(item.category);

    return (
        <View
            testID={`wish-received-${item.id}`}
            className="rounded-[18px] border border-border bg-surface-container-lowest p-3 shadow-sh-1"
        >
            <View className="flex-row items-start gap-3">
                <View testID={`wish-received-icon-${item.id}`} className="shrink-0">
                    <CategoryTile category={item.category} size={52} />
                </View>

                <View className="min-w-0 flex-1">
                    <Text className="text-[18px] font-display-extrabold leading-[1.24] text-ink">
                        {item.title}
                    </Text>
                    {/* El nombre de la categoría, como `.ml-rec-meta` en el artboard 05. */}
                    <Text
                        testID={`wish-received-category-${item.id}`}
                        className="mt-0.5 text-[16px] leading-[1.3] font-sans-bold text-ink-2"
                    >
                        {categoria.name}
                    </Text>
                    {fecha ? (
                        <View className="mt-0.5 flex-row items-center gap-1.5">
                            <AppIcon
                                name="calendar"
                                size={17}
                                className="text-ink-2"
                                accessibilityElementsHidden
                                importantForAccessibility="no"
                            />
                            <Text
                                testID={`wish-received-date-${item.id}`}
                                className="text-[17px] leading-[1.3] text-ink-2"
                            >
                                {fecha}
                            </Text>
                        </View>
                    ) : null}
                </View>
            </View>

            <View className="mt-2.5 flex-row flex-wrap items-center gap-2">
                <Pressable
                    testID={`wish-ask-again-${item.id}`}
                    onPress={() => onAskAgain(item)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={ASK_AGAIN_LABEL}
                    accessibilityState={{ disabled: busy }}
                    className="min-h-[48px] flex-row items-center justify-center gap-1.5 rounded-full border-2 border-border-strong bg-surface-container-lowest px-3.5 py-2.5 active:bg-hover-control"
                >
                    <AppIcon
                        name="rotate-ccw"
                        size={20}
                        className="text-ink"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                    <Text className="text-[17px] font-sans-bold text-ink">{RECEIVED_COPY.askAgain}</Text>
                </Pressable>

                <Pressable
                    testID={`wish-delete-forever-${item.id}`}
                    onPress={() => onDelete(item)}
                    disabled={busy}
                    accessibilityRole="button"
                    accessibilityLabel={deleteForeverLabel(item.title)}
                    accessibilityState={{ disabled: busy }}
                    className="min-h-[48px] flex-row items-center justify-center gap-1.5 rounded-full px-3.5 py-2.5 active:bg-danger-soft"
                >
                    <AppIcon
                        name="trash-2"
                        size={20}
                        className="text-danger"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                    <Text className="text-[17px] font-bold text-danger underline">{RECEIVED_COPY.delete}</Text>
                </Pressable>
            </View>
        </View>
    );
}

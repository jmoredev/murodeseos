import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { CategoryIcon } from '@/components/wishlist/CategoryIcon';
import { FilledHeart } from '@/components/wishlist/FilledHeart';
import type { GiftItem } from '@/components/WishlistCard';
import { formatPrice } from '@/lib/format-price';
import { categoryMeta } from '@/lib/wishlist/category';
import { openWishLink } from '@/lib/wish-link-utils';
import { priorityHearts, priorityWords, storeLinkLabel } from '@/lib/wishlist/my-list';
import { alreadyHaveLabel } from '@/lib/wishlist/received';

/**
 * La tarjeta de un deseo **propio** en «Mi lista» (artboard 05 · `.wish`).
 *
 * Es otra pieza que `WishlistCard` a propósito: aquella es la tarjeta de los deseos de **otros**
 * (reservar, reservado, no disponible) y la usan el detalle y las listas de grupo, que se
 * rediseñan en sus tramos. Esta no reserva nada y no insinúa quién ha reservado qué: la sorpresa
 * se protege no pintando ningún hueco para ello.
 *
 * - Banda de arriba: el **icono de su categoría** con el fondo y el trazo de su familia (§10.5),
 *   el precio y, debajo, el nombre de la categoría (T9b2 · S24, S25). La foto del producto sólo se
 *   ve en el detalle y en el formulario (S14).
 * - Título y, a su lado, el botón redondo de la tienda (48 px) que abre el primer enlace.
 * - La ilusión con corazones y palabras: el color nunca es el único portador del dato.
 * - La nota, en su bloque, recortada a tres líneas.
 * - El ojo, sólo cuando el deseo no lo ven todos tus grupos.
 * - «Editar» y «Ya lo tengo».
 *
 * Con `onOpen`, tocar el deseo abre su detalle (08 · P5, T5c). La zona que se toca es el deseo, no
 * la tarjeta entera: los botones (la tienda, «Editar», «Ya lo tengo») quedan **fuera** de ella,
 * como en `WishlistCard`, para que no haya un botón dentro de otro. El de la tienda se pinta encima
 * de un hueco reservado junto al título, así la tarjeta mide lo mismo que antes.
 */
export interface MyWishCardProps {
    item: GiftItem;
    /** La línea del ojo ya calculada (`visibilityLine`); `null` = lo ven todos. */
    visibility?: string | null;
    /** Sin `onEdit` ni `onAlreadyHave` la tarjeta es de sólo lectura (datos del tour). */
    onEdit?: (item: GiftItem) => void;
    onAlreadyHave?: (item: GiftItem) => void;
    /** Abrir el detalle del deseo propio (T5c). Sin él, tocar el deseo no hace nada. */
    onOpen?: (item: GiftItem) => void;
    /** El enlace no se pudo abrir: la pantalla lo cuenta con su aviso. */
    onLinkError?: (message: string) => void;
}

/**
 * Los tres corazones de la ilusión, llenos hasta `llenos`.
 *
 * Se exporta porque el formulario del deseo (06) pinta exactamente el mismo dato en sus tres
 * tarjetas de radio: dos dibujos distintos de «cuánta ilusión» en la misma app serían dos formas
 * de contar lo mismo.
 */
export function WishHearts({ llenos }: { llenos: number }) {
    return (
        <View className="flex-row gap-px" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {/* Llenos dibujados (Feather sólo trae el contorno) y vacíos con el contorno gris del
                artboard (`.hearts .off`). */}
            {[1, 2, 3].map((n) =>
                n <= llenos ? (
                    <FilledHeart key={n} size={17} testID="wish-heart-filled" />
                ) : (
                    <AppIcon key={n} name="heart" size={17} className="text-muted" testID="wish-heart-empty" />
                ),
            )}
        </View>
    );
}

export function MyWishCard({ item, visibility = null, onEdit, onAlreadyHave, onOpen, onLinkError }: MyWishCardProps) {
    const priceText = formatPrice(item.price, item.currency);
    const enlace = item.links[0];
    const soloLectura = !onEdit && !onAlreadyHave;
    // La categoría es un dato, no un adorno: da el fondo y el trazo de la franja y su nombre. Una
    // clave desconocida (una fila vieja, un borrador) se lee como «Otro regalo».
    const categoria = categoryMeta(item.category);

    const abrirTienda = async () => {
        if (!enlace) return;
        const result = await openWishLink(enlace);
        if (!result.ok) onLinkError?.(result.message);
    };

    /** El deseo: lo que se toca para abrir el detalle (sin botones dentro). */
    const contenido = (
        <>
            <View
                testID={`wish-card-band-${item.id}`}
                className={`h-16 flex-row items-center justify-between gap-2.5 rounded-[14px] px-3 ${categoria.background}`}
            >
                {/* La foto del producto no se pinta al listar (S14): aquí va el icono de su
                    categoría, con el trazo de su familia. */}
                <View testID={`wish-card-icon-${item.id}`}>
                    <CategoryIcon category={item.category} size={36} />
                </View>
                <View className="min-w-0 shrink items-end">
                    <Text
                        testID={`wish-price-${item.id}`}
                        numberOfLines={1}
                        className={
                            priceText
                                ? 'text-[18px] font-display-extrabold tracking-tight text-ink'
                                : 'text-[17px] font-sans-bold text-ink-2'
                        }
                    >
                        {priceText ?? 'Sin precio'}
                    </Text>
                    {/* El nombre debajo del precio, 16 px `--ink-2` (§10.5). El color y el dibujo
                        nunca van solos (§9.2). */}
                    <Text
                        testID={`wish-card-category-${item.id}`}
                        numberOfLines={1}
                        className="mt-[3px] text-[16px] font-sans-bold text-ink-2"
                    >
                        {categoria.name}
                    </Text>
                </View>
            </View>

            <View className="mt-2 flex-row items-start gap-2">
                <Text className="min-w-0 flex-1 pt-[3px] text-[18px] font-display-extrabold leading-[1.24] text-ink">
                    {item.title}
                </Text>
                {enlace ? (
                    // El hueco del botón de la tienda: el botón va encima, fuera de la zona que
                    // abre el detalle (mismo tamaño y márgenes que tenía en esta fila).
                    <View testID={`wish-link-slot-${item.id}`} className="-mb-1.5 -mr-1.5 -mt-1 h-12 w-12 shrink-0" aria-hidden />
                ) : null}
            </View>

            <View className="mt-1.5 flex-row items-center gap-[7px]">
                <WishHearts llenos={priorityHearts(item.priority)} />
                <Text testID={`wish-priority-${item.id}`} className="text-[17px] font-sans text-ink-2">
                    {priorityWords(item.priority)}
                </Text>
            </View>

            {item.notes ? (
                <View className="mt-2 rounded-xl border-l-[3px] border-border-strong bg-surface px-3 py-2">
                    <Text numberOfLines={3} className="text-[17px] leading-[1.4] text-ink-2 font-sans">
                        <Text className="font-display-extrabold text-ink">Nota </Text>
                        {item.notes}
                    </Text>
                </View>
            ) : null}

            {visibility ? (
                <View testID={`wish-visibility-${item.id}`} className="mt-1.5 flex-row items-start gap-1.5">
                    <AppIcon name="eye" size={18} className="mt-0.5 text-ink-2" />
                    <Text className="min-w-0 flex-1 text-[17px] leading-[1.3] text-ink-2 font-sans">{visibility}</Text>
                </View>
            ) : null}
        </>
    );

    return (
        <View
            testID={`wishlist-card-${item.id}`}
            className="h-full rounded-[22px] border border-border bg-surface-container-lowest p-3 shadow-ambient"
        >
            {/* El ancla del botón de la tienda es este contenedor **sin padding**: así su posición
                absoluta es la misma en web (CSS) y en nativo (Yoga, que cuenta el padding del padre). */}
            <View className="relative">
            {onOpen ? (
                <Pressable
                    testID={`wish-open-${item.id}`}
                    onPress={() => onOpen(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.title}. ${priorityWords(item.priority)}. ${priceText ?? 'Sin precio'}.`}
                    accessibilityHint="Abrir el detalle del deseo"
                    className="rounded-[14px] active:opacity-95"
                >
                    {contenido}
                </Pressable>
            ) : (
                <View>{contenido}</View>
            )}

            {enlace ? (
                <Pressable
                    testID={`wish-link-${item.id}`}
                    onPress={abrirTienda}
                    accessibilityRole="link"
                    accessibilityLabel={storeLinkLabel(enlace, item.title)}
                    className="absolute -right-1.5 top-[68px] h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-border-strong bg-surface-container-lowest active:bg-primary-soft"
                >
                    <AppIcon name="link" size={20} className="text-primary-dark" />
                </Pressable>
            ) : null}
            </View>

            {soloLectura ? null : (
                <View className="mt-2 flex-row gap-2">
                    <Pressable
                        testID="wish-edit"
                        onPress={() => onEdit?.(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar: ${item.title}`}
                        className="min-h-[48px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border-2 border-border-strong bg-surface-container-lowest px-2 py-2.5 active:bg-hover-control"
                    >
                        <Text className="text-[17px] font-sans-bold text-ink">Editar</Text>
                    </Pressable>
                    <Pressable
                        testID="wish-already-have"
                        onPress={() => onAlreadyHave?.(item)}
                        accessibilityRole="button"
                        // T9a2 · S24: mueve el deseo a Recibidos; ya no borra nada.
                        accessibilityLabel={alreadyHaveLabel(item.title)}
                        className="min-h-[48px] flex-1 flex-row items-center justify-center gap-1.5 rounded-full border-2 border-primary-line-strong bg-primary-soft px-2 py-2.5 active:bg-active-soft"
                    >
                        <AppIcon name="check" size={20} className="text-primary-dark" />
                        <Text className="text-[17px] font-sans-bold text-primary-dark">Ya lo tengo</Text>
                    </Pressable>
                </View>
            )}
        </View>
    );
}

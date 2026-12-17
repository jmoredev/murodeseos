import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { CategoryTile } from '@/components/wishlist/CategoryIcon';
import type { GiftItem } from '@/components/WishlistCard';
import { formatPrice } from '@/lib/format-price';
import { categoryMeta } from '@/lib/wishlist/category';
import {
    PERSON_HEADING,
    PERSON_SIZES_EMPTY,
    personSizeRows,
    siblingsHeading,
    type WishDetailGroup,
    type WishDetailPersonSource,
} from '@/lib/wishlist/detail';
import { joinSpanish } from '@/lib/wishlist/my-list';

/**
 * Las dos piezas del detalle que hablan de **la otra persona** (08 · D1 y P6 · T5a · S16).
 *
 * - «Para quién es»: nombre, grupos y tallas. **Sin parentesco**: la decisión del propietario
 *   (S16) quita el «Tu hermano» del artboard y deja lo que la app sabe de verdad. El avatar es el
 *   emoji del perfil, que es un dato y no chrome, así que va oculto al lector de pantalla; el
 *   nombre es el texto.
 * - «Otros deseos de X»: sale **siempre que haya otros deseos** (S16), no sólo cuando al deseo
 *   abierto le falta el enlace o la nota. Cada fila lleva el tile de su categoría —con los colores de
 *   su familia— y «precio · categoría» («42,00 € · Juegos y juguetes», «Sin precio · Tecnología»),
 *   como el artboard 08 (T9b2 · S24, S25).
 */

export interface WishDetailPersonCardProps {
    person: WishDetailPersonSource | null | undefined;
    groups: readonly WishDetailGroup[];
}

export function WishDetailPersonCard({ person, groups }: WishDetailPersonCardProps) {
    const nombre = person?.display_name?.trim();
    if (!person || !nombre) return null;

    const tallas = personSizeRows(person);
    const avatar = person.avatar_url?.trim();
    const nombresDeGrupos = groups.map((grupo) => grupo.name).filter(Boolean);

    return (
        <View
            role="region"
            aria-labelledby="wish-detail-person-heading"
            className="rounded-[22px] border border-border bg-surface-container-lowest p-4 shadow-sh-1"
        >
            <Text
                nativeID="wish-detail-person-heading"
                accessibilityRole="header"
                className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
            >
                {PERSON_HEADING}
            </Text>

            <View className="mt-2.5 flex-row items-center gap-3">
                <View className="h-11 w-11 items-center justify-center rounded-full border-2 border-border-strong bg-surface">
                    {avatar ? (
                        <Text
                            className="text-[22px] leading-[26px]"
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                        >
                            {avatar}
                        </Text>
                    ) : (
                        <AppIcon
                            name="user"
                            size={22}
                            className="text-ink-2"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                    )}
                </View>
                <Text
                    testID="wish-detail-person-name"
                    className="min-w-0 flex-1 text-[20px] font-display-extrabold leading-[1.2] text-ink"
                >
                    {nombre}
                </Text>
            </View>

            <Text className="mt-2 text-[17px] leading-[1.3] font-sans text-ink-2">
                {nombresDeGrupos.length > 0
                    ? joinSpanish(nombresDeGrupos)
                    : 'No tenéis ningún grupo en común.'}
            </Text>

            <View testID="wish-detail-person-sizes" className="mt-3">
                {tallas.length > 0 ? (
                    tallas.map((fila) => (
                        <View
                            key={fila.label}
                            className="flex-row items-baseline justify-between gap-3 py-0.5"
                        >
                            <Text className="text-[17px] leading-[1.35] text-ink-2">{fila.label}</Text>
                            <Text className="text-[17px] font-sans-bold leading-[1.35] text-ink">
                                {fila.value}
                            </Text>
                        </View>
                    ))
                ) : (
                    <Text className="text-[17px] leading-[1.35] text-ink-2">{PERSON_SIZES_EMPTY}</Text>
                )}
            </View>
        </View>
    );
}

export interface WishDetailSiblingsProps {
    personName: string | null;
    siblings: readonly GiftItem[];
    onOpenSibling?: (item: GiftItem) => void;
}

export function WishDetailSiblings({ personName, siblings, onOpenSibling }: WishDetailSiblingsProps) {
    if (!personName || siblings.length === 0) return null;

    const encabezado = siblingsHeading(personName);

    return (
        <View role="region" aria-labelledby="wish-detail-siblings-heading" className="mt-4">
            <Text
                nativeID="wish-detail-siblings-heading"
                accessibilityRole="header"
                className="mb-2 text-[19px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink"
            >
                {encabezado}
            </Text>

            <View className="gap-2">
                {siblings.map((deseo) => {
                    const categoria = categoryMeta(deseo.category);
                    const precio = formatPrice(deseo.price, deseo.currency) ?? 'Sin precio';

                    return (
                        <Pressable
                            key={deseo.id}
                            testID={`wish-detail-sibling-${deseo.id}`}
                            onPress={() => onOpenSibling?.(deseo)}
                            accessibilityRole="button"
                            accessibilityLabel={`Abrir ${deseo.title}. ${precio} · ${categoria.name}.`}
                            className="min-h-[48px] flex-row items-center gap-2.5 rounded-[14px] border-[1.5px] border-border-strong bg-surface-container-lowest px-3 py-2.5 active:bg-hover-control"
                        >
                            <CategoryTile category={deseo.category} size={44} />
                            <View className="min-w-0 flex-1">
                                <Text className="text-[17px] font-sans-bold leading-[1.25] text-ink">
                                    {deseo.title}
                                </Text>
                                {/* «42,00 € · Juegos y juguetes» (08 · P6): el nombre escrito es lo
                                    que hace que la categoría no dependa del color ni del dibujo. */}
                                <Text className="text-[16px] leading-[1.3] text-ink-2">
                                    {`${precio} · ${categoria.name}`}
                                </Text>
                            </View>
                            <AppIcon name="chevron-right" size={18} className="shrink-0 text-primary-dark" />
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

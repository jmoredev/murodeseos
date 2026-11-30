import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { useToast } from '@/components/Toast';
import { openWishLink } from '@/lib/wish-link-utils';
import { STORES_HEADING, storeRows } from '@/lib/wishlist/detail';

/**
 * «Dónde comprarlo» (08 · P1): una fila por enlace, con su **dominio** y su **URL**.
 *
 * Antes el detalle pintaba el mismo chip que la tarjeta, que sólo cabe con el dominio: aquí hay
 * ancho para decir también la ruta, así que la fila lleva dos líneas y el dominio va entero (sin
 * recortar) porque es lo que dice a qué tienda se va. El nombre accesible es el del artboard
 * —«Abrir en la tienda (amazon.es): Cafetera…»— y no la URL cruda.
 *
 * Cualquier fallo al abrir se cuenta con el aviso de la app: el módulo de enlaces sólo informa.
 */
export interface WishDetailStoresProps {
    links: readonly string[];
    title: string;
}

export function WishDetailStores({ links, title }: WishDetailStoresProps) {
    const { showToast, ToastComponent } = useToast();
    const filas = storeRows(links);

    if (filas.length === 0) return null;

    const abrir = async (url: string) => {
        const resultado = await openWishLink(url);
        if (!resultado.ok) showToast(resultado.message, 'error');
    };

    return (
        <View className="mt-3">
            <Text
                accessibilityRole="header"
                className="mb-1 text-[19px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink"
            >
                {STORES_HEADING}
            </Text>

            <View className="gap-2">
                {filas.map((fila, indice) => (
                    <Pressable
                        key={`${fila.url}-${indice}`}
                        testID={`wish-detail-store-${indice}`}
                        onPress={() => abrir(fila.url)}
                        accessibilityRole="link"
                        accessibilityLabel={`Abrir en la tienda (${fila.host}): ${title}`}
                        className="min-h-[48px] flex-row items-center gap-2.5 rounded-[14px] border-[1.5px] border-border-strong bg-surface-container-lowest px-3 py-2.5 active:bg-hover-control"
                    >
                        <AppIcon name="link" size={21} className="shrink-0 text-primary-dark" />
                        <View className="min-w-0 flex-1">
                            <Text className="text-[17px] font-sans-bold leading-[1.2] text-ink">
                                {fila.host}
                            </Text>
                            <Text numberOfLines={1} className="text-[16px] leading-[1.3] text-ink-2">
                                {fila.shown}
                            </Text>
                        </View>
                        <AppIcon name="chevron-right" size={18} className="shrink-0 text-primary-dark" />
                    </Pressable>
                ))}
            </View>

            {ToastComponent}
        </View>
    );
}

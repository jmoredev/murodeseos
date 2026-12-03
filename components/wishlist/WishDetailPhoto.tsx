import React, { useEffect } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { useBackToClose } from '@/lib/use-back-to-close';

/**
 * La foto del producto en el detalle (08 · T5a · S14 y S16).
 *
 * La decisión del propietario es literal: «Arriba en el titulo se sigue mostrando el icono pero
 * dentro del deseo se muestra la foto la cual se le puede hacer clic para ampliar». Así que hay dos
 * piezas y no una:
 *
 * - `WishDetailPhoto` es la miniatura dentro de la ficha. Es un **botón**, no un adorno: se anuncia
 *   como «Ampliar la foto de …» y su objetivo táctil es de 48 px como cualquier control.
 * - `WishPhotoViewer` es la ampliación. Se cierra con su botón, con el gesto de atrás del navegador
 *   (`useBackToClose`, el mismo que cierra el detalle) y con Escape en web, que es lo que espera
 *   quien usa un teclado.
 *
 * La foto es **opcional**: un deseo sin `image_url` no pinta ni miniatura ni hueco.
 */

export interface WishDetailPhotoProps {
    uri: string;
    title: string;
    onOpen: () => void;
}

export function WishDetailPhoto({ uri, title, onOpen }: WishDetailPhotoProps) {
    return (
        <Pressable
            testID="wish-detail-photo"
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={`Ampliar la foto de ${title}`}
            className="mt-3 h-48 w-full items-center justify-center overflow-hidden rounded-[16px] border border-border bg-surface-container-low active:opacity-90"
        >
            <Image source={{ uri }} className="h-full w-full" resizeMode="cover" />
        </Pressable>
    );
}

export interface WishPhotoViewerProps {
    visible: boolean;
    uri: string;
    title: string;
    onClose: () => void;
}

export function WishPhotoViewer({ visible, uri, title, onClose }: WishPhotoViewerProps) {
    // El gesto de atrás cierra **la ampliación**, no el detalle: la capa de modales de
    // `useBackToClose` atiende siempre al de arriba.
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

    return (
        <View testID="wish-photo-viewer" className="absolute inset-0 z-50 bg-ink/95">
            <Pressable
                className="absolute inset-0 items-center justify-center p-4"
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cerrar la foto"
            >
                <Image
                    source={{ uri }}
                    className="h-full w-full"
                    resizeMode="contain"
                    accessibilityLabel={`Foto de ${title}`}
                />
            </Pressable>

            <View className="absolute right-4 top-4 items-end gap-2">
                <Pressable
                    testID="wish-photo-viewer-close"
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar la foto"
                    className="h-12 w-12 items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest active:bg-hover-control"
                >
                    <AppIcon name="x" size={20} className="text-ink" />
                </Pressable>
                <Text className="max-w-[220px] text-right text-[15px] font-sans-bold leading-[1.3] text-on-ink">
                    {title}
                </Text>
            </View>
        </View>
    );
}

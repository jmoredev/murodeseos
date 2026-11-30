import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    Pressable,
    Modal,
    ScrollView,
    BackHandler,
    Platform,
} from 'react-native';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { useBackToClose } from '@/lib/use-back-to-close';
import { GiftItem } from './WishlistCard';
import { PrimaryButton } from './ui/PrimaryButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { formatPrice } from '@/lib/format-price';
import { WishHearts } from './wishlist/MyWishCard';
import { WishDetailPersonCard, WishDetailSiblings } from './wishlist/WishDetailPerson';
import { WishDetailPhoto, WishPhotoViewer } from './wishlist/WishDetailPhoto';
import { WishDetailStores } from './wishlist/WishDetailStores';
import { priorityHearts } from '@/lib/wishlist/my-list';
import {
    celebrationLine,
    detailContextLine,
    noLinkNoNoteLine,
    wishPriorityWords,
    type WishDetailGroup,
    type WishDetailPersonSource,
} from '@/lib/wishlist/detail';

/**
 * El detalle de un deseo (artboard `08-detalle-deseo.html`, T5a · S4, S7, S14, S16).
 *
 * Es la misma hoja en móvil y el mismo diálogo de dos columnas en escritorio que ya había —la
 * decisión del propietario mantiene la forma—, con el contenido del artboard:
 *
 * - **Cabecera de contexto**: «De la lista de X» y qué fecha se acerca, con los días que faltan.
 * - **La ficha**: banda con el **icono** (nunca la foto, S14), precio, título, la ilusión con
 *   corazones y palabras en tercera persona, la nota entera y cada tienda con su dominio.
 * - **La foto, dentro y ampliable** (S16): la miniatura es un botón que abre la foto a tamaño
 *   completo, y se cierra con su botón, con atrás y con Escape.
 * - **«Para quién es»**, **«Otros deseos de X»** y, en su caso, la línea del deseo sin enlace ni
 *   nota (08 · P6).
 *
 * En escritorio la decisión —hoy los mismos botones de reserva de siempre— y la persona van a la
 * derecha, junto al deseo, como en D1. Las palabras del estado de reserva, la barra fija, la hoja
 * «¿Lo regalas tú?» y la carrera de dos reservas son T5b: aquí se conservan tal cual.
 */

export interface WishDetailModalProps {
    visible: boolean;
    item: GiftItem | null;
    onClose: () => void;
    isOwner: boolean;
    onReserve?: (item: GiftItem) => void;
    onCancelReserve?: (item: GiftItem) => void;
    /** El perfil de la persona dueña de la lista: nombre, avatar, fechas y tallas. */
    person?: WishDetailPersonSource | null;
    /** Los grupos de esa persona que puedes ver (los que tenéis en común). */
    personGroups?: readonly WishDetailGroup[];
    /** Sus otros deseos, para las filas de «Otros deseos de X». */
    siblings?: readonly GiftItem[];
    onOpenSibling?: (item: GiftItem) => void;
    /** «Hoy», para que los días que faltan se puedan probar sin depender del reloj. */
    today?: Date;
}

export function WishDetailModal({
    visible,
    item,
    onClose,
    isOwner,
    onReserve,
    onCancelReserve,
    person = null,
    personGroups = [],
    siblings = [],
    onOpenSibling,
    today,
}: WishDetailModalProps) {
    const isDesktop = useIsDesktop();
    const [fotoAmpliada, setFotoAmpliada] = useState(false);

    useEffect(() => {
        // `BackHandler` no existe en web: RNW ignora (y registra error en consola).
        if (Platform.OS === 'web' || !visible || isDesktop) return undefined;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            onClose();
            return true;
        });
        return () => sub.remove();
    }, [visible, isDesktop, onClose]);

    // Web: el gesto de atrás cierra el detalle en vez de salir de la aplicación
    // (en web no hay `BackHandler`, así que el gesto es historial del navegador).
    useBackToClose(visible, onClose);

    // La foto ampliada no sobrevive al cierre del detalle: al volver a abrirlo se empieza por la
    // ficha, no por una imagen a pantalla completa.
    useEffect(() => {
        if (!visible) setFotoAmpliada(false);
    }, [visible]);

    if (!item) return null;

    // Se calcula una vez: con el precio ya numérico, un `0` es un precio y `0,00`
    // tiene que pintarse, no caer en «Sin precio» como hacía la comprobación de
    // veracidad sobre el número.
    const priceText = formatPrice(item.price, item.currency);

    const reservationState = item.reservationState ?? 'available';
    const isReservedByMe = !isOwner && reservationState === 'reserved_by_me';
    const isReservedByOther = !isOwner && reservationState === 'reserved_by_other';
    const isAvailable = !isOwner && reservationState === 'available';

    const nombre = person?.display_name?.trim() ?? null;
    const celebracion = celebrationLine(person, today ?? new Date());
    const sinEnlaceNiNota = !item.notes && item.links.length === 0;

    const contexto = (
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
            {person?.avatar_url ? (
                <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-border-strong bg-surface">
                    <Text
                        className="text-[22px] leading-[26px]"
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                    >
                        {person.avatar_url}
                    </Text>
                </View>
            ) : null}
            <View className="min-w-0 flex-1">
                {nombre ? (
                    <Text className="text-[17px] font-display-extrabold leading-[1.25] text-ink">
                        {detailContextLine(nombre)}
                    </Text>
                ) : null}
                {celebracion ? (
                    <Text testID="wish-detail-celebration" className="mt-0.5 text-[16px] leading-[1.3] font-sans text-ink-2">
                        {celebracion}
                    </Text>
                ) : null}
            </View>
        </View>
    );

    const cerrar = (
        <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Cerrar detalle"
            className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-low active:bg-hover-control"
        >
            <AppIcon name="x" size={16} className="text-ink-2" />
        </Pressable>
    );

    /** La ficha: lo que es el deseo, en el orden invariante del artboard. */
    const ficha = (
        <View className="rounded-[22px] border border-border bg-surface-container-lowest p-3 shadow-sh-1">
            <View
                testID={`wish-detail-band-${item.id}`}
                className="h-16 flex-row items-center justify-between gap-2.5 rounded-[14px] bg-primary-soft px-3"
            >
                {/* La foto del producto no va en la banda (S14/S16): aquí siempre el icono. Su
                    icono de categoría llegará con T9. */}
                <AppIcon name="gift" size={36} className="text-primary-dark" />
                <Text
                    testID={`wish-detail-price-${item.id}`}
                    numberOfLines={1}
                    className="shrink-0 text-[18px] font-display-extrabold tracking-tight text-ink"
                >
                    {priceText ?? 'Sin precio'}
                </Text>
            </View>

            <Text
                testID="wish-detail-title"
                className="mt-2.5 text-[24px] font-display-extrabold leading-[1.18] tracking-[-0.02em] text-ink"
            >
                {item.title}
            </Text>

            <View className="mt-1.5 flex-row items-center gap-[7px]">
                <WishHearts llenos={priorityHearts(item.priority)} />
                <Text testID="wish-detail-priority" className="text-[17px] leading-[1.3] font-sans text-ink-2">
                    {wishPriorityWords(item.priority, isOwner)}
                </Text>
            </View>

            {item.imageUrl ? (
                <WishDetailPhoto uri={item.imageUrl} title={item.title} onOpen={() => setFotoAmpliada(true)} />
            ) : null}

            {item.notes ? (
                <View className="mt-3 rounded-xl border-l-[3px] border-border-strong bg-surface px-3 py-2">
                    <Text testID="wish-detail-note" className="text-[17px] leading-[1.4] font-sans text-ink-2">
                        <Text className="font-display-extrabold text-ink">Nota </Text>
                        {item.notes}
                    </Text>
                </View>
            ) : null}

            <WishDetailStores links={item.links} title={item.title} />

            {sinEnlaceNiNota && nombre ? (
                <View testID="wish-detail-empty" className="mt-3 flex-row items-start gap-2">
                    <AppIcon name="info" size={19} className="mt-[2px] shrink-0 text-primary-dark" />
                    <Text className="min-w-0 flex-1 text-[16px] leading-[1.35] font-sans text-ink-2">
                        {noLinkNoNoteLine(nombre)}
                    </Text>
                </View>
            ) : null}
        </View>
    );

    /** Las acciones de hoy, tal cual: T5b las sustituye por la barra fija con sus palabras. */
    const acciones = isOwner ? null : (
        <View className="mt-4 gap-3">
            {isAvailable && onReserve ? (
                <PrimaryButton
                    testID="wish-detail-reserve-button"
                    onPress={() => onReserve(item)}
                    accessibilityLabel="Reservar deseo"
                    className="w-full"
                >
                    Reservar
                </PrimaryButton>
            ) : null}

            {isReservedByMe && onCancelReserve ? (
                <Pressable
                    testID="wish-detail-cancel-reserve-button"
                    onPress={() => onCancelReserve(item)}
                    accessibilityRole="button"
                    accessibilityLabel="Cancelar reserva"
                    className="w-full items-center justify-center rounded-full bg-surface-container-high py-3.5 active:opacity-80"
                >
                    <Text className="text-xs font-sans-bold uppercase tracking-widest text-ink-2">
                        Cancelar reserva
                    </Text>
                </Pressable>
            ) : null}

            {isReservedByOther ? (
                <View className="w-full items-center justify-center rounded-full bg-surface-container-low py-3.5 opacity-70">
                    <Text className="text-xs font-sans-bold uppercase tracking-widest text-ink-2">
                        Reservado por otro usuario
                    </Text>
                </View>
            ) : null}

            {reservationState === 'unknown' ? (
                <View className="w-full items-center justify-center rounded-full bg-surface-container-low py-3.5 opacity-70">
                    <Text className="text-xs font-sans-bold uppercase tracking-widest text-ink-2">
                        Estado de reserva no disponible
                    </Text>
                </View>
            ) : null}
        </View>
    );

    const persona = <WishDetailPersonCard person={person} groups={personGroups} />;
    const otros = (
        <WishDetailSiblings
            personName={nombre}
            siblings={siblings.filter((otro) => otro.id !== item.id)}
            onOpenSibling={onOpenSibling}
        />
    );

    const columnaDerecha = isDesktop ? (
        <View className="w-[340px] shrink-0 border-l border-border">
            <ScrollView className="px-5 py-4" keyboardShouldPersistTaps="handled">
                {acciones}
                {nombre ? <View className="mt-4">{persona}</View> : null}
                {otros}
            </ScrollView>
        </View>
    ) : null;

    return (
        <Modal
            visible={visible}
            animationType={isDesktop ? 'fade' : 'slide'}
            transparent
            onRequestClose={onClose}
            testID="wish-detail-modal"
        >
            <View
                className={`flex-1 ${isDesktop ? 'items-center justify-center px-4 bg-on-surface/40' : 'justify-end bg-on-surface/40'}`}
            >
                {isDesktop ? (
                    <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Cerrar" />
                ) : null}

                <View
                    className={
                        isDesktop
                            ? 'relative z-10 flex max-h-[90vh] w-full max-w-[880px] flex-col overflow-hidden rounded-3xl bg-surface-container-lowest shadow-sh-dialog'
                            : 'flex max-h-[92%] flex-col bg-surface-container-lowest rounded-t-[28px] shadow-sh-sheet'
                    }
                    style={
                        isDesktop
                            ? { maxHeight: '90dvh' as any } // fallback: la clase queda en `max-h-[90vh]`
                            : {
                                  // Antes `pb-6` (24px) no cubría la barra de inicio de un iPhone
                                  // (~34px). En escritorio `env()` = 0px → 1.5rem, el valor de hoy.
                                  // Cast `any`: calc CSS de RNW fuera de `DimensionValue`.
                                  paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' as any,
                              }
                    }
                >
                    <View className="flex-row items-center gap-3 px-5 pb-3 pt-4">
                        {contexto}
                        {cerrar}
                    </View>

                    {isDesktop ? (
                        <View className="min-h-0 flex-1 flex-row">
                            <ScrollView className="min-w-0 flex-1 px-5 pb-5" keyboardShouldPersistTaps="handled">
                                {ficha}
                            </ScrollView>
                            {columnaDerecha}
                        </View>
                    ) : (
                        <ScrollView className="px-5 pb-4" keyboardShouldPersistTaps="handled">
                            {ficha}
                            {nombre ? <View className="mt-4">{persona}</View> : null}
                            {otros}
                            {acciones}
                        </ScrollView>
                    )}
                </View>

                {item.imageUrl ? (
                    <WishPhotoViewer
                        visible={fotoAmpliada}
                        uri={item.imageUrl}
                        title={item.title}
                        onClose={() => setFotoAmpliada(false)}
                    />
                ) : null}
            </View>
        </Modal>
    );
}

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
import { CategoryIcon } from './wishlist/CategoryIcon';
import { categoryMeta } from '@/lib/wishlist/category';
import { WishDetailPersonCard, WishDetailSiblings } from './wishlist/WishDetailPerson';
import { WishDetailPhoto, WishPhotoViewer } from './wishlist/WishDetailPhoto';
import { WishDetailStores } from './wishlist/WishDetailStores';
import { priorityHearts, type OwnWishVisibility } from '@/lib/wishlist/my-list';
import {
    celebrationLine,
    detailContextLine,
    noLinkNoNoteLine,
    wishPriorityWords,
    type WishDetailGroup,
    type WishDetailPersonSource,
} from '@/lib/wishlist/detail';
import { reservationPanel } from '@/lib/wishlist/reservation';
import { alreadyHaveLabel } from '@/lib/wishlist/received';

/**
 * El detalle de un deseo (artboard `08-detalle-deseo.html`, T5a · S4, S7, S14, S16).
 *
 * Es la misma hoja en móvil y el mismo diálogo de dos columnas en escritorio que ya había —la
 * decisión del propietario mantiene la forma—, con el contenido del artboard:
 *
 * - **Cabecera de contexto**: «De la lista de X» y qué fecha se acerca, con los días que faltan.
 * - **La ficha**: banda con el **icono de su categoría** y el precio, el título (`wish-detail-title`),
 *   la ilusión con corazones y **palabras en tercera persona** («Le gustaría», «Le hace mucha
 *   ilusión»: `wishPriorityWords`), la nota **entera** —no recortada— y cada tienda en su fila con el
 *   **dominio entero y la URL** sin esquema (`WishDetailStores`, nombre accesible «Abrir en la
 *   tienda (amazon.es): …»). La banda toma el fondo de la familia de la categoría y escribe su
 *   nombre debajo del precio, igual para el deseo propio y para el ajeno (T9b2 · S25: los amigos
 *   también la ven).
 * - **La foto, dentro y ampliable** (S16): la miniatura es un botón que abre la foto a tamaño
 *   completo, y se cierra con su botón, con atrás y con Escape.
 * - **«Para quién es»**, **«Otros deseos de X»** y, en su caso, la línea del deseo sin enlace ni
 *   nota (08 · P6).
 *
 * En escritorio la decisión —con su estado dicho con palabras— y la persona van a la derecha,
 * junto al deseo, como en D1; en móvil la decisión es una **barra fija al pie** que no se mueve
 * aunque la nota y las tiendas sean largas (08 · P1, P3, P4, T5b · S16):
 *
 * - **Libre**: «Lo regalo yo» y «Solo tú verás «Lo regalas tú». El grupo solo verá que está
 *   reservado.»
 * - **Tuyo**: el aviso verde «Lo regalas tú» y «Dejar de reservarlo», que se deshace sin
 *   confirmación. Sin fecha: el propietario descartó «Reservado el <fecha>» (S16).
 * - **De otra persona**: «Ya lo regala otra persona», «No puedes reservarlo» y por qué —sin nombre
 *   nunca: el estado sólo distingue «es mía» de «no lo es».
 *
 * Las palabras viven en `lib/wishlist/reservation.ts`; la confirmación al reservar, en
 * `components/wishlist/ReserveConfirmSheet.tsx`, que abre la pantalla.
 *
 * **El deseo propio** (`isOwner`, 08 · P5, D2, T5c) no tiene hueco para reservas: ni estado, ni
 * gris, ni icono. En su lugar, el aviso de sorpresa dicho con palabras, «¿Quién puede verlo?» con
 * «Cambiar los grupos», y «Editar» / «Ya lo tengo». En escritorio la cabecera dice «De tu lista», la
 * visibilidad y el aviso van a la columna derecha y las acciones, al pie del diálogo.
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
    /** Deseo propio: quién lo ve (`ownWishVisibility`). */
    ownerVisibility?: OwnWishVisibility | null;
    /** Deseo propio: «Editar» y «Cambiar los grupos». Sin él no se ofrecen. */
    onEdit?: (item: GiftItem) => void;
    /** Deseo propio: «Ya lo tengo». Sin él no se ofrece. */
    onAlreadyHave?: (item: GiftItem) => void;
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
    ownerVisibility = null,
    onEdit,
    onAlreadyHave,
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

    // La categoría da el fondo y el trazo de la banda y su nombre (T9b2 · S24, S25). Una clave
    // desconocida se lee como «Otro regalo».
    const categoria = categoryMeta(item.category);

    const reservationState = item.reservationState ?? 'available';
    const isReservedByMe = !isOwner && reservationState === 'reserved_by_me';

    const panel = isOwner ? null : reservationPanel(reservationState);
    // En la lista de un miembro del tour no hay acciones que ofrecer: reservar escribe en la base de
    // datos y esos deseos no existen allí. El estado se sigue diciendo igual; sin botón, sin barra.
    const accionHandler = panel?.action?.kind === 'cancel' ? onCancelReserve : onReserve;
    const accionVisible = !!panel?.action && !!accionHandler;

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
                {isOwner && isDesktop ? (
                    // 08 · D2: el kicker de la ventana sobre «Mi lista». En el móvil (P5) no hay.
                    <Text
                        testID="wish-detail-owner-context"
                        className="text-[15px] font-sans-bold uppercase tracking-[0.06em] text-ink-2"
                    >
                        De tu lista
                    </Text>
                ) : null}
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
                className={`h-16 flex-row items-center justify-between gap-2.5 rounded-[14px] px-3 ${categoria.background}`}
            >
                {/* La foto del producto no va en la banda (S14/S16): aquí va el icono de su
                    categoría, con el trazo de su familia. */}
                <CategoryIcon category={item.category} size={36} />
                <View className="min-w-0 shrink items-end">
                    <Text
                        testID={`wish-detail-price-${item.id}`}
                        numberOfLines={1}
                        className="text-[18px] font-display-extrabold tracking-tight text-ink"
                    >
                        {priceText ?? 'Sin precio'}
                    </Text>
                    {/* El nombre de la categoría, debajo del precio (§10.5). El color y el dibujo
                        nunca van solos (§9.2), y el amigo la ve igual que el dueño (S25). */}
                    <Text
                        testID={`wish-detail-category-${item.id}`}
                        numberOfLines={1}
                        className="mt-[3px] text-[16px] font-sans-bold text-ink-2"
                    >
                        {categoria.name}
                    </Text>
                </View>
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

            {/* «Pregúntale a X» es del deseo ajeno: en el tuyo no hay a quién preguntarle. */}
            {!isOwner && sinEnlaceNiNota && nombre ? (
                <View testID="wish-detail-empty" className="mt-3 flex-row items-start gap-2">
                    <AppIcon name="info" size={19} className="mt-[2px] shrink-0 text-primary-dark" />
                    <Text className="min-w-0 flex-1 text-[16px] leading-[1.35] font-sans text-ink-2">
                        {noLinkNoNoteLine(nombre)}
                    </Text>
                </View>
            ) : null}
        </View>
    );

    /**
     * La decisión de la ficha (08 · P1, P3, P4): el estado con palabras, la explicación cuando no
     * hay acción y la acción de la barra. Se pinta igual en la hoja del móvil y en la tarjeta de la
     * columna derecha del escritorio.
     */
    const decision = panel ? (
        <View testID="wish-detail-reservation" className="gap-1">
            {panel.banner ? (
                <View
                    testID={isReservedByMe ? 'wish-detail-reserved-by-me' : 'wish-detail-reserved-by-other'}
                    className={`flex-row items-center gap-2.5 rounded-[14px] border px-3 py-2 ${
                        isReservedByMe
                            ? 'border-accent-line bg-accent-soft'
                            : 'border-border-strong bg-surface-container-high'
                    }`}
                >
                    <AppIcon
                        name={isReservedByMe ? 'check' : 'lock'}
                        size={22}
                        className={isReservedByMe ? 'text-accent' : 'text-ink-2'}
                    />
                    <Text
                        className={`min-w-0 flex-1 text-[17px] font-sans-bold leading-[1.25] ${
                            isReservedByMe ? 'text-accent-ink' : 'text-ink'
                        }`}
                    >
                        {panel.banner}
                    </Text>
                </View>
            ) : null}

            {panel.note ? (
                <Text
                    testID="wish-detail-reservation-note"
                    className="mt-0.5 text-[16.5px] leading-[1.35] font-sans text-ink-2"
                >
                    {panel.note}
                </Text>
            ) : null}

            {panel.blocked ? (
                <View testID="wish-detail-reservation-blocked" className="flex-row items-start gap-2.5">
                    <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-border-strong bg-surface-container-high">
                        <AppIcon name="lock" size={21} className="text-ink-2" />
                    </View>
                    <View className="min-w-0 flex-1">
                        <Text className="text-[17px] font-sans-bold leading-[1.25] text-ink">
                            {panel.blocked.title}
                        </Text>
                        <Text className="mt-0.5 text-[16.5px] leading-[1.35] font-sans text-ink-2">
                            {panel.blocked.detail}
                        </Text>
                    </View>
                </View>
            ) : null}

            {accionVisible && panel.action ? (
                <>
                    {panel.action.kind === 'reserve' ? (
                        <PrimaryButton
                            testID="wish-detail-reserve-button"
                            onPress={() => accionHandler?.(item)}
                            accessibilityLabel={panel.action.label}
                            className="mt-1 w-full"
                        >
                            {panel.action.label}
                        </PrimaryButton>
                    ) : (
                        <Pressable
                            testID="wish-detail-cancel-reserve-button"
                            onPress={() => accionHandler?.(item)}
                            accessibilityRole="button"
                            accessibilityLabel={panel.action.label}
                            className="mt-1 min-h-[52px] w-full flex-row items-center justify-center gap-2 rounded-full border-2 border-border-strong bg-surface-container-high px-5 active:bg-hover-control"
                        >
                            {/* El icono de deshacer del artboard: Feather no trae `undo`, así que
                                se usa `rotate-ccw`, el mismo gesto con la misma lectura. */}
                            <AppIcon name="rotate-ccw" size={21} className="text-ink-2" />
                            <Text className="text-[17px] font-sans-bold text-ink">{panel.action.label}</Text>
                        </Pressable>
                    )}

                    {panel.hint ? (
                        <View testID="wish-detail-reservation-hint" className="mt-1.5 flex-row items-start gap-2">
                            <AppIcon name="info" size={18} className="mt-[1px] shrink-0 text-ink-2" />
                            <Text className="min-w-0 flex-1 text-[16px] leading-[1.3] font-sans text-ink-2">
                                {panel.hint}
                            </Text>
                        </View>
                    ) : null}
                </>
            ) : null}
        </View>
    ) : null;

    /** La barra fija del móvil: un solo trabajo, siempre al alcance (08 · P1, P3, P4). */
    const barraFija =
        !isDesktop && decision && (panel?.banner || panel?.blocked || accionVisible) ? (
            <View
                testID="wish-detail-action-bar"
                className="border-t border-border bg-surface px-4 pt-2.5 shadow-sh-bar"
                style={{
                    // En escritorio `env()` = 0px → 1rem; en un iPhone suma su barra de inicio.
                    // Cast `any`: calc CSS de RNW fuera de `DimensionValue`.
                    paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' as any,
                }}
            >
                {decision}
            </View>
        ) : null;

    const decisionEscritorio = isDesktop && decision ? (
        <View className="rounded-[18px] border border-border bg-surface-container-lowest p-3.5 shadow-sh-1">
            {/* En escritorio la decisión es una tarjeta con su encabezado (08 · D1). */}
            {accionVisible && panel?.action?.kind === 'reserve' ? (
                <>
                    <Text className="text-[21px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink">
                        Este regalo está libre
                    </Text>
                    <Text className="mt-1 text-[17px] leading-[1.4] font-sans text-ink-2">
                        Resérvalo y nadie más del grupo lo comprará.
                    </Text>
                </>
            ) : null}
            <View className="gap-1">{decision}</View>
        </View>
    ) : null;

    /** El aviso de sorpresa del deseo propio (08 · P5; en escritorio, sin la segunda frase, D2). */
    const sorpresa = isOwner ? (
        <View
            testID="wish-detail-surprise"
            className="flex-row items-start gap-[9px] rounded-[14px] bg-accent-soft px-3 py-2"
        >
            <AppIcon
                name="info"
                size={20}
                className="mt-0.5 shrink-0 text-accent"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="min-w-0 flex-1 text-[17px] leading-[1.32] font-sans text-accent-ink">
                Tus regalos son sorpresa: aquí no verás si alguien lo ha reservado, ni quién.
                {isDesktop ? null : (
                    <>
                        {' '}
                        <Text className="font-sans-bold">Ni siquiera un hueco en blanco.</Text>
                    </>
                )}
            </Text>
        </View>
    ) : null;

    /** «¿Quién puede verlo?» del deseo propio (08 · P5, D2). */
    const quienLoVe =
        isOwner && ownerVisibility ? (
            <View
                testID="wish-detail-visibility"
                className="rounded-[18px] border border-border bg-surface-container-lowest p-3.5 shadow-sh-1"
            >
                <Text
                    accessibilityRole="header"
                    className="text-[19px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink"
                >
                    ¿Quién puede verlo?
                </Text>
                <View className="mt-2 flex-row items-start gap-2">
                    <AppIcon name="eye" size={20} className="mt-0.5 shrink-0 text-ink-2" />
                    <View className="min-w-0 flex-1">
                        <Text className="text-[17px] font-sans-bold leading-[1.3] text-ink">
                            {ownerVisibility.line}
                        </Text>
                        {ownerVisibility.notSeen ? (
                            <Text className="mt-0.5 text-[16px] leading-[1.3] font-sans text-ink-2">
                                {ownerVisibility.notSeen}
                            </Text>
                        ) : null}
                    </View>
                </View>
                {onEdit ? (
                    <Pressable
                        testID="wish-detail-change-groups"
                        onPress={() => onEdit(item)}
                        accessibilityRole="button"
                        className="mt-1.5 min-h-[44px] self-start justify-center rounded-full px-1 active:bg-hover-control"
                    >
                        <Text className="text-[17px] font-sans-bold text-primary-dark underline">
                            Cambiar los grupos
                        </Text>
                    </Pressable>
                ) : null}
            </View>
        ) : null;

    /** «Editar» y «Ya lo tengo» del deseo propio: «Editar deseo» en escritorio (08 · D2). */
    const accionesPropias =
        isOwner && (onEdit || onAlreadyHave) ? (
            <View className="flex-row gap-2">
                {onEdit ? (
                    <Pressable
                        testID="wish-detail-edit"
                        onPress={() => onEdit(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar: ${item.title}`}
                        className={`min-h-[52px] flex-row items-center justify-center gap-1.5 rounded-full border-2 border-border-strong bg-surface-container-lowest px-5 active:bg-hover-control ${
                            isDesktop ? '' : 'flex-1'
                        }`}
                    >
                        <AppIcon name="edit-2" size={19} className="text-ink" testID="wish-detail-edit-icon" />
                        <Text className="text-[17px] font-sans-bold text-ink">
                            {isDesktop ? 'Editar deseo' : 'Editar'}
                        </Text>
                    </Pressable>
                ) : null}
                {onAlreadyHave ? (
                    <Pressable
                        testID="wish-detail-already-have"
                        onPress={() => onAlreadyHave(item)}
                        accessibilityRole="button"
                        // T9a2 · S24: el deseo se mueve a Recibidos, no se borra.
                        accessibilityLabel={alreadyHaveLabel(item.title)}
                        className={`min-h-[52px] flex-row items-center justify-center gap-1.5 rounded-full border-2 border-primary-line-strong bg-primary-soft px-5 active:bg-active-soft ${
                            isDesktop ? '' : 'flex-1'
                        }`}
                    >
                        <AppIcon name="check" size={20} className="text-primary-dark" />
                        <Text className="text-[17px] font-sans-bold text-primary-dark">Ya lo tengo</Text>
                    </Pressable>
                ) : null}
            </View>
        ) : null;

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
                {decisionEscritorio}
                {quienLoVe}
                {sorpresa ? <View className={quienLoVe ? 'mt-3' : ''}>{sorpresa}</View> : null}
                {nombre ? <View className={decisionEscritorio ? 'mt-4' : ''}>{persona}</View> : null}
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
                                  // La barra fija del pie se lleva su propio respiro y su
                                  // `env(safe-area-inset-bottom)`; si el contenedor sumara también
                                  // el suyo quedaría un hueco bajo la barra. Sin barra (deseo
                                  // propio, T5c) se conserva el respiro de siempre: antes `pb-6`
                                  // (24px) no cubría la barra de inicio de un iPhone (~34px), y en
                                  // escritorio `env()` = 0px → 1.5rem. Cast `any`: calc CSS de RNW
                                  // fuera de `DimensionValue`.
                                  paddingBottom: (barraFija
                                      ? 0
                                      : 'calc(1.5rem + env(safe-area-inset-bottom))') as any,
                              }
                    }
                >
                    <View className="flex-row items-center gap-3 px-5 pb-3 pt-4">
                        {contexto}
                        {cerrar}
                    </View>

                    {isDesktop ? (
                        <>
                            <View className="min-h-0 flex-1 flex-row">
                                <ScrollView className="min-w-0 flex-1 px-5 pb-5" keyboardShouldPersistTaps="handled">
                                    {ficha}
                                </ScrollView>
                                {columnaDerecha}
                            </View>
                            {accionesPropias ? (
                                // 08 · D2: las acciones del deseo propio, al pie del diálogo.
                                <View className="flex-row justify-end border-t border-border px-5 py-3.5">
                                    {accionesPropias}
                                </View>
                            ) : null}
                        </>
                    ) : (
                        <>
                            <ScrollView className="px-5 pb-4" keyboardShouldPersistTaps="handled">
                                {ficha}
                                {sorpresa ? <View className="mt-3">{sorpresa}</View> : null}
                                {quienLoVe ? <View className="mt-3">{quienLoVe}</View> : null}
                                {accionesPropias ? <View className="mt-4">{accionesPropias}</View> : null}
                                {nombre ? <View className="mt-4">{persona}</View> : null}
                                {otros}
                            </ScrollView>
                            {barraFija}
                        </>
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

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { View, Text, Pressable, TextInput, Modal, ScrollView, Platform, Image, KeyboardAvoidingView, BackHandler } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase'
import {
    buildWishImageStoragePath,
    pickWishImageAsset,
    resolveWishImageUploadPayload,
} from '@/lib/wish-image-upload'
import { normalizeWishLinks } from '@/lib/wish-link-utils'
import { draftFromShare, mergeUntouchedWishFields, takePendingDraft, takePendingShare, type WishDraftFields } from '@/lib/share-draft'
import { requestProductDraft } from '@/lib/extract-product-client'
import { useKeyboardInset } from '@/lib/use-keyboard-inset'
import { useIsDesktop } from '@/lib/use-is-desktop'
import { useBackToClose } from '@/lib/use-back-to-close'
import type { GiftItem, Priority } from './WishlistCard'
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon'
import { notifyWishAdded } from '@/lib/notification-utils'
import { ConfirmModal } from './ConfirmModal'
import { useTourTarget } from '@/components/tour/TourTargetProvider'
import { useToast } from './Toast'
import { filterPriceInputText, formatPrice, parsePriceInput, toCurrencyCode, toPriceNumber } from '@/lib/format-price'
import { PrimaryButton } from '@/components/ui/PrimaryButton'
import { ProfileSelect } from '@/components/profile/ProfileSelect'
import { MyWishCard } from '@/components/wishlist/MyWishCard'
import { MyListSkeleton } from '@/components/wishlist/MyListSkeleton'
import { MyListSidebar } from '@/components/wishlist/MyListSidebar'
import {
    MY_LIST_SORT_OPTIONS,
    myListSubtitle,
    sortMyWishes,
    visibilityLine,
    type MyListSort,
} from '@/lib/wishlist/my-list'

/**
 * Las monedas que ofrece el formulario. La última **borra** la moneda: el precio se pinta como
 * número pelado, que es lo correcto cuando no se sabe (filas viejas, `$` ambiguo).
 */
const MONEDAS = [
    { codigo: 'EUR', etiqueta: '€ EUR' },
    { codigo: 'USD', etiqueta: 'US$' },
    { codigo: 'GBP', etiqueta: '£' },
    { codigo: 'ARS', etiqueta: 'ARS' },
    { codigo: 'MXN', etiqueta: 'MXN' },
    { codigo: '', etiqueta: 'Sin moneda' },
] as const;

/**
 * Acción secundaria del bloque de imagen.
 *
 * La forma es la MISMA que el botón secundario de la app (superficie tonal con
 * anillo), y existe porque el control de la foto dejó de ser un `PrimaryButton`:
 * usar el degradado de la acción principal para algo secundario es lo que hacía que
 * pareciera «demasiado grande para lo que es».
 *
 * Las etiquetas son cortas a propósito («Añadir foto», «Cambiar», «Quitar»). La
 * anterior, «Elegir de la galería», era larga —y es la que se recortaba en un panel
 * estrecho—; además en web lo que abre es el diálogo de archivos, no una galería. El
 * nombre accesible **contiene la etiqueta visible** y dice sobre qué actúa, que es lo
 * que necesita quien usa un lector de pantalla.
 *
 * Nota: la forma está repetida en la tarjeta («Ya lo tengo») y aquí. Extraer un
 * `SecondaryButton` compartido queda anotado como trabajo posterior en la ficha.
 */
function ImageAction({ label, icon, onPress, disabled, accessibilityLabel }: {
    label: string
    icon: AppIconName
    onPress: () => void
    disabled?: boolean
    accessibilityLabel: string
}) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            className={`min-h-[44px] w-full rounded-full bg-surface-container-high ring-1 ring-outline-variant/15 items-center justify-center flex-row gap-2 px-4 active:opacity-80 ${disabled ? 'opacity-50' : ''}`}
        >
            <AppIcon name={icon} size={14} className="text-on-surface" />
            <Text className="text-xs font-sans-bold text-on-surface uppercase tracking-[0.05em]">{label}</Text>
        </Pressable>
    )
}

export interface WishListTabProps {
    userId: string;
    /**
     * Deseos de demostración del tour (S4, D1). Con esto puesto la lista pinta estos deseos y **no**
     * consulta ni escribe: ni Supabase, ni reservas, ni el formulario de edición. Lo decide la lista,
     * no el tour: quien la usa sólo pasa los datos.
     */
    demoData?: { wishes: readonly GiftItem[] };
}

export function WishListTab({ userId, demoData }: WishListTabProps) {
    const demoWishes = demoData?.wishes;
    // Objetivos del tour (S3, S7): la lista y el botón de añadir. Se registran siempre —también
    // cuando el tour no está activo— porque el registro es inerte sin proveedor: cuesta dos props y
    // evita que el tour dependa de que la pantalla se monte dos veces.
    const objetivoLista = useTourTarget('deseos-lista');
    const objetivoAgregar = useTourTarget('deseos-agregar');
    const [items, setItems] = useState<GiftItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<GiftItem | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [sortBy, setSortBy] = useState<MyListSort>('ilusion');
    const [userGroups, setUserGroups] = useState<{ id: string; name: string; icon: string }[]>([]);
    const isDesktop = useIsDesktop();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    // En web `KeyboardAvoidingView` no encoge: estimamos el solape del teclado
    // con `visualViewport` y lo sumamos al padding inferior del formulario móvil.
    // En desktop (y fuera de web) devuelve 0, así que el padding queda intacto.
    const keyboardInset = useKeyboardInset(Platform.OS === 'web' && !isDesktop);

    const [formData, setFormData] = useState<Partial<GiftItem>>({});
    // El precio vive en dos sitios a propósito: como **número** en los datos, y como
    // **texto que se está tecleando** aquí. Sin esta separación no se puede escribir
    // «12,» camino de «12,50»: el número no guarda la coma a medias.
    const [priceInput, setPriceInput] = useState('');
    const [priceError, setPriceError] = useState<string | null>(null);
    const { showToast, ToastComponent } = useToast();
    const [itemToDelete, setItemToDelete] = useState<GiftItem | null>(null);
    const webImageInputRef = useRef<HTMLInputElement | null>(null);
    // La **sesión del formulario**: sube cada vez que se abre uno. Sirve para saber a qué
    // formulario pertenece una respuesta que llega tarde —la extracción de un compartir puede
    // volver cuando el usuario ya cerró ese deseo y abrió otro, y ese otro no es suyo.
    const formSessionRef = useRef(0);

    useEffect(() => {
        // `BackHandler` no existe en web: RNW ignora (y registra error en consola).
        if (Platform.OS === 'web' || isDesktop || !isFormOpen) return undefined;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            if (isSaving) return true;
            setIsFormOpen(false);
            return true;
        });
        return () => sub.remove();
    }, [isFormOpen, isDesktop, isSaving]);

    // Web: el gesto de atrás cierra el formulario en vez de salir de la aplicación.
    // Con el guardado en curso no se cierra (igual que la ✕ y que el atrás nativo,
    // más arriba), y se retira la entrada de historial al cerrarlo con la UI.
    useBackToClose(isFormOpen, () => {
        if (!isSaving) setIsFormOpen(false);
    });

    // Cargar items desde Supabase
    useEffect(() => {
        // Con datos de demostración no se pregunta nada: la lista ya tiene lo que va a pintar, y
        // pedir los reales encima sería mezclar los deseos del tour con los de la cuenta.
        if (demoWishes) return;

        const fetchItems = async () => {
            if (!userId) return;

            try {
                // Parallelize wishlist items and group memberships fetching
                const [wishlistResult, groupsResult] = await Promise.all([
                    supabase
                        .from('wishlist_items')
                        .select('*')
                        .eq('user_id', userId)
                        .order('title', { ascending: true }),
                    supabase
                        .from('group_members')
                        .select('group_id, groups(id, name, icon)')
                        .eq('user_id', userId)
                ]);

                if (wishlistResult.error) throw wishlistResult.error;
                
                const data = wishlistResult.data;
                const groupsData = groupsResult.data;

                if (groupsData) {
                    const mappedGroups = groupsData.map((gm: any) => ({
                        id: gm.groups.id,
                        name: gm.groups.name,
                        icon: gm.groups.icon
                    }));
                    setUserGroups(mappedGroups);
                }

                const mappedItems: GiftItem[] = (data || []).map(item => ({
                    id: item.id,
                    title: item.title,
                    links: item.links || [],
                    imageUrl: item.image_url,
                    price: toPriceNumber(item.price_numeric),
                    currency: toCurrencyCode(item.currency),
                    notes: item.notes,
                    priority: item.priority as Priority,
                    excludedGroupIds: item.excluded_group_ids || [],
                    // La fecha de alta la usa el orden «Más recientes» de Mi lista.
                    createdAt: item.created_at ?? undefined,
                }));

                setItems(mappedItems);
            } catch (error) {
                console.error('Error fetching wishlist items:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchItems();
    }, [userId, demoWishes]);

    // Estado inicial de un deseo nuevo. Vive aparte de `openForm` porque un compartir abre el
    // formulario con el borrador ya puesto: el formulario arranca en un sitio, no en dos.
    const startNewWish = (draft: WishDraftFields) => {
        // Cada apertura estrena sesión, y este es el único sitio de los deseos nuevos: lo que
        // estrena la marca es abrir el formulario, no lo que llegue después.
        formSessionRef.current += 1;
        setEditingItem(null);
        setFormData({
            title: draft.title ?? '',
            links: draft.links ?? [],
            imageUrl: draft.imageUrl,
            priority: 'medium',
            notes: draft.notes ?? '',
            price: null,
            // Un deseo nuevo arranca en EUR —es el caso normal y lo eligió el propietario—, salvo
            // que lo compartido traiga una moneda explícita: un `$` ambiguo llega como `null`, y
            // ahí «no se sabe» se respeta en vez de taparlo con EUR.
            currency: draft.currency === undefined ? 'EUR' : (toCurrencyCode(draft.currency) ?? ''),
            excludedGroupIds: [],
        });
        setPriceInput(draft.priceText ?? '');
        setPriceError(null);
        setIsFormOpen(true);
    };

    // Un compartir del sistema abre el deseo ya mismo: si esperáramos a la extracción, el
    // usuario vería la lista de siempre y creería que compartir no hizo nada.
    // Va en el **foco** y no en el montaje: volver de `/wishlist/add` devuelve a esta misma lista
    // ya montada, y un efecto de montaje no se vuelve a ejecutar. Un borrador que dejó esa
    // pantalla se consume al volver, que es justo cuando llega.
    useFocusEffect(useCallback(() => {
        if (!userId) return undefined;

        // El borrador que dejó la pantalla del enlace (`/wishlist/add`) llega **antes** que el
        // compartir: esa pantalla ya decidió si hay enlace y qué se pudo leer, así que acá no se
        // vuelve a preguntar la página (cada extracción gasta cuota) ni se lee el compartir. Un
        // borrador vacío también es un borrador: significa «abre el formulario vacío».
        const draft = takePendingDraft();
        if (draft) {
            // Se consume una sola vez por la misma razón que el compartir: es una fuente externa
            // y un inicializador de `useState` la consumiría dos veces bajo StrictMode.
            // Ya no hace falta el `disable` de `react-hooks/set-state-in-effect`: este cuerpo es
            // el callback del foco, no el de un `useEffect`, y la regla no lo inspecciona.
            startNewWish(draft);
            return undefined;
        }

        const payload = takePendingShare();
        if (!payload) return undefined;

        const prefilled = draftFromShare(payload);
        // El compartir es una fuente externa que se consume **una sola vez**, así que no hay
        // render del que derivarlo: un inicializador de `useState` lo consumiría dos veces bajo
        // StrictMode y la segunda leería `null`. El efecto de foco es el único sitio donde se
        // aplica una vez, y es lo que pide el formulario abierto al instante.
        startNewWish(prefilled);
        // La respuesta de la red llega a **este** formulario o a ninguno: si el usuario lo cerró
        // y abrió otro deseo, la sesión ya no es esta y lo extraído no es suyo.
        const sesionDelCompartir = formSessionRef.current;

        // Sin enlace no hay página que leer: lo compartido es todo lo que hay.
        if (!payload.url) return undefined;

        let cancelled = false;

        void requestProductDraft(payload.url).then((result) => {
            // El deseo ya está abierto; con la pestaña cerrada no hay a quién contarle nada. Y si
            // la sesión cambió, el formulario abierto es otro: no se le toca nada, ni siquiera
            // para avisar de un fallo de una página que el usuario ya no está viendo.
            if (cancelled || formSessionRef.current !== sesionDelCompartir) return;

            if (result.status === 'unavailable') {
                // El enlace nunca se pierde (S2, S5): se explica el hueco y se completa a mano.
                showToast('No pudimos leer la página. Completa los datos a mano.', 'error');
                return;
            }

            const extracted: WishDraftFields = {
                title: result.draft.title ?? undefined,
                imageUrl: result.draft.imageUrl ?? undefined,
                priceText: result.draft.priceText ?? undefined,
                currency: result.draft.currency,
            };

            // La extracción tarda y el formulario está abierto: solo se rellena lo que el
            // usuario no tocó desde el borrador instantáneo.
            setFormData((current) => {
                const merged = mergeUntouchedWishFields({
                    current: {
                        title: current.title ?? '',
                        notes: current.notes ?? '',
                        imageUrl: current.imageUrl ?? '',
                        links: current.links ?? [],
                    },
                    prefilled,
                    extracted,
                });

                return {
                    ...current,
                    title: merged.title ?? '',
                    notes: merged.notes ?? '',
                    imageUrl: merged.imageUrl ?? '',
                    links: merged.links ?? [],
                };
            });

            // El precio vive aparte porque es texto que se está tecleando.
            setPriceInput((current) => mergeUntouchedWishFields({
                current: { priceText: current },
                prefilled,
                extracted,
            }).priceText ?? '');
        });

        return () => {
            cancelled = true;
        };
        // `startNewWish` y `showToast` se rearman en cada render y aquí solo escriben estado;
        // con `userId` alcanza para que el compartir se consuma una vez por foco.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]));

    // El orden de la lista vive en `lib/wishlist/my-list.ts`: la pantalla no reimplementa el
    // contrato («Más ilusión» por defecto, y cada orden desempata por título).
    const sortedItems = sortMyWishes(items, sortBy);

    const openForm = (item?: GiftItem) => {
        // Un deseo nuevo arranca igual que uno que llega compartido, solo que sin borrador.
        if (!item) {
            startNewWish({});
            return;
        }

        // Un deseo que se edita también estrena sesión: es otro formulario, no el del compartir.
        formSessionRef.current += 1;
        setEditingItem(item);
        setFormData({ ...item });
        // Se precarga el número ya formateado, que es como aparece en la tarjeta.
        setPriceInput(formatPrice(item.price) ?? '');
        setPriceError(null);
        setIsFormOpen(true);
    };

    const toggleExcludedGroup = (groupId: string) => {
        setFormData(prev => {
            const current = (prev.excludedGroupIds || []) as string[];
            const next = current.includes(groupId)
                ? current.filter(id => id !== groupId)
                : [...current, groupId];
            return { ...prev, excludedGroupIds: next };
        });
    };

    const uploadWishImageSource = async (source: File | import('expo-image-picker').ImagePickerAsset) => {
        if (!userId) return;
        setIsUploading(true);
        try {
            const { body, contentType, extension } = await resolveWishImageUploadPayload(source);
            const path = buildWishImageStoragePath(userId, extension);

            const { error } = await supabase.storage
                .from('wishlist-images')
                .upload(path, body, { contentType, upsert: true });

            if (error) throw error;

            const { data } = supabase.storage.from('wishlist-images').getPublicUrl(path);
            setFormData((prev) => ({ ...prev, imageUrl: data.publicUrl }));
            showToast('Imagen añadida');
        } catch (err) {
            console.error(err);
            showToast('No se pudo subir la imagen.', 'error');
        } finally {
            setIsUploading(false);
        }
    };

    const pickWishImageFromLibrary = async () => {
        if (!userId) return;

        const pick = await pickWishImageAsset();
        if (pick.status === 'denied') {
            showToast('Necesitamos permiso para acceder a la galería.', 'error');
            return;
        }
        if (pick.status === 'canceled') return;

        await uploadWishImageSource(pick.asset);
    };

    const handleWebImageInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void uploadWishImageSource(file);
    };

    const onPickWishImagePress = () => {
        if (Platform.OS === 'web') {
            webImageInputRef.current?.click();
            return;
        }
        void pickWishImageFromLibrary();
    };

    const handleSave = async () => {
        if (!formData.title || !userId) return;

        const parsedPrice = parsePriceInput(priceInput);

        // Un precio tecleado que no se entiende no se guarda en silencio: se avisa y
        // no se envía nada. Callarlo dejaría el deseo sin precio sin decirlo, y
        // guardar un número inventado sería peor todavía.
        if (priceInput.trim() !== '' && parsedPrice === null) {
            setPriceError('Escribe sólo el número, por ejemplo 25,90.');
            return;
        }

        setIsSaving(true);
        try {
            const itemData = {
                user_id: userId,
                title: formData.title,
                links: normalizeWishLinks(formData.links || []),
                image_url: formData.imageUrl,
                // La columna numérica es la única que se escribe; la de texto queda
                // pendiente de borrar y ya no se toca desde aquí.
                price_numeric: parsedPrice,
                // «Sin moneda» llega como cadena vacía y **no** es lo mismo que no haber elegido
                // nada: `''` significa «lo dejo sin moneda» y se guarda NULL; ausente es el
                // formulario que nunca tocó el selector, y ahí sí manda el EUR por defecto.
                currency:
                    parsedPrice === null
                        ? null
                        : formData.currency === ''
                          ? null
                          : (toCurrencyCode(formData.currency) ?? 'EUR'),
                notes: formData.notes,
                priority: formData.priority || 'medium',
                excluded_group_ids: formData.excludedGroupIds || []
            };

            if (editingItem) {
                const { error } = await supabase
                    .from('wishlist_items')
                    .update(itemData)
                    .eq('id', editingItem.id);

                if (error) throw error;
                setItems(items.map(i => i.id === editingItem.id ? { ...i, ...formData, price: parsedPrice } as GiftItem : i));
            } else {
                const { data, error } = await supabase
                    .from('wishlist_items')
                    .insert(itemData)
                    .select()
                    .single();

                if (error) throw error;
                const newItem: GiftItem = {
                    id: data.id,
                    title: data.title,
                    links: data.links || [],
                    imageUrl: data.image_url,
                    price: toPriceNumber(data.price_numeric),
                    currency: toCurrencyCode(data.currency),
                    notes: data.notes,
                    priority: data.priority as Priority,
                    createdAt: data.created_at ?? undefined,
                };
                setItems([newItem, ...items]);
                notifyWishAdded(userId, data.id, formData.excludedGroupIds || []);
            }
            setIsFormOpen(false);
            showToast(editingItem ? 'Deseo actualizado' : 'Deseo guardado');
        } catch (error) {
            console.error('Error saving item:', error);
            showToast('Error al guardar el deseo.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const executeDelete = async () => {
        if (!itemToDelete) return;
        setIsSaving(true);
        try {
            const { error } = await supabase
                .from('wishlist_items')
                .delete()
                .eq('id', itemToDelete.id);

            if (error) throw error;
            setItems(items.filter(i => i.id !== itemToDelete.id));
            setIsFormOpen(false);
            showToast('Deseo eliminado');
        } catch (error) {
            console.error('Error deleting item:', error);
            showToast('Error al eliminar el deseo.', 'error');
        } finally {
            setIsSaving(false);
            setItemToDelete(null);
        }
    };

    // El esqueleto es un estado de la **lista** (S13: «el esqueleto de T2a se conecta en la carga
    // de la lista»), con la forma de la cabecera y las tarjetas. Con un compartir recién abierto el
    // usuario está mirando el formulario, y taparlo con la carga lo dejaría sin ver lo que acaba de
    // compartir; fuera de ese caso la puerta no cambia. Con datos de demostración tampoco hay
    // carga: no hay ninguna consulta a la que esperar.
    if (loading && !isFormOpen && !demoWishes) {
        return <MyListSkeleton isDesktop={isDesktop} />;
    }

    /** «Mi lista» y su subtítulo: cuántos deseos hay y qué grupos los ven (05). */
    const cabecera = (
        <>
            <Text
                accessibilityRole="header"
                className="text-[29px] font-display-extrabold leading-[1.14] tracking-[-0.02em] text-ink"
            >
                Mi lista
            </Text>
            <Text testID="wishlist-subtitle" className="mt-1 text-[17px] leading-[1.3] text-ink-2">
                {myListSubtitle(demoWishes ? demoWishes.length : items.length, userGroups)}
            </Text>
        </>
    );

    // La acción principal de la pestaña, en las dos formas del artboard: ancho completo debajo del
    // título en móvil, a la derecha del título en escritorio. Sigue llevando a la pantalla del
    // enlace (`/wishlist/add`), que decide si hay enlace y lo lee.
    const botonAgregar = (
        <PrimaryButton
            onPress={() => router.push('/wishlist/add' as any)}
            accessibilityLabel="Añadir un deseo"
            testID="wishlist-add"
            className={isDesktop ? 'w-[228px]' : 'rounded-full'}
            textClassName="text-on-primary font-sans-bold text-[17px]"
        >
            <View className="flex-row items-center justify-center gap-2">
                <AppIcon
                    name="plus"
                    size={20}
                    className="text-on-primary"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                />
                <Text className="text-[17px] font-sans-bold text-on-primary">Añadir un deseo</Text>
            </View>
        </PrimaryButton>
    );

    return (
        <View className="flex-1 w-full max-w-full self-stretch">
            <View
                className={
                    isDesktop
                        ? 'w-full flex-row items-start gap-6 px-4 pb-20 pt-4'
                        : 'w-full px-4 pb-20 pt-1'
                }
            >
                <View className="min-w-0 flex-1">
                    {isDesktop ? (
                        <View className="flex-row items-start justify-between gap-6">
                            <View className="min-w-0 flex-1">{cabecera}</View>
                            {/* `PrimaryButton` no reenvía `ref`, así que el objetivo del tour se
                                registra en un `View` envolvente: mide la misma caja que el botón. */}
                            <View {...objetivoAgregar} className="shrink-0 pt-0.5">
                                {botonAgregar}
                            </View>
                        </View>
                    ) : (
                        <View>
                            {cabecera}
                            <View {...objetivoAgregar} className="mt-2.5">
                                {botonAgregar}
                            </View>
                            <Text className="mt-1 text-[16px] leading-[1.3] text-ink-2">
                                Pega el enlace de la tienda o escríbelo tú
                            </Text>
                        </View>
                    )}

                    {/* El aviso de sorpresa: lo que la lista **no** va a enseñar nunca. */}
                    <View className="mt-2.5 flex-row items-start gap-[9px] rounded-[14px] bg-accent-soft px-3 py-2">
                        <AppIcon
                            name="info"
                            size={20}
                            className="mt-0.5 text-accent"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="min-w-0 flex-1 text-[17px] leading-[1.32] text-accent-ink">
                            Tus regalos son sorpresa: no verás quién ha reservado qué.
                        </Text>
                    </View>

                    {items.length > 0 ? (
                        <View className={isDesktop ? 'mt-3.5 w-[330px]' : 'mt-2.5'}>
                            <ProfileSelect
                                label="Ordenar los deseos"
                                hideLabel
                                value={sortBy}
                                options={MY_LIST_SORT_OPTIONS}
                                onChange={(value) => setSortBy(value as MyListSort)}
                                testID="wishlist-sort"
                            />
                        </View>
                    ) : null}

                    <View className={isDesktop ? 'mt-3.5' : 'mt-2.5'} {...objetivoLista}>
                        {demoWishes ? (
                            /* Datos de demostración del tour (S4, D1). La tarjeta propia se pinta
                               **sin manejadores**, así que es de sólo lectura: no hay «Editar» ni
                               «Ya lo tengo», que son los dos controles que escribirían, y
                               `pointerEvents` cierra lo que queda por dentro (el botón de la
                               tienda). */
                            <View
                                testID="tour-demo-wishes"
                                style={{ pointerEvents: 'none' }}
                                className={isDesktop ? 'grid auto-rows-fr grid-cols-1 gap-3.5' : 'grid gap-3'}
                            >
                                {demoWishes.map(item => (
                                    <MyWishCard key={item.id} item={item} />
                                ))}
                            </View>
                        ) : sortedItems.length > 0 ? (
                            /* Una columna en móvil (la tarjeta mide lo que su contenido) y dos en
                               escritorio, con **filas iguales** (`auto-rows-fr`): las tarjetas de
                               una misma fila quedan a la misma altura aunque unas tengan nota y
                               otras no. */
                            <View
                                className={
                                    isDesktop ? 'grid auto-rows-fr grid-cols-2 gap-3.5' : 'grid gap-3'
                                }
                            >
                                {sortedItems.map(item => (
                                    <MyWishCard
                                        key={item.id}
                                        item={item}
                                        visibility={visibilityLine(item.excludedGroupIds, userGroups)}
                                        onEdit={openForm}
                                        onAlreadyHave={setItemToDelete}
                                        onLinkError={(message) => showToast(message, 'error')}
                                    />
                                ))}
                            </View>
                        ) : loading ? (
                            // La lista todavía no llegó y el formulario ya está abierto (un
                            // compartir): decir «Tu lista está vacía» sería afirmar algo que no se
                            // sabe.
                            <MyListSkeleton isDesktop={isDesktop} />
                        ) : (
                            /* El vacío del artboard: la tarjeta con su tile, el título y la pista.
                               **Sin** un segundo botón de añadir: la acción principal de la lista
                               es la de la cabecera. */
                            <View
                                testID="wishlist-empty"
                                className="rounded-[22px] border border-border-strong bg-surface-container-lowest p-4 shadow-sh-1"
                            >
                                <View className="flex-row items-center gap-3">
                                    <View className="h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-primary-soft">
                                        <AppIcon
                                            name="gift"
                                            size={28}
                                            className="text-primary-dark"
                                            testID="wishlist-empty-icon"
                                        />
                                    </View>
                                    <Text
                                        accessibilityRole="header"
                                        className="min-w-0 flex-1 text-[21px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink"
                                    >
                                        Tu lista está vacía
                                    </Text>
                                </View>
                                <Text className="mt-2.5 text-[17px] leading-[1.4] text-ink-2">
                                    Apunta lo primero que te gustaría recibir: así tu familia acertará.
                                </Text>
                            </View>
                        )}
                    </View>
                </View>

                {/* La barra lateral es de escritorio y de la cuenta: con los datos del tour no se
                    pinta, porque preguntaría por un perfil que no existe (S4, D1). */}
                {isDesktop && !demoWishes ? (
                    <MyListSidebar userId={userId} groups={userGroups} />
                ) : null}
            </View>

            {/* Form Modal */}
            <Modal
                visible={isFormOpen}
                animationType={isDesktop ? 'fade' : 'slide'}
                transparent={isDesktop}
                presentationStyle="fullScreen"
                onRequestClose={() => {
                    if (!isSaving) setIsFormOpen(false);
                }}
            >
                <View className={`flex-1 ${isDesktop ? 'items-center justify-center px-4 bg-on-surface/40' : 'bg-surface'}`}>
                    {isDesktop && <Pressable className="absolute inset-0" onPress={() => !isSaving && setIsFormOpen(false)} />}
                    <KeyboardAvoidingView
                        enabled={!isDesktop}
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        className={isDesktop ? 'w-full max-w-lg max-h-[90vh] flex flex-col min-h-0' : 'flex-1 w-full min-w-0'}
                        style={
                            // Fallback: navegadores sin `dvh` descartan la declaración
                            // inline y se quedan con el `max-h-[90vh]` de la clase.
                            isDesktop ? { maxHeight: '90dvh' as any } : undefined
                        }
                    >
                        <View
                            className={`bg-surface-container-lowest ${isDesktop ? 'w-full rounded-3xl p-8 shadow-ambient-lg overflow-hidden flex flex-col flex-1 min-h-0 max-h-[85vh]' : 'flex-1 min-w-0 w-full px-4 pt-12'}`}
                            style={
                                !isDesktop
                                    ? { paddingBottom: 12 + insets.bottom + keyboardInset }
                                    : { width: '100%', maxHeight: '85dvh' as any } // fallback: la clase queda en `max-h-[85vh]`
                            }
                        >
                        {/* Mobile Header with Back Button */}
                        {!isDesktop && (
                            <View className="flex-row items-center mb-4 min-w-0">
                                <Pressable
                                    onPress={() => !isSaving && setIsFormOpen(false)}
                                    accessibilityRole="button"
                                    accessibilityLabel="Cerrar formulario"
                                    className="w-11 h-11 rounded-full bg-surface-container-low items-center justify-center mr-3 shrink-0"
                                >
                                    {/* Mantiene el tamaño de glifo de la flecha atrás:
                                        la caja de 44 y el centrado no cambian. */}
                                    <AppIcon name="arrow-left" size={16} className="text-on-surface" />
                                </Pressable>
                                <Text
                                    className="text-2xl font-display text-on-background shrink min-w-0 flex-1"
                                    numberOfLines={2}
                                >
                                    {editingItem ? 'Editar deseo' : 'Nuevo deseo'}
                                </Text>
                            </View>
                        )}
                        {isDesktop && (
                            <View className="flex-row items-center justify-between gap-4 mb-2 shrink-0 border-b border-outline-variant/15 pb-4">
                                <Text
                                    className="text-2xl font-display text-on-background flex-1 min-w-0 pr-2"
                                    numberOfLines={1}
                                >
                                    {editingItem ? 'Editar deseo' : 'Nuevo deseo'}
                                </Text>
                                <Pressable
                                    onPress={() => !isSaving && setIsFormOpen(false)}
                                    className="shrink-0 px-4 py-2 rounded-full bg-surface-container-low active:opacity-80"
                                    accessibilityLabel="Cerrar formulario"
                                >
                                    <Text className="text-sm font-sans-bold text-on-surface">Cerrar</Text>
                                </Pressable>
                            </View>
                        )}

                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            className="flex-1 min-h-0"
                            contentContainerStyle={
                                isDesktop
                                    ? { paddingBottom: 16, flexGrow: 0 }
                                    : { flexGrow: 1, width: '100%', maxWidth: '100%', paddingBottom: 16 }
                            }
                            showsVerticalScrollIndicator={isDesktop}
                        >
                            <View className="w-full min-w-0 max-w-full">
                            <View className="mb-4">
                                <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">Título</Text>
                                <TextInput
                                    value={formData.title || ''}
                                    onChangeText={(text) => setFormData({ ...formData, title: text })}
                                    placeholder="¿Qué deseas?"
                                    style={{ fontSize: 16 }}
                                    className="w-full min-w-0 px-4 py-3.5 rounded-2xl bg-surface-container-highest text-on-background font-sans-semibold"
                                />
                            </View>

                            {/* Exclusión de deseos por grupos (web): los e2e buscan `label` + `input[type="checkbox"]`. */}
                            {Platform.OS === 'web' && userGroups.length > 0 ? (
                                <View className="mb-4">
                                    <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">Excluir de grupos</Text>
                                    <View>
                                        {userGroups.map(group => {
                                            const excluded = (formData.excludedGroupIds || []).includes(group.id);
                                            return (
                                                <label
                                                    key={group.id}
                                                    style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={excluded}
                                                        onChange={() => toggleExcludedGroup(group.id)}
                                                    />
                                                    <span>{group.name}</span>
                                                </label>
                                            );
                                        })}
                                    </View>
                                </View>
                            ) : null}

                            <View className="flex-row gap-3 mb-4 min-w-0 w-full">
                                <View className="flex-1 min-w-0">
                                    <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">Precio</Text>
                                    <TextInput
                                        value={priceInput}
                                        onChangeText={(text) => {
                                            setPriceInput(filterPriceInputText(text));
                                            if (priceError) setPriceError(null);
                                        }}
                                        placeholder="0,00"
                                        // Teclado decimal: es el que necesita un precio, no
                                        // el numérico entero que ofrecía antes.
                                        keyboardType="decimal-pad"
                                        inputMode="decimal"
                                        style={{ fontSize: 16 }}
                                        className="w-full min-w-0 px-4 py-3.5 rounded-2xl bg-surface-container-highest text-on-background font-sans-semibold"
                                    />
                                    {priceError ? (
                                        <Text className="text-xs text-red-600 font-sans-semibold mt-1.5">{priceError}</Text>
                                    ) : null}
                                    <View className="flex-row flex-wrap gap-1.5 mt-2">
                                        {MONEDAS.map((moneda) => {
                                            const elegida = (toCurrencyCode(formData.currency) ?? '') === moneda.codigo;
                                            return (
                                                <Pressable
                                                    key={moneda.codigo || 'sin'}
                                                    onPress={() => setFormData({ ...formData, currency: moneda.codigo })}
                                                    accessibilityRole="button"
                                                    aria-pressed={elegida}
                                                    className={`px-2.5 py-1 rounded-xl ${elegida ? 'bg-primary' : 'bg-surface-container-high'}`}
                                                >
                                                    <Text className={`text-xs font-sans-bold ${elegida ? 'text-on-primary' : 'text-on-surface/70'}`}>
                                                        {moneda.etiqueta}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>
                                <View className="flex-1 min-w-0">
                                    <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">Prioridad</Text>
                                    <View className="flex-row gap-1.5 bg-surface-container-low p-1 rounded-2xl min-w-0">
                                        {[
                                            { key: 'low', label: 'Baja', color: 'text-priority-low' },
                                            { key: 'medium', label: 'Media', color: 'text-priority-medium' },
                                            { key: 'high', label: 'Alta', color: 'text-priority-high' },
                                        ].map((p) => (
                                            <Pressable
                                                key={p.key}
                                                onPress={() => setFormData({ ...formData, priority: p.key as any })}
                                                className={`flex-1 min-w-0 py-3 rounded-xl items-center justify-center ${formData.priority === p.key ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                                            >
                                                <Text
                                                    className={`text-xs font-sans-bold uppercase tracking-wide text-center ${formData.priority === p.key ? p.color : 'text-on-surface/70'}`}
                                                    numberOfLines={1}
                                                >
                                                    {p.label}
                                                </Text>
                                            </Pressable>
                                        ))}
                                    </View>
                                </View>
                            </View>

                            <View className="mb-4 min-w-0">
                                <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">
                                    Imagen
                                </Text>
                                {formData.imageUrl ? (
                                    <View className="mb-3 flex-row items-center gap-3">
                                        <Image
                                            source={{ uri: formData.imageUrl }}
                                            className="w-24 h-24 rounded-2xl bg-surface-container-low"
                                            resizeMode="cover"
                                            accessibilityLabel="Vista previa de la imagen del deseo"
                                        />
                                        {/* Con la foto puesta, lo que se hace es cambiarla o
                                            quitarla: dos acciones pequeñas al lado, en vez de un
                                            botón grande que parecía la acción principal. */}
                                        <View className="min-w-0 flex-1 gap-2">
                                            <ImageAction
                                                label={isUploading ? 'Subiendo…' : 'Cambiar'}
                                                icon="image"
                                                onPress={onPickWishImagePress}
                                                disabled={isSaving || isUploading}
                                                accessibilityLabel={isUploading ? 'Subiendo imagen' : 'Cambiar la foto del deseo'}
                                            />
                                            <ImageAction
                                                label="Quitar"
                                                icon="x"
                                                onPress={() => setFormData({ ...formData, imageUrl: '' })}
                                                disabled={isSaving || isUploading}
                                                accessibilityLabel="Quitar la foto del deseo"
                                            />
                                        </View>
                                    </View>
                                ) : null}
                                <TextInput
                                    value={formData.imageUrl || ''}
                                    onChangeText={(text) => setFormData({ ...formData, imageUrl: text })}
                                    placeholder="URL de la foto (opcional)"
                                    style={{ fontSize: 16 }}
                                    className="w-full min-w-0 px-4 py-3.5 rounded-2xl bg-surface-container-highest text-on-background mb-3"
                                />
                                {Platform.OS === 'web' ? (
                                    <input
                                        ref={webImageInputRef}
                                        type="file"
                                        accept="image/*"
                                        style={{ display: 'none' }}
                                        onChange={handleWebImageInputChange}
                                        data-testid="wish-image-file-input"
                                    />
                                ) : null}
                                {formData.imageUrl ? null : (
                                    <ImageAction
                                        label={isUploading ? 'Subiendo…' : 'Añadir foto'}
                                        icon="image"
                                        onPress={onPickWishImagePress}
                                        disabled={isSaving || isUploading}
                                        accessibilityLabel={isUploading ? 'Subiendo imagen' : 'Añadir foto del deseo'}
                                    />
                                )}
                            </View>

                            <View className="mb-4 min-w-0">
                                <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">
                                    Enlace (opcional)
                                </Text>
                                <TextInput
                                    value={formData.links?.[0] ?? ''}
                                    onChangeText={(text) =>
                                        setFormData({
                                            ...formData,
                                            links: text.trim() ? [text] : [],
                                        })
                                    }
                                    placeholder="https://tienda.com/articulo"
                                    keyboardType="url"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    style={{ fontSize: 16 }}
                                    className="w-full min-w-0 px-4 py-3.5 rounded-2xl bg-surface-container-highest text-on-background font-sans-semibold"
                                />
                            </View>

                            <View className="mb-6 min-w-0">
                                <Text className="text-xs font-sans-bold text-on-surface/70 uppercase tracking-widest mb-2">Notas</Text>
                                <TextInput
                                    value={formData.notes || ''}
                                    onChangeText={(text) => setFormData({ ...formData, notes: text })}
                                    placeholder="Talla, color, detalles..."
                                    multiline
                                    numberOfLines={3}
                                    style={{ fontSize: 16 }}
                                    className="w-full min-w-0 px-4 py-3.5 rounded-2xl bg-surface-container-highest text-on-background"
                                />
                            </View>
                            </View>
                        </ScrollView>

                        <View className={`flex-row gap-3 min-w-0 shrink-0 ${isDesktop ? 'pt-4 mt-0 border-t border-outline-variant/15' : 'pt-4 border-t border-outline-variant/15'}`}>
                            {isDesktop ? (
                                <Pressable
                                    onPress={() => setIsFormOpen(false)}
                                    className="flex-1 py-4 items-center"
                                >
                                    <Text className="text-primary font-sans-bold">Cancelar</Text>
                                </Pressable>
                            ) : null}
                            {editingItem ? (
                                <Pressable
                                    onPress={() => { setItemToDelete(editingItem); setIsFormOpen(false); }}
                                    accessibilityLabel="Eliminar deseo"
                                    className={`bg-primary py-4 rounded-full items-center justify-center shadow-ambient active:scale-[0.98] shrink-0 ${isDesktop ? 'px-6' : 'w-14'}`}
                                >
                                    {isDesktop ? (
                                        <Text className="text-on-primary font-sans-bold text-xs uppercase tracking-widest">Eliminar</Text>
                                    ) : (
                                        <Text style={{ fontSize: 20 }}>🗑️</Text>
                                    )}
                                </Pressable>
                            ) : null}
                            <PrimaryButton
                                onPress={handleSave}
                                disabled={isSaving || isUploading}
                                className={`min-w-0 ${isDesktop ? 'flex-[2]' : 'flex-1'}`}
                                textClassName="text-on-primary font-sans-bold text-base"
                                accessibilityLabel={isSaving ? 'Guardando deseo' : 'Guardar deseo'}
                            >
                                {isSaving ? 'Guardando...' : 'Guardar'}
                            </PrimaryButton>
                        </View>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <ConfirmModal
                isOpen={!!itemToDelete}
                onClose={() => setItemToDelete(null)}
                onConfirm={executeDelete}
                title={
                    itemToDelete
                        ? `¿Borrar «${itemToDelete.title}» para siempre?`
                        : '¿Borrar este deseo para siempre?'
                }
                message="Se quitará de tu lista y dejarán de verlo tus grupos."
                note="No se puede deshacer."
                confirmText="Borrar"
                isDestructive={true}
            />

            {ToastComponent}
        </View>
    );
}

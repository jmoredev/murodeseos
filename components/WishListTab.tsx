import React, { useState, useEffect, useRef, useCallback } from 'react'
import { View, Text, Platform, BackHandler } from 'react-native'
import { useRouter, useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase'
import {
    buildWishImageStoragePath,
    pickWishImageAsset,
    resolveWishImageUploadPayload,
} from '@/lib/wish-image-upload'
import { draftFromShare, mergeUntouchedWishFields, takePendingDraft, takePendingShare, type WishDraftFields } from '@/lib/share-draft'
import { requestProductDraft } from '@/lib/extract-product-client'
import { useIsDesktop } from '@/lib/use-is-desktop'
import { useBackToClose } from '@/lib/use-back-to-close'
import type { GiftItem, Priority } from './WishlistCard'
import { AppIcon } from '@/components/ui/AppIcon'
import { notifyWishAdded } from '@/lib/notification-utils'
import { ConfirmModal } from './ConfirmModal'
import { useTourTarget } from '@/components/tour/TourTargetProvider'
import { useToast } from './Toast'
import { filterPriceInputText, formatPrice, parsePriceInput, toCurrencyCode, toPriceNumber } from '@/lib/format-price'
import { PrimaryButton } from '@/components/ui/PrimaryButton'
import { ProfileSelect } from '@/components/profile/ProfileSelect'
import { MyWishCard } from '@/components/wishlist/MyWishCard'
import { MyListSegmented, type MyListView } from '@/components/wishlist/MyListSegmented'
import { ReceivedWishRow } from '@/components/wishlist/ReceivedWishRow'
import { MyListSkeleton } from '@/components/wishlist/MyListSkeleton'
import {
    RECEIVED_ASK_AGAIN_ERROR,
    RECEIVED_COPY,
    RECEIVED_MOVE_ERROR,
    RECEIVED_UNDO_ERROR,
    backToPendingToast,
    pendingWishes,
    receivedToast,
    receivedWishes,
    sortReceivedWishes,
} from '@/lib/wishlist/received'
import { MyListSidebar } from '@/components/wishlist/MyListSidebar'
import { WishForm } from '@/components/wishlist/WishForm'
import { categoryMeta, guessCategory, type WishCategory } from '@/lib/wishlist/category'
import {
    WISH_PRICE_ERROR,
    categoryAfterTitleChange,
    prefilledDomain,
    wishFormLinksForSave,
} from '@/lib/wishlist/wish-form'
import {
    MY_LIST_SORT_OPTIONS,
    myListSubtitle,
    ownWishVisibility,
    sortMyWishes,
    visibilityLine,
    type MyListSort,
} from '@/lib/wishlist/my-list'
import { WishDetailModal } from './WishDetailModal'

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
    // La subida de la foto del deseo (S14) es un estado de la pantalla: mientras dura, guardar
    // espera y las acciones del bloque de la foto se apagan.
    const [isUploading, setIsUploading] = useState(false);
    const [sortBy, setSortBy] = useState<MyListSort>('ilusion')
    /**
     * Qué lado del segmentado se está mirando (05 · T9a2 · S24). **Pendientes** es el valor por
     * defecto: lo que la lista es desde su primera pantalla. Vive en la pantalla y no en la URL: el
     * artboard no le da una dirección al segmentado y `?tab=wishlist` sigue siendo el de siempre.
     */
    const [vista, setVista] = useState<MyListView>('pendientes')
    /**
     * Los deseos cuya escritura (mover, deshacer, volver a pedir) está en vuelo: sus acciones se
     * apagan mientras tanto, para que un doble toque no pida dos veces lo mismo.
     */
    const [escribiendoIds, setEscribiendoIds] = useState<ReadonlySet<string>>(() => new Set());
    /**
     * El turno de relectura de la lista (T9a3 · R3-001). Una escritura que la base no confirma —el
     * deseo ya no existe, o la RLS la rechaza sin error— deja la lista contando lo que ya no hay, y
     * lo único que puede decir qué queda es volver a leer. Sube de uno en uno: el número es lo único
     * que el efecto de carga observa.
     */
    const [recarga, setRecarga] = useState(0);
    const [userGroups, setUserGroups] = useState<{ id: string; name: string; icon: string }[]>([]);
    const isDesktop = useIsDesktop();
    const router = useRouter();

    const [formData, setFormData] = useState<Partial<GiftItem>>({});
    // El precio vive en dos sitios a propósito: como **número** en los datos, y como
    // **texto que se está tecleando** aquí. Sin esta separación no se puede escribir
    // «12,» camino de «12,50»: el número no guarda la coma a medias.
    const [priceInput, setPriceInput] = useState('');
    const [priceError, setPriceError] = useState<string | null>(null);
    const { showToast, ToastComponent } = useToast();
    const [itemToDelete, setItemToDelete] = useState<GiftItem | null>(null);
    // El detalle del deseo propio (T5c) se guarda por id y se lee de `items`: así refleja lo
    // guardado y desaparece solo si el deseo se borra.
    const [detalleId, setDetalleId] = useState<string | null>(null);
    const detalle = detalleId ? items.find((i) => i.id === detalleId) ?? null : null;
    // El dominio del que se acaba de leer el deseo, para el aviso «Rellenado a partir de X»
    // (artboard 06). `null` = no se acaba de leer nada.
    const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null);
    // La **sesión del formulario**: sube cada vez que se abre uno. Sirve para saber a qué
    // formulario pertenece una respuesta que llega tarde —la extracción de un compartir puede
    // volver cuando el usuario ya cerró ese deseo y abrió otro, y ese otro no es suyo— y para
    // remontar el formulario con cada apertura, que es lo que reinicia sus estados de vista.
    const formSessionRef = useRef(0);
    const [formSession, setFormSession] = useState(0);
    /**
     * Si el usuario ha tocado el selector de categoría en **esta** sesión del formulario (T9b2 ·
     * S25). Mientras sea `false`, el título vuelve a adivinar la categoría en cada tecla; en cuanto
     * elige una con «Cambiar», la decisión es suya y el título no la mueve.
     */
    const [categoriaElegida, setCategoriaElegida] = useState(false);
    /**
     * La misma marca, en **ref** (T9b3 · R2-001): el pegado de la extracción responde cuando la
     * petición vuelve, a un cierre que se creó al montar la pestaña. Leer el estado ahí devolvería
     * «no tocado» para siempre y una extracción pisaría la categoría elegida mientras viajaba; la
     * ref dice lo que pasa ahora.
     */
    const categoriaElegidaRef = useRef(false);
    /** La única puerta de la marca: estado para pintar, ref para decidir. */
    const marcarCategoriaElegida = (elegida: boolean) => {
        categoriaElegidaRef.current = elegida;
        setCategoriaElegida(elegida);
    };
    /**
     * El título y la categoría con los que se abrió el formulario. Son la referencia de «no lo ha
     * tocado» para la categoría: con el título intacto manda la guardada, y si cambia vuelve a
     * adivinar `guessCategory` (T9b2 · S25). Vive en una ref porque se escribe al abrir, no en cada
     * tecla, y no pinta nada.
     */
    const categoriaInicialRef = useRef<{ title: string; category: WishCategory }>({
        title: '',
        category: 'other',
    });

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
                    // Recibidos (T9a2 · S24): `received_at` vacío = pendiente.
                    receivedAt: item.received_at ?? undefined,
                    // La categoría (T9b2 · S24): una de las 12 claves; una fila sin ella —o con una
                    // que no es de las doce— se lee como «Otro regalo».
                    category: categoryMeta(item.category).key,
                }));

                setItems(mappedItems);
            } catch (error) {
                console.error('Error fetching wishlist items:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchItems();
    }, [userId, demoWishes, recarga]);

    // Estado inicial de un deseo nuevo. Vive aparte de `openForm` porque un compartir abre el
    // formulario con el borrador ya puesto: el formulario arranca en un sitio, no en dos.
    const startNewWish = (draft: WishDraftFields) => {
        // Cada apertura estrena sesión, y este es el único sitio de los deseos nuevos: lo que
        // estrena la marca es abrir el formulario, no lo que llegue después.
        formSessionRef.current += 1;
        setFormSession(formSessionRef.current);
        setEditingItem(null);
        // El selector de categoría arranca sin tocar: el título (el del borrador, si lo trae)
        // adivina la categoría desde el primer render (T9b2 · S25).
        marcarCategoriaElegida(false);
        categoriaInicialRef.current = {
            title: draft.title ?? '',
            category: guessCategory(draft.title ?? ''),
        };
        // El aviso «Rellenado a partir de X» sólo se pinta si la app leyó el enlace (S15, R3-001):
        // ni el enlace escrito a mano ni el título que trae un compartir son una lectura. Si el
        // compartir se lee después, la extracción enciende el aviso al llegar.
        setPrefilledFrom(prefilledDomain(draft.links ?? [], draft.read === true));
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
            // El borrador de un compartir no trae categoría (S25): el título la adivina, y si no
            // encaja nada queda «Otro regalo», que es lo que se guarda por defecto.
            category: guessCategory(draft.title ?? ''),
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

            // Acabamos de leer esa página: el aviso puede decir de qué dominio salió lo rellenado.
            if (payload.url) setPrefilledFrom(prefilledDomain([payload.url], true));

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
                    // La extracción puede cambiar el título, y la categoría se decide con la
                    // **misma regla que el tecleo** (T9b3 · R2-001): `categoryAfterTitleChange`.
                    // Con el selector tocado manda lo elegido; con el título intacto, la categoría
                    // con la que se abrió (un «Otro regalo» a mano no se pisa); si el título
                    // cambió, la vuelve a adivinar el título (T9b2 · S25).
                    category: categoryAfterTitleChange({
                        title: merged.title ?? '',
                        initialTitle: categoriaInicialRef.current.title,
                        initialCategory: categoriaInicialRef.current.category,
                        picked: categoriaElegidaRef.current,
                        chosen: categoryMeta(current.category).key,
                    }),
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
    // contrato («Más ilusión» por defecto, y cada orden desempata por título). **Sólo los
    // pendientes**: lo recibido no se ordena por ilusión ni por precio, se recuerda por cuándo
    // llegó (S23, S24).
    const pendientes = pendingWishes(items);
    const recibidos = sortReceivedWishes(receivedWishes(items));
    const sortedItems = sortMyWishes(pendientes, sortBy);

    /**
     * La escritura de `received_at` que comparten «Ya lo tengo» y las dos puertas de vuelta (T9a2 ·
     * S23, S24). Una sola forma para las dos: filtra por `id` **y** por `user_id` —la RLS ya lo
     * exige, pero el filtro lo dice y un id ajeno no actualiza nada (T9a3 ·
     * R1-RECEIVED-UPDATE-RLS-RELIANCE)— y pide `.select('id')`, que es lo que devuelve las filas
     * escritas.
     *
     * Sin filas devueltas la escritura **no ocurrió** (T9a3 · R3-001): el deseo se borró en otra
     * pestaña o la RLS la rechazó en silencio, y cualquiera de las dos es un fallo. Se lanza para
     * que la pantalla diga la verdad y vuelva a leer la lista.
     */
    const escribirReceivedAt = async (itemId: string, receivedAt: string | null) => {
        const { data, error } = await supabase
            .from('wishlist_items')
            .update({ received_at: receivedAt })
            .eq('id', itemId)
            .eq('user_id', userId)
            .select('id');

        if (error) throw error;
        if (!data || data.length === 0) {
            throw new Error('La escritura de received_at no devolvió ninguna fila.');
        }
    };

    /**
     * Mover un deseo a Recibidos es escribir `received_at` en **su** fila (S23, S24): no se borra
     * nada y la decisión se deshace con el aviso. Si la base rechaza la escritura, el deseo se
     * queda en Pendientes y se dice por qué; nunca se pinta recibido sin haberlo guardado.
     */
    const marcarRecibido = async (item: GiftItem) => {
        if (!userId || escribiendoIds.has(item.id)) return;

        const sello = new Date().toISOString();
        setEscribiendoIds((ids) => new Set(ids).add(item.id));

        try {
            await escribirReceivedAt(item.id, sello);

            setItems((prev) =>
                prev.map((i) => (i.id === item.id ? { ...i, receivedAt: sello } : i)),
            );
            showToast(receivedToast(item.title), 'success', {
                action: { label: RECEIVED_COPY.undo, onPress: () => void deshacerRecibido(item) },
            });
        } catch (error) {
            console.error('Error moving item to received:', error);
            showToast(RECEIVED_MOVE_ERROR, 'error');
            // La escritura no se confirmó: lo que la pantalla tiene puede ser mentira.
            setRecarga((turno) => turno + 1);
        } finally {
            setEscribiendoIds((ids) => {
                const siguientes = new Set(ids);
                siguientes.delete(item.id);
                return siguientes;
            });
        }
    };

    /**
     * Devolver un deseo a **Pendientes**: limpia `received_at` en la misma fila (S24). Es una sola
     * escritura para las dos puertas que lo piden —el «Deshacer» del aviso y el «Volver a pedirlo»
     * de la fila—; lo único que cambia es lo que se dice si la base no deja.
     *
     * La reserva que T9a1 anuló **no** se recupera (S23): el deseo vuelve libre, y ningún texto
     * promete lo contrario.
     */
    const devolverAPendientes = async (item: GiftItem, mensajeDeError: string) => {
        if (!userId || escribiendoIds.has(item.id)) return;
        setEscribiendoIds((ids) => new Set(ids).add(item.id));

        try {
            await escribirReceivedAt(item.id, null);

            setItems((prev) =>
                prev.map((i) => (i.id === item.id ? { ...i, receivedAt: undefined } : i)),
            );
            showToast(backToPendingToast(item.title));
        } catch (error) {
            console.error('Error returning item to pending:', error);
            showToast(mensajeDeError, 'error');
            // Igual que al mover: sin fila escrita, la lista vuelve a decir qué hay.
            setRecarga((turno) => turno + 1);
        } finally {
            setEscribiendoIds((ids) => {
                const siguientes = new Set(ids);
                siguientes.delete(item.id);
                return siguientes;
            });
        }
    };

    /** El «Deshacer» del aviso de «Ya lo tengo» (S24). */
    const deshacerRecibido = (item: GiftItem) => devolverAPendientes(item, RECEIVED_UNDO_ERROR);

    /** El «Volver a pedirlo» de una fila de Recibidos (S24). */
    const volverAPedirlo = (item: GiftItem) => devolverAPendientes(item, RECEIVED_ASK_AGAIN_ERROR);

    const openForm = (item?: GiftItem) => {
        // Un deseo nuevo arranca igual que uno que llega compartido, solo que sin borrador.
        if (!item) {
            startNewWish({});
            return;
        }

        // Un deseo que se edita también estrena sesión: es otro formulario, no el del compartir.
        formSessionRef.current += 1;
        setFormSession(formSessionRef.current);
        setPrefilledFrom(null);
        setEditingItem(item);
        setFormData({ ...item });
        // Al editar, la guardada se conserva y el selector arranca sin tocar: si el usuario cambia
        // el título, la categoría vuelve a adivinarse (decisión del agente en S25).
        marcarCategoriaElegida(false);
        categoriaInicialRef.current = {
            title: item.title,
            category: categoryMeta(item.category).key,
        };
        // Se precarga el número ya formateado, que es como aparece en la tarjeta.
        setPriceInput(formatPrice(item.price) ?? '');
        setPriceError(null);
        setIsFormOpen(true);
    };

    /**
     * Sube una foto al almacenamiento de siempre (`wishlist-images`, S14): el mismo camino que
     * tenía el formulario antes de T4b, con los ayudantes de `lib/wish-image-upload.ts`. Lo elegido
     * —un `File` del selector web o un activo de la galería— se resuelve igual, así que las dos
     * plataformas comparten una sola subida.
     */
    const uploadWishImageSource = async (
        source: File | import('expo-image-picker').ImagePickerAsset,
    ) => {
        if (!userId) return;
        setIsUploading(true);
        try {
            const { body, contentType, extension } = await resolveWishImageUploadPayload(source);
            const path = buildWishImageStoragePath(userId, extension);

            const { error } = await supabase.storage
                .from('wishlist-images')
                .upload(path, body, { contentType, upsert: true });

            if (error) throw error;

            // La foto del deseo **es** su URL pública: la vista previa y el campo son el mismo dato.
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

    /** La galería del sistema (móvil): el permiso se pide aquí porque aquí se avisa del permiso. */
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

    const handleSave = async () => {
        // Un título vacío no se guarda y una foto a medio subir tampoco: el botón está
        // deshabilitado, y esta guarda evita que un atajo de teclado se cuele por medio.
        if (!formData.title || !userId || isUploading) return;

        const parsedPrice = parsePriceInput(priceInput);

        // Un precio tecleado que no se entiende no se guarda en silencio: se avisa y
        // no se envía nada. Callarlo dejaría el deseo sin precio sin decirlo, y
        // guardar un número inventado sería peor todavía.
        if (priceInput.trim() !== '' && parsedPrice === null) {
            setPriceError(WISH_PRICE_ERROR);
            return;
        }

        setIsSaving(true);
        try {
            const itemData = {
                user_id: userId,
                title: formData.title,
                // Varios enlaces (S13): normalizados, sin repetidos y como máximo cinco.
                links: wishFormLinksForSave(formData.links || []),
                image_url: formData.imageUrl,
                // La columna numérica es la única que se escribe; la de texto queda
                // pendiente de borrar y ya no se toca desde aquí.
                price_numeric: parsedPrice,
                // «Sin moneda» llega como cadena vacía y **no** es lo mismo que no haber elegido
                // nada: `''` significa «lo dejo sin moneda» y se guarda NULL; ausente es el
                // formulario que nunca tocó el selector, y ahí sí manda el EUR por defecto.
                // Se guarda haya precio o no (S15, A2): sin precio, la moneda elegida o la que el
                // deseo ya tenía no se pierde, y aparece en cuanto se añada el precio.
                currency:
                    formData.currency === '' ? null : (toCurrencyCode(formData.currency) ?? 'EUR'),
                notes: formData.notes,
                priority: formData.priority || 'medium',
                excluded_group_ids: formData.excludedGroupIds || [],
                // La categoría del selector (T9b2 · S24, S25): una de las 12 claves, nunca vacía ni
                // nula. Lo que no sea una clave válida cae en «Otro regalo», que es el defecto de la
                // columna.
                category: categoryMeta(formData.category).key,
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
                    // La categoría guardada: la que devuelve la fila; si no la devuelve, la que se
                    // envió (T9b3 · R3-002), como `excludedGroupIds`. Leerla de la respuesta sin
                    // respaldo dejaba la tarjeta recién creada en «Otro regalo».
                    category: categoryMeta(data?.category ?? itemData.category).key,
                    // Sin esto la tarjeta nueva no dice quién la ve hasta recargar: la línea del ojo
                    // sale de aquí. Manda la fila guardada; si no lo devuelve, lo que se envió.
                    excludedGroupIds: data.excluded_group_ids ?? itemData.excluded_group_ids,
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
                {/* La cuenta es la de **Pendientes** (S24): lo recibido no cuenta en «N deseos». */}
                {myListSubtitle(demoWishes ? demoWishes.length : pendientes.length, userGroups)}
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

                    {/* El segmentado de T9a2 (05 · S24): «Pendientes · N» / «Recibidos · N», en
                        móvil y en escritorio. En escritorio comparte barra con el orden, como el
                        artboard; el orden sólo tiene sentido en Pendientes. Los datos del tour no
                        lo llevan: no hay nada que mover a Recibidos. */}
                    {demoWishes ? null : (
                        <View
                            className={
                                isDesktop
                                    ? 'mt-3.5 flex-row items-center gap-4'
                                    : 'mt-2.5'
                            }
                        >
                            <View className={isDesktop ? 'w-[420px] shrink-0' : ''}>
                                <MyListSegmented
                                    view={vista}
                                    pendingCount={pendientes.length}
                                    receivedCount={recibidos.length}
                                    onChange={setVista}
                                />
                            </View>

                            {vista === 'pendientes' && pendientes.length > 0 ? (
                                <View className={isDesktop ? 'w-[330px] shrink-0' : 'mt-2.5'}>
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
                        </View>
                    )}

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
                        ) : vista === 'recibidos' ? (
                            /* Recibidos (T9a2 · S24): la intro, las filas con su fecha y sus dos
                               acciones, y un vacío que es sólo su frase. */
                            <View role="tabpanel" aria-label="Deseos recibidos">
                                <Text className="text-[17px] leading-[1.38] text-ink-2">
                                    {RECEIVED_COPY.intro}
                                </Text>

                                {recibidos.length > 0 ? (
                                    <View className="mt-3 grid gap-2.5" aria-label="Deseos recibidos">
                                        {recibidos.map(item => (
                                            <ReceivedWishRow
                                                key={item.id}
                                                item={item}
                                                busy={escribiendoIds.has(item.id)}
                                                onAskAgain={(deseo) => void volverAPedirlo(deseo)}
                                                onDelete={setItemToDelete}
                                            />
                                        ))}
                                    </View>
                                ) : (
                                    <View
                                        testID="wishlist-received-empty"
                                        className="mt-3 rounded-[22px] border border-border-strong bg-surface-container-lowest p-4 shadow-sh-1"
                                    >
                                        <View className="flex-row items-center gap-3">
                                            <View className="h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-sand">
                                                <AppIcon
                                                    name="check"
                                                    size={28}
                                                    className="text-sand-ink"
                                                    testID="wishlist-received-empty-icon"
                                                />
                                            </View>
                                            <Text
                                                accessibilityRole="header"
                                                className="min-w-0 flex-1 text-[21px] font-display-extrabold leading-[1.2] tracking-[-0.01em] text-ink"
                                            >
                                                {RECEIVED_COPY.empty}
                                            </Text>
                                        </View>
                                    </View>
                                )}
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
                                        onOpen={(deseo) => setDetalleId(deseo.id)}
                                        onEdit={openForm}
                                        onAlreadyHave={marcarRecibido}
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

            {/* El formulario (artboard 06) es una pieza aparte: aquí sólo se le pasa lo que el
                usuario ha escrito y a dónde va cada acción. La `key` lo remonta en cada apertura,
                que es lo que reinicia sus estados de vista («Solo algunos grupos»). */}
            <WishForm
                key={`formulario-${formSession}`}
                visible={isFormOpen}
                mode={editingItem ? 'edit' : 'new'}
                isDesktop={isDesktop}
                fields={{
                    title: formData.title ?? '',
                    notes: formData.notes ?? '',
                    priority: formData.priority ?? 'medium',
                    currency: toCurrencyCode(formData.currency) ?? '',
                    links: formData.links ?? [],
                    excludedGroupIds: formData.excludedGroupIds ?? [],
                    imageUrl: formData.imageUrl,
                    category: categoryMeta(formData.category).key,
                }}
                onChange={(patch) => setFormData((prev) => {
                    const siguiente = { ...prev, ...patch };
                    // El título mueve la categoría mientras el usuario no haya tocado el selector
                    // (T9b2 · S25): en un deseo nuevo la adivina en cada tecla y al editar sólo
                    // cuando el título deja de ser el guardado. La regla vive en `wish-form.ts`.
                    if (patch.title !== undefined) {
                        siguiente.category = categoryAfterTitleChange({
                            title: patch.title,
                            initialTitle: categoriaInicialRef.current.title,
                            initialCategory: categoriaInicialRef.current.category,
                            picked: categoriaElegida,
                            chosen: categoryMeta(prev.category).key,
                        });
                    }
                    return siguiente;
                })}
                categoryPicked={categoriaElegida}
                onPickCategory={(category) => {
                    marcarCategoriaElegida(true);
                    setFormData((prev) => ({ ...prev, category }));
                }}
                priceInput={priceInput}
                onPriceInputChange={(text) => {
                    setPriceInput(filterPriceInputText(text));
                    if (priceError) setPriceError(null);
                }}
                priceError={priceError}
                groups={userGroups}
                prefilledFrom={prefilledFrom}
                saving={isSaving}
                uploading={isUploading}
                onPickImageFromGallery={() => void pickWishImageFromLibrary()}
                onUploadImageFile={(file) => void uploadWishImageSource(file)}
                onClose={() => {
                    if (!isSaving) setIsFormOpen(false);
                }}
                onSave={handleSave}
                onDelete={
                    editingItem
                        ? () => {
                              setItemToDelete(editingItem);
                              setIsFormOpen(false);
                          }
                        : undefined
                }
            />

            {/* El detalle del deseo propio (08 · P5, D2, T5c): sin reservas, con quién lo ve y sus
                dos acciones. Cada acción cierra el detalle antes de abrir lo suyo. */}
            <WishDetailModal
                visible={!!detalle}
                item={detalle}
                onClose={() => setDetalleId(null)}
                isOwner
                ownerVisibility={
                    detalle ? ownWishVisibility(detalle.excludedGroupIds, userGroups) : null
                }
                onEdit={(deseo) => {
                    setDetalleId(null);
                    openForm(deseo);
                }}
                onAlreadyHave={(deseo) => {
                    setDetalleId(null);
                    void marcarRecibido(deseo);
                }}
            />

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

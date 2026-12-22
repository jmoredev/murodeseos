import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Modal } from 'react-native';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { signOut } from '@/lib/sign-out';
import { reserveWishlistItem, cancelWishlistReservation, getWishlistReservationStatesSafe, WishAlreadyReservedError, WishNotAvailableError, ReservationState } from '@/lib/wish-reservation';
import { getWishActionErrorMessage } from '@/lib/wish-action-errors';
import { ResponsiveLayout } from '@/components/ResponsiveLayout';
import { WishlistCard, GiftItem, Priority } from '@/components/WishlistCard';
import { WishDetailModal } from '@/components/WishDetailModal';
import { ReserveConfirmSheet } from '@/components/wishlist/ReserveConfirmSheet';
import {
    ALREADY_RESERVED_BY_ME_TOAST,
    ALREADY_RESERVED_TOAST,
    CANCELED_TOAST,
    RESERVED_TOAST,
    reserveSheetWish,
} from '@/lib/wishlist/reservation';
import { toCurrencyCode, toPriceNumber } from '@/lib/format-price';
import { categoryMeta } from '@/lib/wishlist/category';
import { loadPersonGroups, type WishDetailGroup } from '@/lib/wishlist/detail';
import { ProfileInfoSection } from '@/components/ProfileInfoSection';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { useToast } from '@/components/Toast';
import { demoMemberById, demoWishesForMember } from '@/lib/tour/demo-data';
import { useTourActive } from '@/components/tour/TourState';
import { useTourTarget } from '@/components/tour/TourTargetProvider';
import { getUserAliases, setUserAlias } from '@/lib/aliases';
import { AliasSheet } from '@/components/people/AliasSheet';
import { ALIAS_EDIT_ACTION, ALIAS_REMOVE_ERROR, ALIAS_SAVE_ERROR } from '@/lib/people/alias';
import { nearestCelebration } from '@/lib/people/personas';

/**
 * La ficha de una persona (`/wishlist/[id]`, 07 · S4, S7, S17).
 *
 * **Una ficha por persona** (decisión del propietario: «Una ficha por persona (montarla de nuevo al
 * cambiar)»). Esta cáscara sólo lee el id de la ruta y la monta con él de `key`: al cambiar de
 * persona, React desmonta la anterior y monta una nueva, así que el alias que ves, la fila de
 * escrituras, los contadores, el alias que la base confirmó y la lectura de la anterior **se van con
 * ella**. Nada de la persona que se fue puede pintar en la que llega: la escritura tardía de una no
 * puede caer sobre el perfil de la otra (R4-001).
 */
export default function UserWishlistPage() {
    const params = useLocalSearchParams();
    const targetUserId = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';

    return <PersonPage key={targetUserId} targetUserId={targetUserId} />;
}

/** La ficha de **una** persona: cada instancia tiene su alias y sus escrituras, y muere al cambiar. */
function PersonPage({ targetUserId }: { targetUserId: string }) {
    const router = useRouter();
    const params = useLocalSearchParams();
    const targetUserName = params.name;
    /** El deseo concreto que trajo la notificación (`?wish=<id>`), para abrir su detalle al llegar. */
    const targetWishId = typeof params.wish === 'string' ? params.wish : undefined;
    const [items, setItems] = useState<GiftItem[]>([]);
    const [targetProfile, setTargetProfile] = useState<any>(null);
    const [showInfo, setShowInfo] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [user, setUser] = useState<any>(null);
    const [selectedItem, setSelectedItem] = useState<GiftItem | null>(null);
    /** El deseo cuya reserva está esperando la confirmación de la hoja «¿Lo regalas tú?». */
    const [confirmandoReserva, setConfirmandoReserva] = useState<GiftItem | null>(null);
    /**
     * El turno de la lista: cada vez que sube se vuelve a leer la lista del dueño (T9a2). Lo usa la
     * reserva de un deseo que se acaba de marcar recibido: la base ya lo esconde, así que la lista
     * tiene que dejar de pintarlo en vez de quedarse con una tarjeta que ya no existe.
     */
    const [recarga, setRecarga] = useState(0);
    /** La reserva está en vuelo: la hoja no deja pedirla dos veces (seguir en vuelo no la bloquea). */
    // Las reservas en vuelo, **por deseo**: la hoja se puede cerrar con la inserción pendiente
    // (R3-002), así que puede abrirse la de otro deseo mientras tanto, y ni el resultado tardío del
    // primero ni su bloqueo pueden tocar la hoja del segundo.
    const [reservandoIds, setReservandoIds] = useState<ReadonlySet<string>>(() => new Set());
    const [reservationDegraded, setReservationDegraded] = useState(false);
    /** Los grupos de la otra persona que puedes ver: los que tenéis en común (08 · D1). */
    const [personGroups, setPersonGroups] = useState<WishDetailGroup[]>([]);
    /**
     * El alias privado de esa persona (`user_aliases`, S17): es el nombre que ves tú y manda en la
     * cabecera. `null` cuando no tienes alias puesto.
     */
    const [alias, setAlias] = useState<string | null>(null);
    /** La hoja «Alias de X» (07 · P7, T6c). */
    const [aliasSheetOpen, setAliasSheetOpen] = useState(false);
    /** Las escrituras del alias, **en fila**: la base las recibe en el orden en que se pidieron (R3-001). */
    const aliasEnFila = useRef<Promise<unknown>>(Promise.resolve());
    /** El número del último alias pedido: sólo él cambia el nombre que ves. */
    const aliasPedido = useRef(0);
    /**
     * El último alias que la base **confirmó** (el que trajo la lectura o el de la última escritura
     * que fue bien). Al terminar la última escritura —bien o mal— es lo que se pinta: un fallo no
     * borra lo que la base sí guardó (REG-001).
     */
    const aliasConfirmado = useRef<string | null>(null);
    /**
     * La ficha sigue montada. Lo que llega tarde de una ficha que ya no está (una escritura o una
     * lectura de la persona anterior) no pinta nada: su estado se fue con ella (R4-001).
     */
    const montada = useRef(true);
    const { showToast, ToastComponent } = useToast();
    const isDesktop = useIsDesktop();
    const isOwner = !!user?.id && user.id === targetUserId;
    /** Quién está mirando, ya resuelto por la carga de la ficha. */
    const viewerId = user?.id ?? null;
    // Objetivo de la parada que enseña la lista de otra persona (D5, S7): la rejilla. Se registra
    // siempre y es inerte cuando no hay tour montado.
    const objetivoLista = useTourTarget('deseos-miembro');
    const tourActive = useTourActive();
    /** El miembro de ejemplo cuya lista se abre en el tour, si el id es uno de ellos (D5). */
    const miembroDemo = demoMemberById(targetUserId);
    /** Con el tour en marcha se pinta su lista; sin él, la pantalla se queda vacía. */
    const mostrarDemo = tourActive && !!miembroDemo;
    /** Lo que se pinta: los deseos del tour con su estado de reserva, o los de la base de datos. */
    const deseosMostrados = useMemo(
        () => (mostrarDemo ? demoWishesForMember(targetUserId) ?? [] : items),
        [mostrarDemo, targetUserId, items],
    );
    /** El perfil que lee la cabecera y el panel lateral, sea del tour o de la base de datos. */
    const perfilMostrado = useMemo(
        () => (mostrarDemo && miembroDemo
            ? { display_name: miembroDemo.profiles.display_name, avatar_url: miembroDemo.profiles.avatar_url }
            : targetProfile),
        [mostrarDemo, miembroDemo, targetProfile],
    );

    /**
     * El nombre **público** de la persona: lo que ven los demás y lo que dice la hoja de su alias
     * («Alias de Carmen», «los demás siguen viendo «Carmen»»).
     */
    const nombrePublico = perfilMostrado?.display_name?.trim() || targetUserName || 'Usuario';
    /** Tu alias, si lo tienes. En tu propia lista nunca se aplica: el alias es para las demás. */
    const nombreConAlias = isOwner ? null : alias?.trim() || null;
    /**
     * El perfil con el nombre que ves: con alias manda el tuyo (S17), que es lo que promete el
     * artboard («el nombre que ves manda»), y detrás sigue el público.
     */
    const perfilVisible = useMemo(
        () => (nombreConAlias ? { ...(perfilMostrado ?? {}), display_name: nombreConAlias } : perfilMostrado),
        [perfilMostrado, nombreConAlias],
    );
    /** La fecha que se acerca, para la línea de quién es de la hoja del alias (07 · P7). */
    const celebracionPersona = useMemo(() => nearestCelebration(targetProfile, new Date()), [targetProfile]);
    /**
     * ¿Se ofrece «Editar alias»? En la ficha de **otra** persona que exista en la base (S17: «No,
     * sólo las demás personas»). Con los datos del tour no: ese miembro no existe en
     * `user_aliases` y el alias escribiría donde no se debe.
     */
    const mostrarAlias = !isOwner && !mostrarDemo && !!targetUserId;

    // Deep-link de notificación (`wish_added`): al llegar con `?wish=<id>`, se abre
    // el detalle de ese deseo en cuanto la lista carga. Se consume una sola vez:
    // cerrar el detalle no debe reabrirlo aunque la URL siga trayendo el parámetro.
    const wishParamConsumed = useRef(false);
    useEffect(() => {
        if (!targetWishId || wishParamConsumed.current || deseosMostrados.length === 0) return;
        const match = deseosMostrados.find(i => i.id === targetWishId);
        if (match) {
            wishParamConsumed.current = true;
            setSelectedItem(match);
        }
    }, [targetWishId, deseosMostrados]);

    useEffect(() => {
        const loadWishlist = async () => {
            if (!targetUserId) {
                setError("Usuario no encontrado.");
                setLoading(false);
                return;
            }

            // Un miembro del tour no existe en la base de datos (D1, D5): pedir su perfil o sus
            // deseos sólo daría una lista vacía y un error de reserva, así que no se pide nada.
            //
            // Con el tour cerrado la ruta no es una demostración sino un id que no existe, y se
            // comporta como siempre (lista vacía). El `error` se limpia por si se llegó aquí antes de
            // que el tour arrancara y quedó el mensaje de la consulta.
            if (mostrarDemo) {
                setError(null);
                setLoading(false);
                return;
            }

            try {
                const { data: { user: currentUser } } = await supabase.auth.getUser();
                // T10d (S28): sin sesión no hay perfil ni lista; redirigir al login
                // con `next` para que vuelva aquí después de autenticarse.
                if (!currentUser) {
                    router.replace({
                        pathname: '/login',
                        params: { next: `/wishlist/${targetUserId}` },
                    } as never);
                    return;
                }
                setUser(currentUser);

                // El alias se pide **aparte** y sin esperarlo (R3-002): no es la ficha, es un nombre
                // que se aplica cuando llega. Además es privado y por persona (`user_aliases`, S17),
                // así que su fallo degrada al nombre público, nunca a una pantalla rota.

                // Cargar perfil del usuario objetivo
                const { data: profileData, error: profileError } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', targetUserId)
                    .maybeSingle();

                if (profileError) throw profileError;
                setTargetProfile(profileData);

                // Cargar items de la lista de deseos del usuario objetivo
                const { data, error: sbError } = await supabase
                    .from('wishlist_items')
                    .select('*')
                    .eq('user_id', targetUserId)
                    .order('priority', { ascending: false });

                if (sbError) throw sbError;

                // La visibilidad (incluidas las exclusiones por grupo) la aplica la
                // política RLS de `wishlist_items`; no debe reimplementarse aquí.
                // Si la lectura de estados falla, la lista se pinta igual: los
                // estados pasan a "unknown" y no se ofrece reservar (degradación
                // honesta en lugar de abortar toda la pantalla).
                const { states: reservationStates, degraded } = await getWishlistReservationStatesSafe(targetUserId);
                setReservationDegraded(degraded);

                const mappedItems: GiftItem[] = (data || []).map(item => ({
                    id: item.id,
                    title: item.title,
                    links: item.links || [],
                    imageUrl: item.image_url,
                    // `price_numeric` es la columna viva; `toPriceNumber` acepta que
                    // PostgREST devuelva el `numeric` como número o como cadena.
                    price: toPriceNumber(item.price_numeric),
                    // La moneda viaja con el precio hasta el detalle: sin esto la vista que usan
                    // los demás para reservar pintaba en euros un deseo guardado en dólares.
                    currency: toCurrencyCode(item.currency),
                    notes: item.notes,
                    priority: item.priority as Priority,
                    reservationState: reservationStates.has(item.id)
                        ? (reservationStates.get(item.id) ? 'reserved_by_me' : 'reserved_by_other') as ReservationState
                        : (degraded ? 'unknown' : 'available') as ReservationState,
                    // La categoría (T9b2 · S24, S25): la ven también los amigos, en la tarjeta, en la
                    // banda del detalle y en las filas de «Otros deseos». Una fila sin ella se lee
                    // como «Otro regalo».
                    category: categoryMeta(item.category).key,
                }));

                setItems(mappedItems);
            } catch (err: any) {
                console.error('Error loading wishlist:', err);
                setError(err.message || "Error al cargar la lista de deseos");
            } finally {
                setLoading(false);
            }
        };

        loadWishlist();
    }, [targetUserId, mostrarDemo, recarga]);

    /** La ficha sigue montada (ver `montada`): desmontada, lo que llegue tarde no pinta nada. */
    useEffect(() => {
        montada.current = true;

        return () => {
            montada.current = false;
        };
    }, []);

    /**
     * Tu alias de esa persona (`user_aliases`, S17) llega **cuando llega** (R3-002): va en paralelo
     * al perfil y a los deseos, y se aplica al recibirlo; la ficha no espera por él. En tu propia
     * ficha no se pide (el alias nunca se pinta) ni con los datos del tour (ese miembro no existe en
     * `user_aliases`). Si la lectura falla, se queda el nombre público.
     */
    useEffect(() => {
        if (!targetUserId || mostrarDemo) return undefined;

        // Sin saber quién eres no hay alias que leer; y en tu ficha no hay nada que enseñar.
        if (!viewerId || viewerId === targetUserId) {
            aliasConfirmado.current = null;
            setAlias(null);
            return undefined;
        }

        let cancelado = false;

        const leerAlias = async () => {
            const aliasMios = await getUserAliases();
            if (cancelado) return;
            const leido = (aliasMios?.[targetUserId] ?? '').trim() || null;
            // Con una escritura pedida manda ella; lo leído queda de base por si falla (REG-001).
            if (aliasPedido.current > 0) {
                aliasConfirmado.current ||= leido;
                return;
            }
            aliasConfirmado.current = leido;
            setAlias(leido);
        };

        void leerAlias().catch((aliasError) => {
            console.error('Error fetching aliases:', aliasError);
            if (cancelado || aliasPedido.current > 0) return;
            aliasConfirmado.current = null;
            setAlias(null);
        });

        return () => {
            cancelado = true;
        };
    }, [targetUserId, mostrarDemo, viewerId]);

    // Los grupos del dueño de la lista se piden aparte: la política RLS de `group_members` sólo
    // deja leer los grupos que compartes, así que la respuesta es exactamente lo que el detalle
    // puede decir. Si falla, el detalle se abre igual sin la línea de grupos.
    useEffect(() => {
        if (!targetUserId || mostrarDemo) {
            setPersonGroups([]);
            return undefined;
        }

        let cancelado = false;

        void loadPersonGroups(targetUserId).then((grupos) => {
            if (!cancelado) setPersonGroups(grupos);
        });

        return () => {
            cancelado = true;
        };
    }, [targetUserId, mostrarDemo]);

    /**
     * Pinta el nuevo estado de reserva del deseo en **los tres** sitios donde vive: la rejilla, el
     * detalle abierto y la hoja de confirmación. Sin esto el detalle seguiría ofreciendo reservar
     * un deseo que ya es de otra persona.
     */
    const aplicarEstadoReserva = (itemId: string, state: ReservationState): void => {
        const conEstado = (i: GiftItem): GiftItem =>
            i.id === itemId ? { ...i, reservationState: state } : i;
        setItems((prev) => prev.map(conEstado));
        setSelectedItem((prev) => (prev ? conEstado(prev) : prev));
        setConfirmandoReserva((prev) => (prev ? conEstado(prev) : prev));
    };

    /**
     * Reservar **pide confirmación** (decisión del propietario en S16): tanto desde la tarjeta de
     * la lista como desde la barra fija del detalle, esto sólo abre la hoja. La escritura ocurre al
     * confirmar, en `confirmarReserva`.
     */
    const handleReserve = (item: GiftItem) => {
        if (!user?.id) {
            showToast('Inicia sesión para reservar un regalo.', 'error');
            return;
        }

        setConfirmandoReserva(item);
    };

    /** La reserva, ya confirmada en la hoja. Se pide **una sola vez**: no hay bucle de reintentos. */
    const confirmarReserva = async () => {
        const item = confirmandoReserva;
        if (!item || !user?.id || reservandoIds.has(item.id)) return;

        // Al terminar sólo se cierra la hoja si sigue siendo la de **este** deseo.
        const cerrarSiEsLaSuya = () =>
            setConfirmandoReserva((abierta) => (abierta?.id === item.id ? null : abierta));

        setReservandoIds((ids) => new Set(ids).add(item.id));
        try {
            await reserveWishlistItem(item.id, user.id);
            aplicarEstadoReserva(item.id, 'reserved_by_me');
            cerrarSiEsLaSuya();
            showToast(RESERVED_TOAST);
        } catch (err) {
            console.error('Error reserving item:', err);
            cerrarSiEsLaSuya();

            if (err instanceof WishNotAvailableError) {
                // El dueño lo marcó recibido mientras lo reservábamos (T9a1, R3-001). No es «ya
                // reservado»: el deseo ya no se puede regalar, así que se dice su frase, se cierra
                // el detalle —ya no hay nada que enseñar— y se vuelve a leer la lista del dueño.
                showToast(err.message, 'error');
                setSelectedItem(null);
                setRecarga((turno) => turno + 1);
                return;
            }

            if (err instanceof WishAlreadyReservedError) {
                // La carrera de dos reservas: la clave primaria de `wishlist_reservations.item_id`
                // rechazó la segunda inserción (`23505`). Pero un `23505` **no siempre es otra
                // persona**: la reserva que choca puede ser la mía (otra pestaña, otro dispositivo,
                // una respuesta que se perdió). Se vuelve a preguntar por el estado **de ese deseo**
                // con el RPC de siempre —nunca con una consulta a `wishlist_reservations`, y sin
                // leer jamás `reserver_id`— y se cuenta lo que dice.
                const { states, degraded } = await getWishlistReservationStatesSafe(targetUserId);
                // Durante la relectura se puede haber vuelto a abrir la hoja de este deseo: ya está
                // resuelto, así que se cierra otra vez para no dejar «Confirmar» activo sobre él.
                cerrarSiEsLaSuya();
                if (!degraded && states.get(item.id) === true) {
                    aplicarEstadoReserva(item.id, 'reserved_by_me');
                    showToast(ALREADY_RESERVED_BY_ME_TOAST, 'info');
                    return;
                }

                // Si el RPC dice que no es mía —o si la relectura falla y no se puede afirmar
                // nada— se queda el mapa de siempre: reservado por otra persona, dicho sin autoría.
                aplicarEstadoReserva(item.id, 'reserved_by_other');
                showToast(ALREADY_RESERVED_TOAST, 'error');
                return;
            }

            showToast(getWishActionErrorMessage(err, 'No se pudo reservar el regalo'), 'error');
        } finally {
            setReservandoIds((ids) => {
                const siguientes = new Set(ids);
                siguientes.delete(item.id);
                return siguientes;
            });
        }
    };

    /** Dejar de reservarlo se deshace sin confirmación, como hasta ahora (S16). */
    const handleCancelReserve = async (item: GiftItem) => {
        if (!user?.id) {
            showToast('Inicia sesión para gestionar la reserva.', 'error');
            return;
        }

        try {
            await cancelWishlistReservation(item.id, user.id);
            aplicarEstadoReserva(item.id, 'available');
            showToast(CANCELED_TOAST, 'info');
        } catch (err) {
            console.error('Error canceling reservation:', err);
            showToast(getWishActionErrorMessage(err, 'No se pudo cancelar la reserva'), 'error');
        }
    };

    /** Escribe el alias detrás de la escritura anterior (`''` borra la fila) y dice si se pudo. */
    const escribirAlias = (valor: string): Promise<boolean> => {
        const pedido = ++aliasPedido.current;
        const limpio = valor.trim() || null;
        const escritura = aliasEnFila.current.then(() => setUserAlias(targetUserId, valor));
        aliasEnFila.current = escritura.catch(() => undefined);

        /**
         * La última escritura manda, sí, pero **mande el resultado que mande**: si la que se guardó
         * fue una anterior, su alias es el que la base tiene y el que hay que enseñar. Nunca vuelve
         * el nombre público por un fallo posterior (REG-001). Y si esta ficha ya no está —la persona
         * cambió y se montó otra—, aquí no se pinta nada (R4-001).
         */
        const aplicarLoConfirmado = () => {
            if (!montada.current) return;
            if (pedido === aliasPedido.current) setAlias(aliasConfirmado.current);
        };

        return escritura.then(
            (guardado) => {
                if (guardado && montada.current) aliasConfirmado.current = limpio;
                aplicarLoConfirmado();
                return guardado;
            },
            (fallo) => {
                aplicarLoConfirmado();
                throw fallo;
            },
        );
    };

    /**
     * Guardar el alias, ya recortado por la hoja (`lib/people/alias.ts`): una sola escritura, con el
     * id de esa persona. `setUserAlias` devuelve `false` si no pudo (sin sesión o error de la base),
     * y eso **no** es un guardado: se lanza y la hoja lo cuenta sin cerrarse.
     */
    const guardarAlias = async (nuevoAlias: string) => {
        const limpio = nuevoAlias.trim();
        if (!limpio) return;

        if (!(await escribirAlias(limpio))) throw new Error(ALIAS_SAVE_ERROR);
    };

    /** Quitar el alias: el mismo camino de siempre, con el alias vacío (borra la fila). */
    const quitarAlias = async () => {
        if (!(await escribirAlias(''))) throw new Error(ALIAS_REMOVE_ERROR);
    };

    /**
     * En la lista de un miembro del tour no hay acciones que ofrecer (D1, D5): reservar y cancelar
     * escriben en la base de datos y estos deseos no existen allí. La tarjeta pinta el estado de
     * reserva igual —incluido el «Reservado» del que ya lo tiene otra persona—, pero sin botones.
     */
    const reservar = mostrarDemo ? undefined : handleReserve;
    const cancelarReserva = mostrarDemo ? undefined : handleCancelReserve;

    if (error) {
        return (
            <View className="flex-1 items-center justify-center bg-surface p-6">
                <Text style={{ fontSize: 64 }} className="mb-4">😕</Text>
                <Text className="text-2xl font-display text-on-background mb-2">No se pudo cargar la lista</Text>
                <Text className="text-on-surface/70 text-center font-sans-medium mb-8">{error}</Text>
                <PrimaryButton onPress={() => router.replace('/')} accessibilityLabel="Volver al inicio">
                    Volver al inicio
                </PrimaryButton>
            </View>
        );
    }

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-surface">
                <ActivityIndicator size="large" color="#B93D12" />
            </View>
        );
    }

    return (
        <ResponsiveLayout
            userId={user?.id ?? ''}
            activeTab="wishlist"
            setActiveTab={(tab) => router.push(`/?tab=${tab}` as any)}
            onSignOut={signOut}
        >
            <View className="p-4">
                {/* Header Section */}
                <View className={`flex-row justify-between items-center mb-10 ${isDesktop ? 'px-0' : 'px-2'}`}>
                    <View className="flex-row items-center flex-1">
                        <Pressable
                            onPress={() => router.back()}
                            accessibilityRole="button"
                            accessibilityLabel="Volver"
                            className="w-11 h-11 rounded-full bg-surface-container-low items-center justify-center mr-4"
                        >
                            {/* 16px: el tamaño del glifo de flecha atrás anterior. */}
                            <AppIcon name="arrow-left" size={16} className="text-on-surface" />
                        </Pressable>
                        <View className="flex-1">
                            <Text className="text-3xl font-display text-on-background tracking-tight" numberOfLines={1}>
                                Lista de {perfilVisible?.display_name || targetUserName || 'Usuario'}
                            </Text>
                            <Text className="text-on-surface/70 font-sans-bold uppercase text-xs tracking-widest mt-2">
                                Wishlist pública
                            </Text>
                        </View>
                    </View>

                    {!isDesktop && (
                        <Pressable
                            onPress={() => setShowInfo(true)}
                            accessibilityRole="button"
                            accessibilityLabel="Información del perfil"
                            testID="wishlist-profile-info-button"
                            className="w-12 h-12 shrink-0 rounded-full bg-surface-container-low items-center justify-center ring-1 ring-outline-variant/25 active:opacity-80"
                        >
                            <Text
                                className="text-primary font-display font-bold text-lg"
                                style={{ lineHeight: 20 }}
                            >
                                i
                            </Text>
                        </Pressable>
                    )}
                </View>

                {/* «Editar alias» (07 · P7, T6c · S17): el alias de persona se edita desde su ficha. */}
                {mostrarAlias ? (
                    <View className="-mt-6 mb-6 flex-row justify-end">
                        <Pressable
                            onPress={() => setAliasSheetOpen(true)}
                            accessibilityRole="button"
                            accessibilityLabel={ALIAS_EDIT_ACTION}
                            testID="alias-edit-button"
                            className="min-h-[44px] shrink-0 flex-row items-center gap-1.5 rounded-full border-2 border-border-strong bg-surface px-3.5 py-1.5 active:bg-hover-control"
                        >
                            <AppIcon
                                name="edit-2"
                                size={16}
                                className="text-ink"
                                accessibilityElementsHidden
                                importantForAccessibility="no"
                            />
                            <Text className="text-[16px] font-sans-bold text-ink">{ALIAS_EDIT_ACTION}</Text>
                        </Pressable>
                    </View>
                ) : null}

                {reservationDegraded ? (
                    <View className="mb-6 rounded-2xl bg-surface-container-low px-4 py-3">
                        <Text className="text-xs font-sans-medium text-on-surface/70">
                            No se pudo comprobar el estado de las reservas: puede que un regalo ya esté reservado. Recarga la página para verlo con certeza.
                        </Text>
                    </View>
                ) : null}

                <View className={`flex-row ${isDesktop ? 'gap-10' : ''}`}>
                    {/* Main Content (Wishlist Grid) */}
                    <View className={`flex-1`} {...objetivoLista}>
                        {deseosMostrados.length === 0 ? (
                            <View className="items-center justify-center py-20 opacity-80">
                                <View className="w-24 h-24 bg-surface-container-low rounded-full items-center justify-center mb-6">
                                    <AppIcon name="gift" size={40} className="text-on-surface/70" />
                                </View>
                                <Text className="text-2xl font-display text-on-background mb-2 text-center">Lista vacía</Text>
                                <Text className="text-on-surface/70 font-sans-medium text-center">Este usuario aún no ha añadido deseos.</Text>
                            </View>
                        ) : (
                            <View className={`grid auto-rows-fr gap-4 ${isDesktop ? 'grid-cols-3' : 'grid-cols-2'}`}>
                                {/* Misma rejilla de filas iguales que en la lista propia: las
                                    tarjetas de **otro** miembro también tienen que medir lo
                                    mismo, con y sin descripción. */}
                                {deseosMostrados.map((item) => (
                                    <WishlistCard
                                        key={item.id}
                                        item={item}
                                        isOwner={isOwner}
                                        onClick={setSelectedItem}
                                        onReserve={reservar}
                                        onCancelReserve={cancelarReserva}
                                    />
                                ))}
                            </View>
                        )}
                    </View>

                    {/* Desktop Sidebar (Profile Info) */}
                    {isDesktop && (
                        <View className="w-80">
                            <ProfileInfoSection profile={perfilVisible} isDesktop={true} />
                        </View>
                    )}
                </View>
            </View>

            <WishDetailModal
                visible={!!selectedItem}
                item={selectedItem}
                onClose={() => setSelectedItem(null)}
                isOwner={isOwner}
                onReserve={reservar}
                onCancelReserve={cancelarReserva}
                person={perfilVisible}
                personGroups={personGroups}
                siblings={deseosMostrados}
                onOpenSibling={setSelectedItem}
            />

            {/* Una sola confirmación para los dos disparadores: la tarjeta de la lista y la barra
                fija del detalle. Se pinta aquí porque la comparten. */}
            <ReserveConfirmSheet
                visible={!!confirmandoReserva}
                wish={confirmandoReserva ? reserveSheetWish(confirmandoReserva) : null}
                // La hoja se cierra **siempre**, también con la reserva en vuelo (R3-002/R4-001):
                // si la petición se cuelga, el usuario no puede quedarse encerrado. Cerrar no
                // cancela la inserción ni la repite —la respuesta sigue llegando a la lista y al
                // detalle— y el botón de confirmar sigue protegido por `busy`.
                onClose={() => setConfirmandoReserva(null)}
                onConfirm={confirmarReserva}
                busy={!!confirmandoReserva && reservandoIds.has(confirmandoReserva.id)}
            />

            {/* La hoja del alias (07 · P7, T6c): sólo en la ficha de otra persona. */}
            {mostrarAlias ? (
                <AliasSheet
                    visible={aliasSheetOpen}
                    onClose={() => setAliasSheetOpen(false)}
                    publicName={nombrePublico}
                    avatar={perfilMostrado?.avatar_url}
                    groups={personGroups}
                    celebration={celebracionPersona}
                    alias={alias}
                    onSave={guardarAlias}
                    onRemove={quitarAlias}
                />
            ) : null}

            {/* Mobile Info Modal */}
            <Modal
                visible={showInfo}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowInfo(false)}
            >
                <View className="flex-1 justify-end bg-on-surface/40">
                    <View
                        className="bg-surface/95 backdrop-blur-xl rounded-t-[40px] max-h-[80%]"
                        style={{
                            // Antes `pb-10` fijo (40px): menos que 34px de barra + 24px de
                            // aire. En escritorio `env()` = 0px → 2.5rem, el valor de hoy.
                            // Cast `as any`: calc CSS de RNW fuera de `DimensionValue`.
                            paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom))' as any,
                        }}
                    >
                        <View className="items-center py-4">
                            <View className="w-12 h-1.5 bg-outline-variant/30 rounded-full" />
                        </View>

                        <View className="px-6 flex-row justify-between items-center mb-2">
                            <Text className="text-2xl font-display text-on-background">Información</Text>
                            <Pressable
                                onPress={() => setShowInfo(false)}
                                accessibilityRole="button"
                                accessibilityLabel="Cerrar información"
                                testID="info-sheet-close"
                                className="w-11 h-11 rounded-full bg-surface-container-low items-center justify-center"
                            >
                                {/* 16px: el tamaño del glifo de cerrar anterior. */}
                                <AppIcon name="x" size={16} className="text-on-surface/70" />
                            </Pressable>
                        </View>

                        <ScrollView className="px-4">
                            <ProfileInfoSection profile={perfilVisible} isDesktop={false} />
                        </ScrollView>
                    </View>
                </View>
            </Modal>
            {ToastComponent}
        </ResponsiveLayout>
    );
}

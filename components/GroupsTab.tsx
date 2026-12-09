import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View, type ViewStyle } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { updateGroupName, deleteGroup, joinGroup } from '@/lib/group-utils';
import { getSiteBaseUrl } from '@/lib/site-url';
import { useToast } from '@/components/Toast';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { useTourTarget } from '@/components/tour/TourTargetProvider';
import { GroupCard, type Group } from '@/components/GroupCard';
import { GroupRow } from '@/components/people/GroupRow';
import { PersonRow } from '@/components/people/PersonRow';
import { PersonasSkeleton } from '@/components/people/PersonasSkeleton';
import {
    CrossViewJump,
    EmptyAlone,
    EmptyPeople,
    NoResults,
    PersonasSearch,
    PersonasSegmented,
    RememberNote,
    resultsSummary,
} from '@/components/people/pieces';
import {
    groupMemberLines,
    nearestCelebration,
    peopleCountLine,
    searchGroups,
    searchPeople,
    type GroupMemberLine,
} from '@/lib/people/personas';
import {
    loadGroupPeople,
    loadPersonas,
    type GroupRow as GroupRowData,
    type PersonasData,
} from '@/lib/people/load';
import { JoinGroupSheet, type JoinedGroup } from '@/components/people/JoinGroupSheet';
import {
    JOIN_DESKTOP_EMPTY_NOTICE,
    JOIN_DESKTOP_HINT,
    JOIN_DESKTOP_LABEL,
    JOIN_DESKTOP_SUBMIT,
    isJoinableCode,
    memberLine,
    normalizeGroupCode,
} from '@/lib/people/join';
import { setLastView, useLastView } from '@/lib/people/last-view';

/**
 * La pestaña «Personas» (07 · T6a · S4, S7, S17): una sola pestaña con **dos vistas** y un
 * selector «Personas | Grupos».
 *
 * Lo que el tramo promete, y dónde se cumple:
 *
 * - **Abre en «Personas» y recuerda la última vista** en el dispositivo (`lib/people/last-view.ts`):
 *   si dejaste «Grupos», al volver sigues en «Grupos». La apertura se decide antes del primer
 *   pintado (la instantánea lee el dispositivo), así que la vista no parpadea.
 * - **«Personas» lista a cada persona una vez, sin ti**, con los deseos que puedes ver, sus grupos
 *   como enlaces **fuera** del enlace de la persona y la fecha que se acerca
 *   (`components/people/PersonRow.tsx`, modelo en `lib/people/personas.ts`).
 * - **«Grupos» llama a cada grupo por su nombre público**: el alias de grupo ya no se lee ni se
 *   edita en ninguna parte (S17).
 * - **Cada vista tiene su buscador** y la búsqueda no se borra sola: sin resultados se ofrece
 *   limpiarla y saltar a la otra vista con la misma palabra (07 · P2, P9). El salto **aterriza en la
 *   palabra que anuncia** (la de la vista abierta) y en escritorio no se ofrece: allí las dos
 *   columnas están a la vista y la de grupos no tiene buscador con el que ver o limpiar un filtro.
 * - **Escritorio en dos columnas** «Tus personas» / «Tus grupos», sin selector (D1), con el mismo
 *   aviso de carga que el móvil cuando la carga falla.
 *
 * Lo que **no** entra aquí: el alias de persona se edita **en su ficha** (T6c, `app/wishlist/[id]`,
 * 07 · P7), no en esta lista, y al volver de la ficha la pestaña se relee en el foco para que el
 * nombre que ves sea el que acabas de guardar. «Unirme con un código» es la hoja de T6b; la ruta de
 * siempre, `/groups/join`, sigue siendo la de los enlaces de invitación.
 */

export interface GroupsTabProps {
    userId: string;
    /**
     * Grupos de demostración del tour (S4, D1; S17: «los datos de ejemplo del tour se siguen
     * pintando»). Con esto puesto la pestaña pinta la tarjeta del grupo de ejemplo y **no**
     * consulta ni escribe: ni Supabase, ni renombrar, ni eliminar, ni apodos. Se conserva la tarjeta
     * de siempre porque lo que el recorrido enseña es justamente eso: un grupo con sus personas.
     */
    demoData?: { groups: readonly Group[] };
}

/**
 * «Compartir» de un grupo de demostración: no hace nada, a propósito.
 *
 * La tarjeta exige el manejador para pintarse, pero el código de invitación de un grupo que no
 * existe en la base de datos no sirve para nada, así que el botón está y no reparte nada.
 */
function ignorarPulso() {}

export function GroupsTab({ userId, demoData }: GroupsTabProps) {
    const demoGroups = demoData?.groups;
    // Objetivos del tour (S3, S7): la lista y los dos botones de la vista «Grupos». Se registran
    // siempre y son inertes cuando no hay tour montado.
    const objetivoLista = useTourTarget('grupos-lista');
    const objetivoUnirse = useTourTarget('grupos-unirse');
    const objetivoCrear = useTourTarget('grupos-crear');
    const router = useRouter();
    const isDesktop = useIsDesktop();
    const { showToast, ToastComponent } = useToast();

    const [data, setData] = useState<PersonasData>({ groups: [], people: [], profiles: {} });
    // Para qué usuario están cargados los datos: así la carga se vuelve a encender sola al cambiar
    // de cuenta, sin fijar el estado desde el efecto.
    const [loadedForUserId, setLoadedForUserId] = useState<string | null>(null);
    /**
     * Cuántas veces se ha pedido la carga. Sube al unirse: así la lista se vuelve a leer y el grupo
     * nuevo aparece, que es lo que hace hoy la ruta `/groups/join` al terminar (reemplaza por la
     * portada, con la lista ya recargada).
     *
     * La recarga **no** vuelve a pintar el esqueleto: mientras llega, se sigue viendo la lista de
     * antes —y la confirmación de la hoja, que vive en este mismo árbol—. El esqueleto es para la
     * primera carga, cuando todavía no hay nada que enseñar.
     */
    const [reloadCount, setReloadCount] = useState(0);
    const loading = !demoGroups && loadedForUserId !== userId;

    const [loadError, setLoadError] = useState<string | null>(null);
    const [shareModalOpen, setShareModalOpen] = useState(false);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [renameModalOpen, setRenameModalOpen] = useState(false);
    const [groupToRename, setGroupToRename] = useState<{ id: string; name: string } | null>(null);
    const [newName, setNewName] = useState('');
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [groupToDelete, setGroupToDelete] = useState<{ id: string; name: string } | null>(null);

    /**
     * ¿Hay un menú de grupo abierto? Mientras lo haya, la **capa** de la lista sube por encima del
     * bloque de acciones que viene después en el DOM (07 · P2: el menú se abre encima de todo).
     *
     * Subir sólo la fila no basta: en React Native Web cada `View` es su propio contexto de
     * apilado (`position: relative` + `z-index: 0`), así que el `zIndex` de la fila queda encerrado
     * dentro de la lista y el bloque de acciones —otro hermano posterior, con su propio contexto—
     * la pisa. Medido a 390, 360 y 768 px: el toque en «Cambiar nombre» de la última fila
     * aterrizaba en «Crear un grupo» y la app se iba a `/groups/create`.
     */
    const [groupMenuOpen, setGroupMenuOpen] = useState(false);
    const menuLayerStyle: ViewStyle = { position: 'relative', zIndex: groupMenuOpen ? 60 : 0 };

    /**
     * La hoja de «Unirme con un código» (07 · P4–P6 · S17). Vive aquí y no en una ruta: la acción de
     * la pestaña abre la hoja en vez de llevar a `/groups/join`, que es la dirección que siguen
     * abriendo los enlaces de invitación (S7).
     */
    const [joinOpen, setJoinOpen] = useState(false);
    /** El código con el que arranca la hoja: el de la tarjeta de escritorio, o nada. */
    const [joinInitialCode, setJoinInitialCode] = useState('');
    /** La tarjeta de escritorio ya trae el código y su botón: la hoja lo manda al abrirse. */
    const [joinSubmitOnOpen, setJoinSubmitOnOpen] = useState(false);
    /** El campo en línea de la tarjeta «Crear o unirme» (D1). */
    const [inlineCode, setInlineCode] = useState('');
    const [inlineNotice, setInlineNotice] = useState<string | null>(null);

    // La vista recordada en el dispositivo; con datos del tour se enseña «Grupos», que es el grupo
    // de ejemplo que el recorrido acaba de anunciar.
    const rememberedView = useLastView();
    const [view, setView] = useState(rememberedView);
    const effectiveView = demoGroups ? 'groups' : view;
    // Cada vista tiene su búsqueda: cambiar de vista no borra lo escrito en la otra.
    const [queries, setQueries] = useState<{ people: string; groups: string }>({ people: '', groups: '' });

    const hoy = useMemo(() => new Date(), []);

    useEffect(() => {
        if (demoGroups) return;

        void (async () => {
            try {
                const datos = await loadPersonas(userId);
                setData(datos);
                setLoadError(null);
            } catch (error) {
                console.error('Error fetching groups:', error);
                setData({ groups: [], people: [], profiles: {} });
                setLoadError('No se han podido cargar tus grupos. Vuelve a entrar en la pestaña.');
            } finally {
                setLoadedForUserId(userId);
            }
        })();
    }, [userId, demoGroups, reloadCount]);

    /**
     * Volver a la pestaña la vuelve a leer (07 · P7, T6c · S17).
     *
     * El alias de persona se edita en **su ficha** (`/wishlist/[id]`), que se abre encima: esta
     * pestaña se queda montada detrás, así que un efecto de montaje no se vuelve a ejecutar y el
     * nombre seguiría siendo el viejo al volver. Es la misma razón por la que `WishListTab` relee en
     * el foco, y también trae al día los deseos que has podido ver de cada persona.
     *
     * El **primer** foco es el del montaje: la carga de arriba ya está en marcha, así que no se pide
     * dos veces lo mismo al abrir la app. La recarga no repinta el esqueleto (`loading` sólo mira al
     * usuario), de modo que la lista sigue a la vista mientras llega la nueva.
     */
    const primerFoco = useRef(true);
    useFocusEffect(
        useCallback(() => {
            if (primerFoco.current) {
                primerFoco.current = false;
                return;
            }

            // Con los datos del tour no se consulta nada, como en el resto de la pestaña.
            if (demoGroups) return;

            setReloadCount((cuenta) => cuenta + 1);
        }, [demoGroups]),
    );

    const groups: readonly GroupRowData[] = data.groups;
    const people = data.people;
    const groupById = useMemo(() => new Map(groups.map((grupo) => [grupo.id, grupo])), [groups]);

    const groupCount = demoGroups ? demoGroups.length : groups.length;
    // Sin ningún grupo: el vacío P8 ya trae las dos acciones (con los objetivos del tour), así que
    // el bloque de acciones no se pinta otra vez (el artboard las muestra una sola vez).
    const sinGrupos = !demoGroups && groupCount === 0;

    const cambiarVista = (siguiente: 'people' | 'groups') => {
        setView(siguiente);
        setLastView(siguiente);
        // El menú de una fila se va con su vista: la capa que subió no puede quedarse arriba.
        setGroupMenuOpen(false);
    };

    /**
     * El salto a la otra vista (07 · P2, P9): se lleva **la palabra que estabas escribiendo**, que es
     * la que la línea del salto anuncia. Si la vista de destino tenía una búsqueda propia, se
     * sustituye: anunciar «1 grupo coincide con «mar» en «Grupos»» y aterrizar en el «amig» que
     * quedó allí era llegar a una pantalla distinta de la prometida (R3-002).
     */
    const saltarAOtraVista = (destino: 'people' | 'groups') => {
        const palabra = destino === 'people' ? queries.groups : queries.people;

        setQueries((previo) =>
            destino === 'people' ? { ...previo, people: palabra } : { ...previo, groups: palabra },
        );
        cambiarVista(destino);
    };

    /**
     * «Invitar a alguien» desde el vacío de «Personas» (el caso que el 07 no dibuja): el verbo y el
     * comportamiento son los del artboard 04 —«Invitar a alguien», nota 4: «no pregunta nada y abre
     * directamente el enlace y el código»—, y el código es de un grupo concreto. Con uno solo no hay
     * nada que elegir; con varios se abre la vista «Grupos», donde cada fila lleva su «Compartir
     * grupo» con el suyo. En escritorio no hay acción que ofrecer: la columna «Tus grupos» ya está a
     * la vista con esos mismos botones (D1).
     */
    const invitarDesdeElVacio = () => {
        if (groups.length === 1) {
            abrirCompartir(groups[0].id);
            return;
        }

        cambiarVista('groups');
    };

    const peopleResults = searchPeople(people, queries.people);
    const groupResults = searchGroups(groups, queries.groups);
    // La cuenta de la otra vista se hace con la palabra de **la vista abierta**: es lo que se
    // llevará el salto (07 · P2), así que lo que se anuncia es lo que se va a encontrar allí.
    const groupsForQuery = searchGroups(groups, queries.people);
    const peopleForQuery = searchPeople(people, queries.groups);

    // El salto a la otra vista con la misma palabra (07 · P2): sólo cuando allí hay algo que ver.
    const crossTarget = effectiveView === 'people' && queries.people.trim()
        ? { view: 'groups' as const, count: groupsForQuery.length }
        : effectiveView === 'groups' && queries.groups.trim()
            ? { view: 'people' as const, count: peopleForQuery.length }
            : null;

    // -----------------------------------------------------------------------------------------
    // «Unirme con un código» (07 · P4–P6 · S17)
    // -----------------------------------------------------------------------------------------
    /**
     * La acción de la pestaña abre la hoja en vez de navegar (S17). Con datos del tour no se abre:
     * el grupo de ejemplo no existe en la base y unirse escribiría donde no se debe.
     */
    const abrirHojaDeUnirse = (codigoInicial = '', mandarAlAbrir = false) => {
        if (demoGroups) return;

        setJoinInitialCode(codigoInicial);
        setJoinSubmitOnOpen(mandarAlAbrir);
        setJoinOpen(true);
    };

    /**
     * El campo en línea de escritorio (D1) usa **la misma** lógica: normaliza, no manda nada con el
     * campo vacío y enseña el resultado donde lo enseña el móvil, en la hoja. Así el estado de P5 y
     * el de P6 existen una sola vez y no hay dos comportamientos que se separen con el tiempo.
     */
    const unirseDesdeLaTarjeta = () => {
        const limpio = normalizeGroupCode(inlineCode);

        if (!isJoinableCode(limpio)) {
            setInlineNotice(JOIN_DESKTOP_EMPTY_NOTICE);
            return;
        }

        setInlineNotice(null);
        abrirHojaDeUnirse(limpio, true);
    };

    /**
     * Las personas de un grupo que **ya está en la lista**, con lo que la pestaña tiene cargado: sus
     * nombres (alias incluidos), los deseos que ves y su fecha. Es el caso de «ya eras miembro»: no
     * hay nada que volver a leer, y así la hoja dice exactamente lo mismo que la vista «Personas».
     */
    const miembrosDesdeLaLista = (grupo: GroupRowData): GroupMemberLine[] =>
        people
            .filter((persona) => persona.id !== userId && grupo.memberIds.includes(persona.id))
            .map((persona) => ({
                id: persona.id,
                name: persona.name,
                avatar: persona.avatar,
                meta: memberLine(persona.wishCount, nearestCelebration(data.profiles[persona.id], hoy)),
            }));

    /**
     * El alta: **una sola** llamada a `joinGroup`, para la hoja y para la tarjeta. Lo que devuelve
     * llena la confirmación de P6 y, si el grupo era nuevo, refresca la pestaña para que aparezca en
     * «Grupos» (lo mismo que hace hoy la ruta de siempre al terminar).
     */
    const unirseConCodigo = async (codigo: string): Promise<JoinedGroup> => {
        // El `userId` que la pestaña ya tiene: no hay que preguntar por la sesión otra vez.
        const { group } = await joinGroup({ groupCode: codigo, userId });

        const yaEnLaLista = groupById.get(group.id);

        if (yaEnLaLista) {
            return {
                id: group.id,
                name: group.name,
                memberCount: yaEnLaLista.memberCount,
                members: miembrosDesdeLaLista(yaEnLaLista),
            };
        }

        // Grupo nuevo: sus personas no estaban en la foto anterior, así que se piden ya dentro, con la
        // misma carga que la lista (`loadGroupPeople`): los deseos que ves y el nombre que ves tienen
        // que ser los mismos aquí y en «Personas».
        // El alta ya está hecha: si esta lectura falla, la hoja confirma igual (sin recuento ni lista,
        // que no se conocen) en vez de decir que no pudiste unirte e invitar a repetir algo ya hecho.
        setReloadCount((previo) => previo + 1);

        let cargadas: Awaited<ReturnType<typeof loadGroupPeople>>;

        try {
            cargadas = await loadGroupPeople(group.id, userId);
        } catch (error) {
            console.error('Error loading the people of the joined group:', error);

            return { id: group.id, name: group.name, memberCount: null, members: [] };
        }

        const { people: personas, wishCounts, aliases } = cargadas;

        return {
            id: group.id,
            name: group.name,
            memberCount: personas.length + 1,
            members: groupMemberLines({
                members: personas,
                aliases,
                wishCounts,
                today: hoy,
                line: memberLine,
            }),
        };
    };

    const verGrupo = (groupId: string) => {
        router.push(`/groups/${groupId}` as never);
    };

    /** Cerrar la hoja deja la pestaña donde estaba; «Seguir en Personas» además cambia de vista. */
    const cerrarHojaDeUnirse = () => {
        setJoinOpen(false);
    };

    const seguirEnPersonas = () => {
        setJoinOpen(false);
        cambiarVista('people');
    };

    const abrirCompartir = (groupId: string) => {
        setSelectedGroupId(groupId);
        setShareModalOpen(true);
    };

    const closeShareModal = () => {
        setShareModalOpen(false);
        setTimeout(() => setSelectedGroupId(null), 300);
    };

    const copyToClipboard = async () => {
        if (selectedGroupId && Platform.OS === 'web') {
            try {
                await navigator.clipboard.writeText(selectedGroupId);
                showToast('Código copiado al portapapeles');
            } catch (err) {
                console.error('Failed to copy', err);
            }
        }
    };

    const shareNative = async () => {
        if (selectedGroupId && Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
            try {
                await navigator.share({
                    title: 'Únete a mi grupo en Muro de Deseos',
                    text: `Usa el código: ${selectedGroupId}`,
                    url: `${getSiteBaseUrl()}/groups/join?code=${selectedGroupId}`,
                });
            } catch {
                // El usuario cerró la hoja del sistema: no es un error.
            }
        } else {
            copyToClipboard();
        }
    };

    const openRenameModal = (groupId: string, currentName: string) => {
        setGroupToRename({ id: groupId, name: currentName });
        setNewName(currentName);
        setRenameModalOpen(true);
    };

    const handleRenameSubmit = async () => {
        if (!groupToRename || !newName.trim()) return;

        try {
            await updateGroupName(groupToRename.id, newName.trim());

            setData((previo) => ({
                ...previo,
                groups: previo.groups.map((grupo) =>
                    grupo.id === groupToRename.id ? { ...grupo, name: newName.trim() } : grupo,
                ),
            }));

            setRenameModalOpen(false);
            setGroupToRename(null);
        } catch (error) {
            console.error('Error renaming group:', error);
            showToast('No se pudo renombrar el grupo', 'error');
        }
    };

    const openDeleteModal = (groupId: string, currentName: string) => {
        setGroupToDelete({ id: groupId, name: currentName });
        setDeleteModalOpen(true);
    };

    const handleDeleteConfirm = async () => {
        if (!groupToDelete) return;

        try {
            await deleteGroup(groupToDelete.id);

            setData((previo) => ({
                ...previo,
                groups: previo.groups.filter((grupo) => grupo.id !== groupToDelete.id),
                // Fuera el grupo, fuera su gente de la lista de personas.
                people: previo.people
                    .map((persona) => ({
                        ...persona,
                        groupIds: persona.groupIds.filter((id) => id !== groupToDelete.id),
                    }))
                    .filter((persona) => persona.groupIds.length > 0),
            }));

            setDeleteModalOpen(false);
            setGroupToDelete(null);
        } catch (error) {
            console.error('Error deleting group:', error);
            showToast('No se pudo eliminar el grupo', 'error');
        }
    };

    // -----------------------------------------------------------------------------------------
    // Las piezas de cada vista, compartidas por las dos formas (móvil y escritorio).
    // -----------------------------------------------------------------------------------------
    /**
     * La lista de grupos. `resultados` es lo que se pinta: en móvil, la búsqueda de la vista; en
     * escritorio, **todos** los grupos —D1 no tiene buscador de grupos, así que una búsqueda que no
     * se puede ver ni limpiar no puede filtrar esa columna (R3-003)—.
     */
    const listaDeGrupos = (conObjetivo: boolean, resultados: readonly GroupRowData[] = groupResults) => (
        <View className="mt-1" style={menuLayerStyle} {...(conObjetivo ? objetivoLista : {})}>
            {resultados.map((grupo) => (
                <GroupRow
                    key={grupo.id}
                    group={grupo}
                    onShare={demoGroups ? undefined : abrirCompartir}
                    // El menú («Cambiar nombre», «Eliminar grupo») es de quien administra, como en
                    // la tarjeta de siempre (58ae6b2 · `isAdmin ?`): compartir lo ve todo el mundo.
                    onRename={demoGroups || !grupo.isAdmin ? undefined : openRenameModal}
                    onDelete={demoGroups || !grupo.isAdmin ? undefined : openDeleteModal}
                    onMenuOpenChange={demoGroups ? undefined : setGroupMenuOpen}
                />
            ))}
        </View>
    );

    const listaDePersonas = (isDesktop: boolean) => (
        <View className="mt-1">
            {peopleResults.map((persona) => (
                <PersonRow
                    key={persona.id}
                    person={persona}
                    groups={persona.groupIds
                        .map((id) => groupById.get(id))
                        .filter((grupo): grupo is GroupRowData => !!grupo)}
                    celebration={nearestCelebration(data.profiles[persona.id], hoy)}
                    isDesktop={isDesktop}
                />
            ))}
        </View>
    );

    /**
     * El vacío de una búsqueda sin resultados. `conSalto` se apaga en escritorio: allí las dos
     * columnas están a la vista y su columna de grupos no tiene buscador, así que un salto no lleva a
     * ninguna parte y sí podría dejarla filtrada sin control a la vista (R3-003).
     */
    const avisoSinResultados = (vista: 'people' | 'groups', onClear: () => void, conSalto = true) => (
        <NoResults
            query={vista === 'people' ? queries.people : queries.groups}
            view={vista}
            onClear={onClear}
            onJump={conSalto ? saltarAOtraVista : undefined}
            otherViewHasResults={
                conSalto && (vista === 'people' ? groupsForQuery.length > 0 : peopleForQuery.length > 0)
            }
        />
    );

    const accionesDeGrupos = (
        <View className="mt-3.5 gap-2.5">
            <View {...objetivoCrear}>
                <PrimaryButton
                    onPress={() => router.push('/groups/create' as never)}
                    accessibilityLabel="Crear un grupo"
                    className="w-full"
                    textClassName="text-on-primary font-sans-bold"
                >
                    Crear un grupo
                </PrimaryButton>
            </View>
            <View {...objetivoUnirse}>
                <Pressable
                    testID="join-action"
                    onPress={() => abrirHojaDeUnirse()}
                    accessibilityRole="button"
                    accessibilityLabel="Unirme con un código"
                    className="w-full min-h-[48px] flex-row items-center justify-center gap-2 rounded-full border-2 border-primary-line-strong bg-surface-container-lowest px-5 py-2.5 active:opacity-90"
                >
                    <AppIcon
                        name="key"
                        size={20}
                        className="text-primary-dark"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                    <Text className="text-[17px] font-sans-bold text-primary-dark">Unirme con un código</Text>
                </Pressable>
            </View>
        </View>
    );

    /**
     * El campo en línea de D1 (07 · D1, líneas 1745-1756): «¿Tienes un código?», el campo, «Unirme con
     * el código» y su pista. Es la misma lógica que la hoja —normaliza, no manda nada vacío y el
     * resultado se enseña en la hoja—, así que aquí sólo se recoge el código y se avisa de lo que
     * falta. Con datos del tour no se pinta: no hay nada que escribir.
     */
    const campoDeCodigoEnLinea = (
        <View className="mt-3.5">
            <Text className="text-[17px] font-sans-bold leading-[1.25] text-ink">{JOIN_DESKTOP_LABEL}</Text>
            <TextInput
                testID="join-inline-input"
                value={inlineCode}
                onChangeText={(valor) => {
                    setInlineCode(normalizeGroupCode(valor));
                    setInlineNotice(null);
                }}
                placeholder="Ej.: K7P2QX"
                placeholderTextColor="#5C4033"
                maxLength={8}
                autoCapitalize="characters"
                autoComplete="off"
                aria-label={JOIN_DESKTOP_LABEL}
                className="mt-1.5 h-14 w-full rounded-[14px] border-2 border-border-strong bg-surface px-3.5 text-center font-mono text-[22px] font-sans-bold tracking-[0.16em] text-ink"
                style={{ fontSize: 22 }}
            />
            <View className="mt-2.5" {...objetivoUnirse}>
                <Pressable
                    testID="join-action"
                    onPress={unirseDesdeLaTarjeta}
                    accessibilityRole="button"
                    accessibilityLabel={JOIN_DESKTOP_SUBMIT}
                    className="min-h-[48px] w-full flex-row items-center justify-center gap-2 rounded-full border-2 border-primary-line-strong bg-surface-container-lowest px-5 py-2.5 active:opacity-90"
                >
                    <AppIcon
                        name="key"
                        size={20}
                        className="text-primary-dark"
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                    />
                    <Text className="text-[17px] font-sans-bold text-primary-dark">{JOIN_DESKTOP_SUBMIT}</Text>
                </Pressable>
            </View>
            {inlineNotice ? (
                <Text testID="join-inline-notice" className="mt-2 text-[16px] leading-[1.4] text-danger">
                    {inlineNotice}
                </Text>
            ) : null}
            <Text className="mt-2 text-[16px] leading-[1.4] text-ink-2">{JOIN_DESKTOP_HINT}</Text>
        </View>
    );

    /** La hoja de unirse, con su único sitio de montaje (la comparten móvil y escritorio). */
    const hojaDeUnirse = demoGroups ? null : (
        <JoinGroupSheet
            visible={joinOpen}
            onClose={cerrarHojaDeUnirse}
            onSubmit={unirseConCodigo}
            onVerGrupo={verGrupo}
            onSeguir={seguirEnPersonas}
            initialCode={joinInitialCode}
            submitOnOpen={joinSubmitOnOpen}
        />
    );

    const encabezado = (titulo: string, subtitulo: string, isDesktop: boolean) => (
        <View className="px-1">
            <Text
                accessibilityRole="header"
                className={`font-display-extrabold leading-[1.1] tracking-[-0.02em] text-ink ${
                    isDesktop ? 'text-[24px]' : 'text-[30px]'
                }`}
            >
                {titulo}
            </Text>
            <Text
                testID={isDesktop ? undefined : 'personas-count'}
                className="mt-1 text-[17px] leading-[1.3] text-ink-2"
            >
                {subtitulo}
            </Text>
        </View>
    );

    // -----------------------------------------------------------------------------------------
    // Los tres diálogos de administración, intactos: la ficha del grupo es T7 y aquí sólo se
    // conserva lo que hoy funciona (compartir, cambiar el nombre público y eliminar).
    // -----------------------------------------------------------------------------------------
    const modales = (
        <>
            {hojaDeUnirse}
            {shareModalOpen ? (
                <View
                    className="absolute inset-0 z-[100] items-center justify-center px-4 bg-black/60"
                    style={Platform.OS === 'web' ? { position: 'fixed' as never } : {}}
                    accessibilityViewIsModal
                >
                    <Pressable className="absolute inset-0" onPress={closeShareModal} />
                    <View
                        className="w-full max-w-sm max-h-[85vh] overflow-y-auto bg-surface-container-lowest rounded-3xl p-8 shadow-ambient-lg"
                        style={{ maxHeight: '85dvh' } as never}
                    >
                        <View className="items-center mb-8">
                            <View className="w-20 h-20 bg-surface-container-low rounded-3xl items-center justify-center mb-4">
                                <AppIcon
                                    name="arrow-up-right"
                                    size={32}
                                    className="text-on-surface/70"
                                    importantForAccessibility="no"
                                />
                            </View>
                            <Text className="text-2xl font-display text-on-background mb-2">Invita a tus amigos</Text>
                            <Text className="text-on-surface/70 font-sans-medium text-center">
                                Comparte este código para que puedan unirse al grupo.
                            </Text>
                        </View>

                        <Pressable
                            onPress={copyToClipboard}
                            className="bg-surface-container-low rounded-3xl p-6 mb-8 items-center justify-center active:opacity-90"
                        >
                            <Text className="text-xl md:text-4xl font-mono font-sans-bold text-on-background tracking-wider md:tracking-widest uppercase break-all">
                                {selectedGroupId}
                            </Text>
                            <Text className="text-xs font-sans-bold text-on-surface/70 mt-2 uppercase tracking-widest">
                                Toca para copiar
                            </Text>
                        </Pressable>

                        <PrimaryButton
                            onPress={shareNative}
                            accessibilityLabel="Compartir enlace"
                            className="mb-4"
                            textClassName="text-on-primary font-sans-bold text-lg"
                        >
                            Compartir enlace
                        </PrimaryButton>

                        <Pressable
                            onPress={closeShareModal}
                            accessibilityRole="button"
                            accessibilityLabel="Cerrar"
                            className="w-full items-center py-2"
                        >
                            <Text className="text-primary font-sans-bold">Cerrar</Text>
                        </Pressable>
                    </View>
                </View>
            ) : null}

            {renameModalOpen ? (
                <View
                    className="absolute inset-0 z-[100] items-center justify-center px-4 bg-black/60"
                    style={Platform.OS === 'web' ? { position: 'fixed' as never } : {}}
                    accessibilityViewIsModal
                >
                    <Pressable className="absolute inset-0" onPress={() => setRenameModalOpen(false)} />
                    <View
                        className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-surface-container-lowest rounded-3xl p-6 shadow-ambient-lg"
                        style={{ maxHeight: '85dvh' } as never}
                    >
                        <Text className="text-xl font-display text-on-background mb-4">Cambiar nombre del grupo</Text>
                        <TextInput
                            value={newName}
                            onChangeText={setNewName}
                            accessibilityLabel="Nuevo nombre del grupo"
                            className="w-full px-4 py-3 rounded-full bg-surface-container-highest text-on-background font-sans-semibold mb-6"
                            style={{ fontSize: 16 }}
                            placeholder="Nuevo nombre"
                            autoFocus
                        />
                        <View className="flex-row gap-3 justify-end">
                            <Pressable
                                onPress={() => setRenameModalOpen(false)}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar"
                                className="px-4 py-2"
                            >
                                <Text className="text-primary font-sans-semibold">Cancelar</Text>
                            </Pressable>
                            <PrimaryButton onPress={handleRenameSubmit} accessibilityLabel="Guardar" className="px-6">
                                Guardar
                            </PrimaryButton>
                        </View>
                    </View>
                </View>
            ) : null}

            {deleteModalOpen ? (
                <View
                    className="absolute inset-0 z-[100] items-center justify-center px-4 bg-black/60"
                    style={Platform.OS === 'web' ? { position: 'fixed' as never } : {}}
                    accessibilityViewIsModal
                >
                    <Pressable className="absolute inset-0" onPress={() => setDeleteModalOpen(false)} />
                    <View
                        className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-surface-container-lowest rounded-3xl p-6 shadow-ambient-lg"
                        style={{ maxHeight: '85dvh' } as never}
                    >
                        <View className="w-12 h-12 rounded-full bg-primary/12 items-center justify-center mb-4">
                            <AppIcon name="trash-2" size={24} className="text-primary" />
                        </View>
                        <Text className="text-xl font-display text-on-background mb-2">¿Eliminar grupo?</Text>
                        <Text className="text-on-surface/70 mb-6 font-sans-medium">
                            Estás a punto de eliminar el grupo{' '}
                            <Text className="font-sans-bold text-on-background">
                                &quot;{groupToDelete?.name}&quot;
                            </Text>
                            . Esta acción no se puede deshacer.
                        </Text>
                        <View className="flex-row gap-3 justify-end">
                            <Pressable
                                onPress={() => setDeleteModalOpen(false)}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar"
                                className="px-4 py-2"
                            >
                                <Text className="text-primary font-sans-semibold">Cancelar</Text>
                            </Pressable>
                            <Pressable
                                onPress={handleDeleteConfirm}
                                accessibilityRole="button"
                                accessibilityLabel="Eliminar"
                                className="px-4 py-2 bg-primary rounded-full shadow-ambient"
                            >
                                <Text className="text-on-primary font-sans-semibold">Eliminar</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            ) : null}
        </>
    );

    /**
     * El aviso de que la carga falló, con el mismo texto en las dos formas de la pestaña. Antes sólo
     * lo pintaba la rama del móvil: en escritorio el fallo se leía como una cuenta vacía («no tienes
     * a nadie»), que es lo que el aviso existe para evitar (R3-001).
     */
    const avisoDeError = loadError ? (
        <Text testID="personas-error" className="mt-3 text-[16px] leading-[1.4] text-danger">
            {loadError}
        </Text>
    ) : null;

    if (loading) return <PersonasSkeleton isDesktop={isDesktop} />;

    // -----------------------------------------------------------------------------------------
    // Escritorio (D1): las dos listas a la vez, sin selector.
    // -----------------------------------------------------------------------------------------
    if (isDesktop) {
        return (
            <View className="flex-1 p-1 pb-10">
                {encabezado('Personas', peopleCountLine(people.length, groupCount), true)}
                {avisoDeError}

                <View className="mt-4 grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
                    <View className="rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-ambient">
                        <View className="flex-row items-start justify-between gap-5">
                            <View className="min-w-0">
                                <Text
                                    accessibilityRole="header"
                                    className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                                >
                                    Tus personas
                                </Text>
                                <Text className="mt-1 text-[17px] leading-[1.3] text-ink-2">
                                    {peopleCountLine(people.length, groupCount)} · cada una, una sola vez
                                </Text>
                            </View>
                            <PersonasSearch
                                view="people"
                                value={queries.people}
                                onChange={(texto) => setQueries((previo) => ({ ...previo, people: texto }))}
                                isDesktop
                            />
                        </View>

                        {people.length === 0 ? (
                            <View className="mt-4">
                                {groupCount === 0 ? (
                                    // Las acciones de P8 viven en la tarjeta «Crear o unirme» de la
                                    // columna derecha: aquí no se repiten (D1).
                                    <EmptyPeople
                                        onCreate={() => router.push('/groups/create' as never)}
                                        onJoin={() => abrirHojaDeUnirse()}
                                        actions={null}
                                    />
                                ) : (
                                    // En escritorio la invitación no se repite: la columna «Tus
                                    // grupos» ya lleva su «Compartir grupo» en cada fila (D1).
                                    <EmptyAlone />
                                )}
                            </View>
                        ) : peopleResults.length === 0 ? (
                            <View className="mt-4">
                                <Text className="text-[16px] leading-[1.3] text-ink-2">
                                    {resultsSummary(queries.people, 0, 'people')}
                                </Text>
                                {avisoSinResultados('people', () => setQueries((previo) => ({ ...previo, people: '' })), false)}
                            </View>
                        ) : (
                            <>
                                <Text className="mt-3 text-[16px] leading-[1.3] text-ink-2">
                                    {resultsSummary(queries.people, peopleResults.length, 'people')}
                                </Text>
                                {listaDePersonas(true)}
                            </>
                        )}
                    </View>

                    <View className="gap-4">
                        <View
                            className="rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-ambient"
                            // La capa de la lista sube con el menú abierto: el bloque «Crear o
                            // unirme» es otro hermano posterior y, sin esto, pinta por encima del
                            // desplegable (su propio contexto de apilado gana al de la fila).
                            style={menuLayerStyle}
                        >
                            <Text
                                accessibilityRole="header"
                                className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                            >
                                Tus grupos
                            </Text>
                            <Text className="mt-1 text-[17px] leading-[1.3] text-ink-2">
                                A la vista sin cambiar de pestaña: cada fila abre la ficha del grupo.
                            </Text>
                            {demoGroups ? (
                                // El grupo de ejemplo del tour es la lista de grupos que el guion
                                // señala (`grupos-lista`, S7): sin este objetivo, la parada no
                                // tendría medida y la tarjeta del tour no aparecería.
                                <View
                                    testID="tour-demo-groups"
                                    {...objetivoLista}
                                    style={{ pointerEvents: 'none' } as never}
                                    className="mt-2"
                                >
                                    {demoGroups.map((grupo) => (
                                        <GroupCard key={grupo.id} group={grupo} isAdmin={false} onShare={ignorarPulso} />
                                    ))}
                                </View>
                            ) : groups.length === 0 ? (
                                <Text className="py-3 text-[17px] leading-[1.35] text-ink-2">
                                    Todavía no estás en ningún grupo.
                                </Text>
                            ) : (
                                // Todos los grupos, sin la búsqueda de la otra columna: aquí no hay
                                // buscador de grupos que enseñe o limpie un filtro (R3-003).
                                listaDeGrupos(true, groups)
                            )}
                        </View>

                        <View className="rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-ambient">
                            <Text
                                accessibilityRole="header"
                                className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                            >
                                Crear o unirme
                            </Text>
                            <View className="mt-2.5">
                                <View className="gap-2.5">
                                    <View {...objetivoCrear}>
                                        <PrimaryButton
                                            onPress={() => router.push('/groups/create' as never)}
                                            accessibilityLabel="Crear un grupo"
                                            className="w-full"
                                            textClassName="text-on-primary font-sans-bold"
                                        >
                                            Crear un grupo
                                        </PrimaryButton>
                                    </View>
                                </View>
                            </View>
                            {campoDeCodigoEnLinea}
                        </View>
                    </View>
                </View>

                {modales}
                {ToastComponent}
            </View>
        );
    }

    // -----------------------------------------------------------------------------------------
    // Móvil: el selector arriba y **una** vista a la vez, cada una con su buscador.
    // -----------------------------------------------------------------------------------------
    return (
        <View className="flex-1 px-1 pb-20">
            {encabezado('Personas', peopleCountLine(people.length, groupCount), false)}

            <PersonasSegmented
                view={effectiveView}
                peopleCount={people.length}
                groupCount={groupCount}
                onChange={cambiarVista}
            />

            {avisoDeError}

            {effectiveView === 'people' ? (
                <View testID="personas-panel-people" role="tabpanel" aria-label="Personas">
                    <PersonasSearch
                        view="people"
                        value={queries.people}
                        onChange={(texto) => setQueries((previo) => ({ ...previo, people: texto }))}
                    />

                    {people.length === 0 ? (
                        groupCount === 0 ? (
                            // El vacío P8 trae sus dos acciones y en la vista «Personas» no hay
                            // bloque de acciones que las repita (07 · P8).
                            <EmptyPeople
                                onCreate={() => router.push('/groups/create' as never)}
                                onJoin={() => abrirHojaDeUnirse()}
                            />
                        ) : (
                            <EmptyAlone onInvite={invitarDesdeElVacio} />
                        )
                    ) : peopleResults.length === 0 ? (
                        <>
                            <Text className="mt-3 text-[16px] leading-[1.3] text-ink-2">
                                {resultsSummary(queries.people, 0, 'people')}
                            </Text>
                            {avisoSinResultados('people', () => setQueries((previo) => ({ ...previo, people: '' })))}
                        </>
                    ) : (
                        <>
                            <Text className="mt-3 text-[16px] leading-[1.3] text-ink-2">
                                {resultsSummary(queries.people, peopleResults.length, 'people')}
                            </Text>
                            {listaDePersonas(false)}
                        </>
                    )}

                    <CrossViewJump query={queries.people} target={crossTarget} onJump={saltarAOtraVista} />
                </View>
            ) : (
                <View testID="personas-panel-groups" role="tabpanel" aria-label="Grupos">
                    <PersonasSearch
                        view="groups"
                        value={queries.groups}
                        onChange={(texto) => setQueries((previo) => ({ ...previo, groups: texto }))}
                    />

                    {demoGroups ? (
                        // El grupo de ejemplo del tour es la lista de grupos que el guion señala
                        // (`grupos-lista`, S7): el objetivo va aquí para que la parada tenga medida.
                        <View
                            testID="tour-demo-groups"
                            {...objetivoLista}
                            style={{ pointerEvents: 'none' } as never}
                            className="mt-2"
                        >
                            {demoGroups.map((grupo) => (
                                <GroupCard key={grupo.id} group={grupo} isAdmin={false} onShare={ignorarPulso} />
                            ))}
                        </View>
                    ) : groups.length === 0 ? (
                        // P8: las dos acciones se pintan **aquí**, con los objetivos del tour, y el
                        // bloque de acciones de debajo no se repite (el artboard las muestra una vez).
                        <EmptyPeople
                            onCreate={() => router.push('/groups/create' as never)}
                            onJoin={() => abrirHojaDeUnirse()}
                            actions={accionesDeGrupos}
                        />
                    ) : groupResults.length === 0 ? (
                        <>
                            <Text className="mt-3 text-[16px] leading-[1.3] text-ink-2">
                                {resultsSummary(queries.groups, 0, 'groups')}
                            </Text>
                            {avisoSinResultados('groups', () => setQueries((previo) => ({ ...previo, groups: '' })))}
                        </>
                    ) : (
                        <>
                            <Text className="mt-3 text-[16px] leading-[1.3] text-ink-2">
                                {resultsSummary(queries.groups, groupResults.length, 'groups')}
                            </Text>
                            {listaDeGrupos(true)}
                        </>
                    )}

                    <CrossViewJump query={queries.groups} target={crossTarget} onJump={saltarAOtraVista} />

                    {sinGrupos ? null : accionesDeGrupos}

                    <RememberNote />
                </View>
            )}

            {modales}
            {ToastComponent}
        </View>
    );
}

import React, { useEffect } from 'react';
import { View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassBar } from './ui/GlassBar';
import { AppIcon } from '@/components/ui/AppIcon';
import type { TourTargetProps } from '@/components/tour/TourTargetProvider';
import type { Tab } from '@/lib/tabs';
import { useUnreadAvisos } from '@/lib/avisos/use-unread-avisos';
import { ensureBirthdayReminders } from '@/lib/reminder-utils';

/**
 * Las dos formas de pestaña son objetivo del tour (S7): en escritorio la tablist y en móvil el dock.
 * El hueco sigue a la forma que de verdad está en pantalla y no hay coordenadas escritas a mano; los
 * cuatro ids son los mismos en las dos formas a propósito, porque una parada del guion no cambia
 * según el ancho (desde T8c el cuarto es `notificaciones`, que vive en la pestaña «Avisos»).
 *
 * Las dos formas dicen **las mismas cuatro palabras** —«Mi lista · Personas · Avisos · Perfil»
 * (S20, L77)—, y la etiqueta visible es siempre el nombre accesible de la pestaña: la forma no
 * cambia el nombre de nada. Lo que **no** cambia es lo de dentro, porque lo fijan enlaces guardados
 * y el guion del tour (S7): los valores `wishlist`/`profile`, los `?tab=` y los ids `tab-deseos` y
 * `tab-perfil`.
 *
 * Los objetivos **los pone la portada** (`app/index.tsx`) y este componente sólo los esparce: los ids
 * `tab-deseos`, `tab-grupos`, `tab-perfil` y `notificaciones` son de la portada y de nadie más. El
 * detalle de un grupo y la lista de una persona pintan esta misma barra, pero no son la portada: el
 * guion señala la barra de la portada, y mientras el registro vivió aquí dentro cada sub-ruta
 * reclamaba los mismos ids y, al desmontarse (el tour vuelve con un `back`, D5), su baja se llevaba
 * por delante el alta que la portada necesitaba para el hueco de la parada `perfil`.
 *
 * Sin `objetivosPestanas` las pestañas se pintan igual —misma semántica, mismo toque, mismo estilo— y
 * simplemente no son objetivo de nadie: es lo que hace una sub-ruta.
 *
 * El armazón es también quien dice **cuántos avisos hay sin leer** (09 · P1/P3/D1 · S20, S21): la
 * campana de la cabecera se retiró en T8c y su número pasó a la pestaña. De ahí salen dos piezas más:
 * la generación best-effort de los avisos de cumpleaños/onomástico —que era de la campana y ahora es
 * del armazón, porque el armazón es lo que monta toda pantalla con sesión, la ficha de grupo
 * incluida— y el `refresh` del número, que se comparte hacia abajo para que «Marcar todo como leído»
 * no dependa del eco de tiempo real.
 */

/** Un objetivo por pestaña, listo para esparcir en su `Pressable`. */
export type ObjetivosDePestanas = {
    deseos: TourTargetProps;
    grupos: TourTargetProps;
    /** La pestaña «Avisos»: conserva el id del tour `notificaciones` (S7, S21). */
    avisos: TourTargetProps;
    perfil: TourTargetProps;
};

interface ResponsiveLayoutProps {
    userId: string;
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    children: React.ReactNode;
    onSignOut: () => void;
    /** Los cuatro objetivos del tour, si esta pantalla es la portada. Sin ellos, las pestañas no se miden. */
    objetivosPestanas?: ObjetivosDePestanas;
}

/**
 * El `refresh` del número de avisos sin leer, para la pantalla que los cambia.
 *
 * El armazón es el dueño del número (es el único que pinta la pestaña) y la pantalla de Avisos es
 * quien marca leído, así que la pantalla se lo pide al armazón por aquí en vez de esperar a que
 * llegue el eco de la suscripción de tiempo real. Sin armazón por encima —una prueba de la pantalla
 * suelta— el valor por defecto no hace nada y la pantalla se pinta igual.
 */
export const AvisosUnreadRefreshContext = React.createContext<() => void>(() => {});

export function useAvisosUnreadRefresh(): () => void {
    return React.useContext(AvisosUnreadRefreshContext);
}

/**
 * El nombre accesible de la pestaña dice el número **en palabras** (09 · nota 4): una píldora con un
 * `2` dentro no es la única señal, y quien no la ve sigue oyendo «Avisos, 2 sin leer». Sin nada
 * pendiente no hay número que decir y la pestaña se llama, sencillamente, «Avisos» (09 · P3).
 */
export function avisosTabLabel(unread: number): string {
    return unread > 0 ? `Avisos, ${unread} sin leer` : 'Avisos';
}

/** La píldora del número: existe sólo por encima de cero (09 · P1/P3, D1). */
function AvisosBadge({ unread, className = '' }: { unread: number; className?: string }) {
    if (unread <= 0) return null;

    return (
        <View
            testID="avisos-badge"
            className={`min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 ${className}`}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            <Text className="text-center text-[13px] font-sans-bold leading-[20px] text-on-primary">
                {unread > 99 ? '99+' : unread}
            </Text>
        </View>
    );
}

function TabLabel({
    active,
    children: label,
}: {
    active: boolean;
    children: string;
}) {
    return (
        <Text
            className={`text-sm font-sans-bold uppercase tracking-widest ${
                active ? 'text-primary' : 'text-on-surface/70'
            }`}
        >
            {label}
        </Text>
    );
}

export function ResponsiveLayout({
    userId,
    activeTab,
    setActiveTab,
    children,
    onSignOut,
    objetivosPestanas,
}: ResponsiveLayoutProps) {
    const isDesktop = useIsDesktop();
    // Las dos cuentas exactas del número de la pestaña (S21) y el `refresh` que la pantalla de Avisos
    // pide cuando marca leído. El canal de tiempo real va dentro del enganche: era lo que la campana
    // hacía para refrescar su píldora y se conserva tal cual.
    const { unread: avisosUnread, refresh: refrescarAvisos } = useUnreadAvisos(userId);

    // La generación de avisos de cumpleaños y onomástico vivía en la campana y se va con ella, no se
    // pierde: era **una llamada best-effort por montaje** y sigue siendo una por montaje, pero del
    // armazón, que es lo que monta toda pantalla con sesión (la portada, la ficha de un grupo, la
    // lista de otra persona). Así el RPC se dispara igual al cargar cualquiera de ellas.
    useEffect(() => {
        void ensureBirthdayReminders();
    }, []);

    const scrollToMain = () => {
        if (Platform.OS !== 'web' || typeof document === 'undefined') return;
        const el = document.getElementById('muro-main-content');
        el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        const first = el?.querySelector?.(
            'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])'
        ) as HTMLElement | null;
        window.setTimeout(() => first?.focus?.(), 200);
    };

    const tabListProps =
        Platform.OS === 'web'
            ? ({ role: 'tablist' as const, 'aria-label': 'Secciones principales' } as const)
            : { accessibilityLabel: 'Secciones principales' as const };

    return (
        <View className="flex-1 bg-surface">
            <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
                {Platform.OS === 'web' ? (
                    <Pressable
                        onPress={scrollToMain}
                        accessibilityRole="link"
                        accessibilityLabel="Saltar al contenido principal"
                        className="skip-to-main"
                    >
                        <Text className="text-sm font-sans-bold text-primary">Saltar al contenido principal</Text>
                    </Pressable>
                ) : null}
                <View className="bg-surface-container-low z-50 shadow-ambient">
                    <View className={`mx-auto w-full px-6 pt-6 pb-4 flex-row justify-between items-center ${isDesktop ? 'max-w-6xl' : ''}`}>
                        <Text className="text-xl font-display text-on-background tracking-tight">
                            Muro de <Text className="text-primary">deseos</Text>
                        </Text>

                        {isDesktop ? (
                            <View className="flex-row items-center gap-2 ml-8 bg-surface/90 rounded-full px-2 py-1.5 shadow-ambient" {...tabListProps}>
                                <Pressable
                                    onPress={() => setActiveTab('wishlist')}
                                    {...objetivosPestanas?.deseos}
                                    {...(Platform.OS === 'web'
                                        ? ({ role: 'tab' as const, 'aria-selected': activeTab === 'wishlist' } as const)
                                        : {
                                              accessibilityRole: 'button',
                                              accessibilityState: { selected: activeTab === 'wishlist' },
                                          })}
                                    accessibilityLabel="Mi lista"
                                    className={`px-4 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'wishlist' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                                >
                                    <TabLabel active={activeTab === 'wishlist'}>Mi lista</TabLabel>
                                </Pressable>
                                <Pressable
                                    onPress={() => setActiveTab('groups')}
                                    {...objetivosPestanas?.grupos}
                                    {...(Platform.OS === 'web'
                                        ? ({ role: 'tab' as const, 'aria-selected': activeTab === 'groups' } as const)
                                        : {
                                              accessibilityRole: 'button',
                                              accessibilityState: { selected: activeTab === 'groups' },
                                          })}
                                    accessibilityLabel="Personas"
                                    className={`px-4 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'groups' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                                >
                                    <TabLabel active={activeTab === 'groups'}>Personas</TabLabel>
                                </Pressable>
                                <Pressable
                                    onPress={() => setActiveTab('avisos')}
                                    {...objetivosPestanas?.avisos}
                                    {...(Platform.OS === 'web'
                                        ? ({ role: 'tab' as const, 'aria-selected': activeTab === 'avisos' } as const)
                                        : {
                                              accessibilityRole: 'button',
                                              accessibilityState: { selected: activeTab === 'avisos' },
                                          })}
                                    accessibilityLabel={avisosTabLabel(avisosUnread)}
                                    className={`px-4 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'avisos' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                                >
                                    <View className="flex-row items-center justify-center">
                                        <TabLabel active={activeTab === 'avisos'}>Avisos</TabLabel>
                                        <AvisosBadge unread={avisosUnread} className="ml-1.5" />
                                    </View>
                                </Pressable>
                                <Pressable
                                    onPress={() => setActiveTab('profile')}
                                    {...objetivosPestanas?.perfil}
                                    className={`px-4 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'profile' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                                    {...(Platform.OS === 'web'
                                        ? ({ role: 'tab' as const, 'aria-selected': activeTab === 'profile' } as const)
                                        : {
                                              accessibilityRole: 'button',
                                              accessibilityState: { selected: activeTab === 'profile' },
                                          })}
                                    accessibilityLabel="Perfil"
                                >
                                    <TabLabel active={activeTab === 'profile'}>Perfil</TabLabel>
                                </Pressable>
                            </View>
                        ) : null}

                        <View className="flex-row items-center">
                            {/* La campana ya no está: su número vive en la pestaña «Avisos» (S20) y su
                                generación de avisos, en este armazón. */}
                            {isDesktop ? (
                                <Pressable
                                    onPress={onSignOut}
                                    className="ml-4 px-4 py-2 min-h-[44px] min-w-[44px] justify-center rounded-full"
                                    accessibilityRole="button"
                                    accessibilityLabel="Salir"
                                >
                                    <Text className="text-primary text-xs font-sans-bold uppercase tracking-widest">Salir</Text>
                                </Pressable>
                            ) : null}
                        </View>
                    </View>
                </View>

                <ScrollView
                    nativeID="muro-main-content"
                    className="flex-1 bg-surface"
                    contentContainerStyle={{
                        // La reserva crece con el inset solo donde el CSS lo entiende
                        // (`env()`); en nativo `SafeAreaView` ya gestiona el borde inferior
                        // y el número puro sigue siendo el valor correcto. El calc es CSS
                        // válido para react-native-web pero no entra en `DimensionValue`
                        // de RN: cast al estilo de la casa (`position: 'fixed' as any`).
                        paddingBottom: (Platform.OS === 'web'
                            ? (isDesktop
                                  ? 40
                                  : ('calc(112px + env(safe-area-inset-bottom))' as any))
                            : (isDesktop
                                  ? 40
                                  : 112)),
                        alignItems: 'center',
                    }}
                >
                    {/*
                     * El bloque de contenido se **centra** y tiene un ancho máximo. Antes llevaba
                     * `self-stretch`, que gana a la alineación del contenedor (`alignItems: center`
                     * del `ScrollView`): el bloque quedaba pegado al borde izquierdo en cualquier
                     * pantalla, con la mitad derecha vacía en un monitor grande, y su `max-w-5xl`
                     * (1024 px) era además más estrecho que el marco de escritorio del artboard.
                     *
                     * Ahora son 1 280 px de caja con 40 px de aire a cada lado: **1 200 px de
                     * contenido**, el ancho del bloque de escritorio de los artboards
                     * (`design/rediseno-muro/05-mi-lista.html`, `.ml-dt-main{width:1200px}`; el de
                     * 06 mide lo mismo) y el que ya suponía `ProfileTab` (`max-w-[1180px]`). Por
                     * debajo de ese ancho el bloque sigue ocupando todo lo que hay.
                     */}
                    <View
                        testID="app-content"
                        className={`w-full self-center ${isDesktop ? 'max-w-[1280px] px-10 pt-10' : 'max-w-full'}`}
                    >
                        {/* El número de la pestaña lo pinta este armazón: las pantallas de dentro
                            (la de Avisos) piden por aquí que se vuelva a contar al marcar leído. */}
                        <AvisosUnreadRefreshContext.Provider value={refrescarAvisos}>
                            {children}
                        </AvisosUnreadRefreshContext.Provider>
                    </View>
                </ScrollView>
            </SafeAreaView>

            {!isDesktop ? (
                <View
                    className="absolute left-0 right-0 items-center pointer-events-box-none"
                    style={{
                        // Web: dock anclado sobre la barra de inicio. `env()` vale 0px en
                        // escritorio así que el `calc` reduce a 16px, el valor de hoy. Cast
                        // `as any`: el calc es CSS de RNW, no entra en `DimensionValue`.
                        bottom: (Platform.OS === 'web'
                            ? 'calc(16px + env(safe-area-inset-bottom))'
                            : Platform.select({ ios: 20, android: 16, default: 16 })) as any,
                    }}
                    pointerEvents="box-none"
                >
                    <GlassBar className="rounded-full px-2 py-2 flex-row items-center justify-around shadow-ambient-lg w-[92%] max-w-md">
                        <Pressable
                            onPress={() => setActiveTab('wishlist')}
                            {...objetivosPestanas?.deseos}
                            accessibilityRole="button"
                            accessibilityLabel="Mi lista"
                            accessibilityState={{ selected: activeTab === 'wishlist' }}
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'wishlist' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                {/* El icono hereda el color de la etiqueta activa/inactiva
                                    que pinta `TabLabel`: misma clase `text-primary` o
                                    `text-on-surface/70` en el mismo Pressable. */}
                                <AppIcon
                                    name="gift"
                                    size={20}
                                    className={`mb-0.5 ${activeTab === 'wishlist' ? 'text-primary' : 'text-on-surface/70'}`}
                                />
                                <Text
                                    className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'wishlist' ? 'text-primary' : 'text-on-surface/70'}`}
                                >
                                    Mi lista
                                </Text>
                            </View>
                        </Pressable>

                        <Pressable
                            onPress={() => setActiveTab('groups')}
                            {...objetivosPestanas?.grupos}
                            accessibilityRole="button"
                            accessibilityLabel="Personas"
                            accessibilityState={{ selected: activeTab === 'groups' }}
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'groups' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                <AppIcon
                                    name="users"
                                    size={20}
                                    className={`mb-0.5 ${activeTab === 'groups' ? 'text-primary' : 'text-on-surface/70'}`}
                                />
                                <Text
                                    className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'groups' ? 'text-primary' : 'text-on-surface/70'}`}
                                >
                                    Personas
                                </Text>
                            </View>
                        </Pressable>

                        <Pressable
                            onPress={() => setActiveTab('avisos')}
                            {...objetivosPestanas?.avisos}
                            accessibilityRole="button"
                            accessibilityLabel={avisosTabLabel(avisosUnread)}
                            accessibilityState={{ selected: activeTab === 'avisos' }}
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'avisos' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                {/* La píldora del número va sobre el icono, como el artboard (09 · P1):
                                    sin nada sin leer no se pinta (P3) y el nombre accesible lo dice en
                                    palabras, así que el color nunca es la única señal. */}
                                <View className="relative mb-0.5">
                                    <AppIcon
                                        name="bell"
                                        size={20}
                                        className={activeTab === 'avisos' ? 'text-primary' : 'text-on-surface/70'}
                                    />
                                    <AvisosBadge unread={avisosUnread} className="absolute -right-3 -top-2" />
                                </View>
                                <Text
                                    className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'avisos' ? 'text-primary' : 'text-on-surface/70'}`}
                                >
                                    Avisos
                                </Text>
                            </View>
                        </Pressable>

                        <Pressable
                            onPress={() => setActiveTab('profile')}
                            {...objetivosPestanas?.perfil}
                            accessibilityRole="button"
                            accessibilityLabel="Perfil"
                            accessibilityState={{ selected: activeTab === 'profile' }}
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] justify-center rounded-full ${activeTab === 'profile' ? 'bg-surface-container-lowest shadow-ambient' : ''}`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                <AppIcon
                                    name="user"
                                    size={20}
                                    className={`mb-0.5 ${activeTab === 'profile' ? 'text-primary' : 'text-on-surface/70'}`}
                                />
                                <Text
                                    className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'profile' ? 'text-primary' : 'text-on-surface/70'}`}
                                >
                                    Perfil
                                </Text>
                            </View>
                        </Pressable>
                    </GlassBar>
                </View>
            ) : null}
        </View>
    );
}

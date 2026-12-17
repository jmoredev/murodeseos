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
 * El armazón de la app con sesión: cabecera, barra de pestañas y contenido.
 *
 * T10a (S26): la barra es **Inicio · Mi lista · Personas · Avisos** en el móvil y en el escritorio.
 * Perfil deja de ser pestaña: se abre desde el saludo de Inicio (móvil) y desde el chip de cuenta
 * (avatar y nombre) de la cabecera de escritorio. Los ids internos (`wishlist`, `groups`,
 * `avisos`), los `?tab=` y los objetivos del tour (`tab-deseos`, `tab-grupos`,
 * `notificaciones`, `tab-perfil`) siguen funcionando hasta T11 (S7).
 *
 * El armazón sigue siendo quien cuenta los avisos sin leer (S20, S21), quien genera los avisos de
 * cumpleaños/onomástico una vez por montaje y quien comparte el `refresh` del número con la
 * pantalla de Avisos. El marco de contenido (1 280 px con 40 px de aire) no cambia.
 */

/** Un objetivo por pestaña, listo para esparcir en su `Pressable`. */
export type ObjetivosDePestanas = {
    deseos: TourTargetProps;
    grupos: TourTargetProps;
    /** La pestaña «Avisos»: conserva el id del tour `notificaciones` (S7, S21). */
    avisos: TourTargetProps;
    /** El chip de cuenta del escritorio: conserva el id del tour `tab-perfil` (S7, S26). */
    perfil: TourTargetProps;
};

interface ResponsiveLayoutProps {
    userId: string;
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    children: React.ReactNode;
    onSignOut: () => void;
    /** Nombre y dibujo de la cuenta para el chip de escritorio; sin él no se pinta el chip. */
    account?: { name: string; avatar: string } | null;
    /** Los cuatro objetivos del tour, si esta pantalla es la portada. Sin ellos, las pestañas no se miden. */
    objetivosPestanas?: ObjetivosDePestanas;
}

/**
 * El `refresh` del número de avisos sin leer, para la pantalla que los cambia.
 */
export const AvisosUnreadRefreshContext = React.createContext<() => void>(() => {});

export function useAvisosUnreadRefresh(): () => void {
    return React.useContext(AvisosUnreadRefreshContext);
}

/**
 * El nombre accesible de la pestaña dice el número **en palabras** (09 · nota 4).
 */
export function avisosTabLabel(unread: number): string {
    return unread > 0 ? `Avisos, ${unread} sin leer` : 'Avisos';
}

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

function TabLabel({ active, children: label }: { active: boolean; children: string }) {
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
    account,
    objetivosPestanas,
}: ResponsiveLayoutProps) {
    const isDesktop = useIsDesktop();
    const { unread: avisosUnread, refresh: refrescarAvisos } = useUnreadAvisos(userId);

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

    const propsDePestana = (tab: Tab, etiqueta: string, objetivo?: TourTargetProps) => ({
        onPress: () => setActiveTab(tab),
        ...objetivo,
        ...(Platform.OS === 'web'
            ? ({ role: 'tab' as const, 'aria-selected': activeTab === tab } as const)
            : {
                  accessibilityRole: 'button' as const,
                  accessibilityState: { selected: activeTab === tab },
              }),
        accessibilityLabel: etiqueta,
        className: `px-4 py-2 min-h-[44px] justify-center rounded-full ${
            activeTab === tab ? 'bg-surface-container-lowest shadow-ambient' : ''
        }`,
    });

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
                                <Pressable {...propsDePestana('inicio', 'Inicio')}>
                                    <TabLabel active={activeTab === 'inicio'}>Inicio</TabLabel>
                                </Pressable>
                                <Pressable {...propsDePestana('wishlist', 'Mi lista', objetivosPestanas?.deseos)}>
                                    <TabLabel active={activeTab === 'wishlist'}>Mi lista</TabLabel>
                                </Pressable>
                                <Pressable {...propsDePestana('groups', 'Personas', objetivosPestanas?.grupos)}>
                                    <TabLabel active={activeTab === 'groups'}>Personas</TabLabel>
                                </Pressable>
                                <Pressable {...propsDePestana('avisos', avisosTabLabel(avisosUnread), objetivosPestanas?.avisos)}>
                                    <View className="flex-row items-center justify-center">
                                        <TabLabel active={activeTab === 'avisos'}>Avisos</TabLabel>
                                        <AvisosBadge unread={avisosUnread} className="ml-1.5" />
                                    </View>
                                </Pressable>
                            </View>
                        ) : null}

                        <View className="flex-row items-center">
                            {isDesktop && account ? (
                                <Pressable
                                    testID="account-chip"
                                    onPress={() => setActiveTab('profile')}
                                    {...objetivosPestanas?.perfil}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Tu perfil, ${account.name}`}
                                    className="ml-4 min-h-[44px] flex-row items-center gap-2 rounded-full border border-border-strong bg-surface px-3 py-1.5 active:opacity-90"
                                >
                                    <Text className="text-[18px] leading-[22px]">{account.avatar}</Text>
                                    <Text className="text-[16px] font-sans-bold text-ink">{account.name}</Text>
                                </Pressable>
                            ) : null}
                            {isDesktop ? (
                                <Pressable
                                    onPress={onSignOut}
                                    className="ml-2 px-4 py-2 min-h-[44px] min-w-[44px] justify-center rounded-full"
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
                        paddingBottom: Platform.OS === 'web'
                            ? isDesktop
                                ? 40
                                : ('calc(112px + env(safe-area-inset-bottom))' as any)
                            : isDesktop
                              ? 40
                              : 112,
                        alignItems: 'center',
                    }}
                >
                    <View
                        testID="app-content"
                        className={`w-full self-center ${isDesktop ? 'max-w-[1280px] px-10 pt-10' : 'max-w-full'}`}
                    >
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
                        bottom: (Platform.OS === 'web'
                            ? 'calc(16px + env(safe-area-inset-bottom))'
                            : Platform.select({ ios: 20, android: 16, default: 16 })) as any,
                    }}
                    pointerEvents="box-none"
                >
                    <GlassBar className="rounded-full px-2 py-2 flex-row items-center justify-around shadow-ambient-lg w-[92%] max-w-md">
                        <Pressable
                            onPress={() => setActiveTab('inicio')}
                            accessibilityRole="button"
                            accessibilityLabel="Inicio"
                            accessibilityState={{ selected: activeTab === 'inicio' }}
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] rounded-full ${
                                activeTab === 'inicio' ? 'bg-surface-container-lowest shadow-ambient' : ''
                            }`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                <AppIcon
                                    name="home"
                                    size={20}
                                    className={`mb-0.5 ${activeTab === 'inicio' ? 'text-primary' : 'text-on-surface/70'}`}
                                />
                                <Text className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'inicio' ? 'text-primary' : 'text-on-surface/70'}`}>
                                    Inicio
                                </Text>
                            </View>
                        </Pressable>

                        <Pressable
                            onPress={() => setActiveTab('wishlist')}
                            {...objetivosPestanas?.deseos}
                            accessibilityRole="button"
                            accessibilityLabel="Mi lista"
                            accessibilityState={{ selected: activeTab === 'wishlist' }}
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] rounded-full ${
                                activeTab === 'wishlist' ? 'bg-surface-container-lowest shadow-ambient' : ''
                            }`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                <AppIcon
                                    name="gift"
                                    size={20}
                                    className={`mb-0.5 ${activeTab === 'wishlist' ? 'text-primary' : 'text-on-surface/70'}`}
                                />
                                <Text className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'wishlist' ? 'text-primary' : 'text-on-surface/70'}`}>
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
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] rounded-full ${
                                activeTab === 'groups' ? 'bg-surface-container-lowest shadow-ambient' : ''
                            }`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                <AppIcon
                                    name="users"
                                    size={20}
                                    className={`mb-0.5 ${activeTab === 'groups' ? 'text-primary' : 'text-on-surface/70'}`}
                                />
                                <Text className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'groups' ? 'text-primary' : 'text-on-surface/70'}`}>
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
                            className={`flex-1 min-w-0 items-center justify-center px-3 py-2 min-h-[44px] rounded-full ${
                                activeTab === 'avisos' ? 'bg-surface-container-lowest shadow-ambient' : ''
                            }`}
                        >
                            <View className="items-center justify-center" importantForAccessibility="no-hide-descendants">
                                <View className="relative mb-0.5">
                                    <AppIcon
                                        name="bell"
                                        size={20}
                                        className={activeTab === 'avisos' ? 'text-primary' : 'text-on-surface/70'}
                                    />
                                    <AvisosBadge unread={avisosUnread} className="absolute -right-3 -top-2" />
                                </View>
                                <Text className={`text-xs mt-0.5 font-sans-bold ${activeTab === 'avisos' ? 'text-primary' : 'text-on-surface/70'}`}>
                                    Avisos
                                </Text>
                            </View>
                        </Pressable>
                    </GlassBar>
                </View>
            ) : null}
        </View>
    );
}

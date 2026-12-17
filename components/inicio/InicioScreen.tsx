import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { AppIcon } from '@/components/ui/AppIcon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { CategoryTile } from '@/components/wishlist/CategoryIcon';
import { InviteGroupPickerSheet } from '@/components/groups/invite/InviteGroupPickerSheet';
import { EMPTY_FOOTNOTE, EMPTY_STEPS, PEOPLE_ALONE_TITLE, PEOPLE_EMPTY_SUBTITLE, PEOPLE_EMPTY_TITLE } from '@/components/people/pieces';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { formatPrice } from '@/lib/format-price';
import { categoryMeta } from '@/lib/wishlist/category';
import { loadInicioData, type InicioData } from '@/lib/inicio/load';
import {
    birthdayReminderVisible,
    buildInicioCelebrations,
    buildInicioHero,
    buildLaterCelebrations,
    buildSizeReminder,
    laterDateLine,
    participantsLabel,
    pendingInicioWishes,
    wishCountLabel,
    wishThumbnails,
} from '@/lib/inicio/model';
import { dismissInicioReminder, useDismissedReminders } from '@/lib/inicio/reminders';
import { InicioSkeleton } from '@/components/inicio/InicioSkeleton';
import type { TourTargetProps } from '@/components/tour/TourTargetProvider';

/**
 * Inicio (artboard 02 · T10a · S4, S7, S26).
 *
 * La pestaña por defecto: saluda y abre Perfil (en escritorio, el chip de cuenta de la cabecera),
 * enseña la próxima celebración, tus personas, tu lista (sin Recibidos), tus grupos con la hoja
 * para elegir a quién invitar y las tarjetas recordatorio con su «Ahora no» guardado en el
 * dispositivo. En escritorio son tres columnas con «Más adelante» y «Lo que le gustaría a X»,
 * esta última de sólo lectura y con enlace a su lista: aquí no se reserva (decisión anotada en el Log).
 */

export interface InicioScreenProps {
    userId: string;
    /** Nombre y dibujo de la cuenta, del mismo viaje que la puerta de la portada. */
    account?: { name: string; avatar: string } | null;
    /** Objetivo `tab-perfil` en el saludo del móvil (el chip del escritorio lo lleva en el armazón). */
    objetivoPerfil?: TourTargetProps;
    /** «Hoy» inyectable para pruebas; en la app es la fecha local. */
    today?: Date;
    onOpenProfile: () => void;
    onOpenTab: (tab: 'wishlist' | 'groups' | 'avisos' | 'profile') => void;
}

const BOTON_SECUNDARIO =
    'min-h-[48px] flex-row items-center justify-center rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 py-2.5 active:opacity-90';

function esUrl(valor: string | null | undefined): boolean {
    return !!valor && /^https?:\/\//.test(valor);
}

function AvatarInflable({ avatar, nombre, size = 44 }: { avatar?: string | null; nombre: string; size?: number }) {
    return (
        <View
            className="shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-container-low"
            style={{ width: size, height: size }}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            <Text style={{ fontSize: size * 0.5, lineHeight: size * 0.5 + 4 }}>
                {!esUrl(avatar) && avatar ? avatar : nombre.charAt(0).toUpperCase()}
            </Text>
        </View>
    );
}

function Pill({ children }: { children: React.ReactNode }) {
    return (
        <View className="rounded-full bg-primary-soft px-2.5 py-1">
            <Text className="text-[14px] font-sans-bold leading-[1.2] text-primary-dark">{children}</Text>
        </View>
    );
}

function Tarjeta({ children, testID }: { children: React.ReactNode; testID?: string }) {
    return (
        <View testID={testID} className="rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-sh-1">
            {children}
        </View>
    );
}

export function InicioScreen({
    userId,
    account,
    objetivoPerfil,
    today,
    onOpenProfile,
    onOpenTab,
}: InicioScreenProps) {
    const router = useRouter();
    const isDesktop = useIsDesktop();
    const dismissed = useDismissedReminders(userId);
    const [data, setData] = useState<InicioData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [reload, setReload] = useState(0);
    const [pickerOpen, setPickerOpen] = useState(false);
    const hoy = useMemo(() => today ?? new Date(), [today]);

    useEffect(() => {
        let cancelled = false;

        void (async () => {
            try {
                const datos = await loadInicioData(userId, hoy);
                if (cancelled) return;
                setData(datos);
                setError(false);
            } catch (err) {
                if (cancelled) return;
                console.error('Error fetching Inicio:', err);
                setError(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [userId, hoy, reload]);

    /**
     * Releer al volver a la pantalla (R3-002 de `review-a4d43e7dffa70055`). Inicio sigue montado en la
     * pila mientras se añade un deseo, una fecha o una talla; sin esto, al volver el conteo, el saludo o
     * las tarjetas-recordatorio se quedarían viejos. Mismo patrón que `GroupsTab`: el **primer** foco es
     * el del montaje (la carga de arriba ya está en marcha) y la recarga no repinta el esqueleto, así
     * que lo que había sigue a la vista mientras llega lo nuevo.
     */
    const primerFoco = useRef(true);
    useFocusEffect(
        useCallback(() => {
            if (primerFoco.current) {
                primerFoco.current = false;
                return;
            }
            setReload((cuenta) => cuenta + 1);
        }, []),
    );

    const reintentar = () => {
        setError(false);
        setLoading(true);
        setReload((cuenta) => cuenta + 1);
    };

    const nombre = data?.profile.displayName || account?.name || '';
    const avatar = data?.profile.avatar || account?.avatar || '';
    const emoji = !esUrl(avatar) ? avatar : '';
    const textoSaludo = nombre ? `Hola, ${nombre}${emoji ? ` ${emoji}` : ''}` : 'Hola';

    const saludo = !isDesktop ? (
        <Pressable
            testID="inicio-greeting"
            onPress={onOpenProfile}
            {...objetivoPerfil}
            accessibilityRole="button"
            accessibilityLabel={nombre ? `Hola, ${nombre}. Abrir tu perfil` : 'Abrir tu perfil'}
            className="mb-1 min-h-[48px] justify-center self-start px-4 active:opacity-80"
        >
            <Text className="text-[27px] font-display-extrabold leading-[1.12] tracking-[-0.02em] text-ink">
                {textoSaludo}
            </Text>
        </Pressable>
    ) : null;

    if (loading) {
        return (
            <View testID="inicio-screen" className="w-full flex-1">
                {saludo}
                <InicioSkeleton isDesktop={isDesktop} />
            </View>
        );
    }

    if (error || !data) {
        return (
            <View testID="inicio-screen" className="w-full flex-1">
                {saludo}
                <View className="w-full max-w-[560px] self-center px-4 py-10">
                    <AuthAlert
                        variant="error"
                        title="No se ha podido cargar tu inicio. Inténtalo de nuevo."
                        testID="inicio-load-error"
                    />
                    <Pressable
                        onPress={reintentar}
                        accessibilityRole="button"
                        accessibilityLabel="Reintentar"
                        className={`${BOTON_SECUNDARIO} mt-3 self-center`}
                    >
                        <AppIcon name="refresh-cw" size={20} className="mr-2 text-ink" />
                        <Text className="text-[17px] font-display-extrabold text-ink">Reintentar</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    const { profile, personas } = data;
    const celebraciones = buildInicioCelebrations(personas.people, personas.profiles, personas.groups, hoy);
    const hero = buildInicioHero(celebraciones, personas.profiles, hoy);
    const masAdelante = buildLaterCelebrations(celebraciones);
    const pendientes = pendingInicioWishes(data.wishes);
    const miniaturas = wishThumbnails(pendientes);
    const recordatorioTalla = buildSizeReminder(profile, data.wishes);
    const verCumpleanos = birthdayReminderVisible(profile, dismissed);
    const verTalla = !!recordatorioTalla && !dismissed.size;

    const abrirLista = (id: string, name: string) =>
        router.push({ pathname: '/wishlist/[id]', params: { id, name } } as never);

    const heroBlock = hero ? (
        <View
            testID="inicio-hero"
            className={isDesktop ? 'rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-sh-1' : ''}
        >
            <View className={isDesktop ? '' : 'rounded-[20px] border border-border bg-surface-container-lowest p-4 shadow-sh-1'}>
                <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[14px] font-sans-bold uppercase tracking-[0.08em] text-ink-2">
                        Próxima celebración
                    </Text>
                    <Pill>{hero.countdownLabel}</Pill>
                </View>
                <View className="mt-3 flex-row items-center gap-3">
                    <AvatarInflable avatar={hero.celebration.avatar} nombre={hero.celebration.name} size={52} />
                    <View className="min-w-0 flex-1">
                        <Text accessibilityRole="header" className="text-[20px] font-display-extrabold leading-[1.2] text-ink">
                            {hero.title}
                        </Text>
                        <Text className="mt-0.5 text-[16px] leading-[1.3] text-ink-2">{hero.dateGroupLine}</Text>
                        {hero.otherDateLine ? (
                            <View className="mt-1 flex-row items-start gap-1.5">
                                <AppIcon name="calendar" size={18} className="mt-px shrink-0 text-primary-dark" />
                                <Text className="min-w-0 flex-1 text-[15px] leading-[1.3] text-ink-2">
                                    {hero.otherDateLine}
                                </Text>
                            </View>
                        ) : null}
                    </View>
                </View>
                <PrimaryButton
                    onPress={() => router.push(hero.href as never)}
                    accessibilityLabel="Ver qué le gustaría"
                    className="mt-3 rounded-full"
                    textClassName="text-[17px] font-sans-bold text-on-primary"
                >
                    Ver qué le gustaría
                </PrimaryButton>
            </View>
        </View>
    ) : null;

    const personasBlock = (
        <View testID="inicio-people">
            <Text accessibilityRole="header" className="text-[20px] font-display-extrabold leading-[1.2] text-ink">
                Tus personas
            </Text>
            {personas.people.length === 0 ? (
                <Text className="mt-2 text-[16px] leading-[1.35] text-ink-2">{PEOPLE_ALONE_TITLE}</Text>
            ) : (
                <View className="mt-2 flex-row flex-wrap gap-3">
                    {personas.people.slice(0, 5).map((persona) => (
                        <Pressable
                            key={persona.id}
                            testID={`inicio-person-${persona.id}`}
                            onPress={() => abrirLista(persona.id, persona.name)}
                            accessibilityRole="button"
                            accessibilityLabel={`Ver la lista de ${persona.name}`}
                            className="min-h-[48px] w-[64px] items-center gap-1 active:opacity-80"
                        >
                            <AvatarInflable avatar={persona.avatar} nombre={persona.name} size={44} />
                            <Text className="text-[14px] font-sans-bold text-ink" numberOfLines={1}>
                                {persona.name}
                            </Text>
                        </Pressable>
                    ))}
                    <Pressable
                        onPress={() => onOpenTab('groups')}
                        accessibilityRole="button"
                        accessibilityLabel="Ver todas"
                        className="min-h-[48px] w-[64px] items-center gap-1 active:opacity-80"
                    >
                        <View className="h-11 w-11 items-center justify-center rounded-full border-2 border-primary-line-strong bg-surface-container-lowest">
                            <AppIcon name="plus" size={20} className="text-primary-dark" />
                        </View>
                        <Text className="text-[14px] font-sans-bold text-primary-dark">Ver todas</Text>
                    </Pressable>
                </View>
            )}
        </View>
    );

    const wishlistBlock = (
        <Tarjeta testID="inicio-wishlist">
            <View className="flex-row items-center justify-between gap-2">
                <Text accessibilityRole="header" className="text-[20px] font-display-extrabold leading-[1.2] text-ink">
                    Tu lista de deseos
                </Text>
                <Pill>{wishCountLabel(pendientes.length)}</Pill>
            </View>
            {pendientes.length === 0 ? (
                <Pressable
                    onPress={() => router.push('/wishlist/add' as never)}
                    accessibilityRole="button"
                    accessibilityLabel="Añade tu primer deseo"
                    className={`${BOTON_SECUNDARIO} mt-3`}
                >
                    <Text className="text-[17px] font-sans-bold text-ink">Añade tu primer deseo</Text>
                </Pressable>
            ) : (
                <>
                    <View className="mt-3 flex-row gap-2.5">
                        {miniaturas.map((deseo) => (
                            <View
                                key={deseo.id}
                                accessibilityLabel={`${deseo.title} · ${categoryMeta(deseo.category).name}`}
                            >
                                <CategoryTile
                                    testID={`inicio-wish-tile-${deseo.id}`}
                                    category={deseo.category}
                                    size={44}
                                />
                            </View>
                        ))}
                    </View>
                    <Pressable
                        onPress={() => router.push('/wishlist/add' as never)}
                        accessibilityRole="button"
                        accessibilityLabel="Añadir un deseo"
                        className={`${BOTON_SECUNDARIO} mt-3`}
                    >
                        <Text className="text-[17px] font-sans-bold text-ink">Añadir un deseo</Text>
                    </Pressable>
                    {isDesktop ? (
                        <Pressable
                            onPress={() => onOpenTab('wishlist')}
                            accessibilityRole="button"
                            accessibilityLabel="Ver mi lista completa"
                            className="mt-2 min-h-[44px] justify-center self-start active:opacity-80"
                        >
                            <Text className="text-[16px] font-sans-bold text-primary-dark">Ver mi lista completa</Text>
                        </Pressable>
                    ) : null}
                </>
            )}
        </Tarjeta>
    );

    const gruposBlock = (
        <View testID="inicio-groups">
            <View className="flex-row items-center justify-between gap-2">
                <Text accessibilityRole="header" className="text-[20px] font-display-extrabold leading-[1.2] text-ink">
                    Tus grupos
                </Text>
                {personas.groups.length > 0 ? (
                    <Pressable
                        onPress={() => setPickerOpen(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Invitar a alguien"
                        aria-haspopup="dialog"
                        className="min-h-[44px] justify-center active:opacity-80"
                    >
                        <Text className="text-[16px] font-sans-bold text-primary-dark">Invitar a alguien</Text>
                    </Pressable>
                ) : null}
            </View>
            {personas.groups.length === 0 ? (
                <View testID="inicio-groups-empty" className="mt-2 rounded-[16px] bg-sand p-3.5">
                    <Text className="text-[20px] font-display-extrabold leading-[1.2] text-ink">{PEOPLE_EMPTY_TITLE}</Text>
                    <Text className="mt-1.5 text-[16px] leading-[1.4] text-ink-2">{PEOPLE_EMPTY_SUBTITLE}</Text>
                    <View className="mt-3 gap-2">
                        {EMPTY_STEPS.map((paso, indice) => (
                            <Text key={paso} className="text-[16px] leading-[1.3] text-ink">
                                {`${indice + 1}. ${paso}`}
                            </Text>
                        ))}
                    </View>
                    <Pressable
                        onPress={() => router.push('/groups/create' as never)}
                        accessibilityRole="button"
                        accessibilityLabel="Crear un grupo"
                        className="mt-3 min-h-[48px] items-center justify-center rounded-full bg-primary px-4 active:opacity-90"
                    >
                        <Text className="text-[17px] font-sans-bold text-on-primary">Crear un grupo</Text>
                    </Pressable>
                    <Pressable
                        onPress={() => onOpenTab('groups')}
                        accessibilityRole="button"
                        accessibilityLabel="Unirme con un código"
                        className={`${BOTON_SECUNDARIO} mt-2`}
                    >
                        <Text className="text-[17px] font-sans-bold text-ink">Unirme con un código</Text>
                    </Pressable>
                    <Text className="mt-2 text-[15px] leading-[1.35] text-ink-2">{EMPTY_FOOTNOTE}</Text>
                </View>
            ) : (
                <View className="mt-2">
                    {personas.groups.map((grupo) => (
                        <Pressable
                            key={grupo.id}
                            testID={`inicio-group-${grupo.id}`}
                            onPress={() => router.push(`/groups/${grupo.id}` as never)}
                            accessibilityRole="button"
                            accessibilityLabel={`${grupo.name}, ${participantsLabel(grupo.memberCount)}`}
                            className="min-h-[56px] flex-row items-center gap-3 rounded-[14px] px-1.5 py-1.5 active:opacity-90"
                        >
                            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border border-border bg-surface-container-low">
                                <Text className="text-[22px] leading-[26px]">{grupo.icon}</Text>
                            </View>
                            <View className="min-w-0 flex-1">
                                <Text className="text-[18px] font-display-extrabold leading-[1.25] text-ink" numberOfLines={2}>
                                    {grupo.name}
                                </Text>
                                <Text className="text-[16px] leading-[1.3] text-ink-2">
                                    {participantsLabel(grupo.memberCount)}
                                </Text>
                            </View>
                            <AppIcon name="chevron-right" size={20} className="shrink-0 text-primary-dark" />
                        </Pressable>
                    ))}
                </View>
            )}
        </View>
    );

    const recordatorios = (
        <>
            {verCumpleanos ? (
                <Tarjeta testID="inicio-reminder-birthday">
                    <View className="flex-row items-center gap-2">
                        <AppIcon name="calendar" size={22} className="text-primary-dark" />
                        <Text className="text-[18px] font-display-extrabold text-ink">Te falta tu cumpleaños</Text>
                    </View>
                    <Text className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">
                        Si lo añades, tu familia sabrá cuándo regalarte.
                    </Text>
                    <View className="mt-3 flex-row gap-2">
                        <Pressable
                            onPress={() => router.push('/profile/datos' as never)}
                            accessibilityRole="button"
                            accessibilityLabel="Añadir fecha"
                            className={`${BOTON_SECUNDARIO} flex-1`}
                        >
                            <Text className="text-[16px] font-sans-bold text-ink">Añadir fecha</Text>
                        </Pressable>
                        <Pressable
                            onPress={() => dismissInicioReminder(userId, 'birthday')}
                            accessibilityRole="button"
                            accessibilityLabel="Ahora no"
                            className={`${BOTON_SECUNDARIO} flex-1`}
                        >
                            <Text className="text-[16px] font-sans-bold text-ink">Ahora no</Text>
                        </Pressable>
                    </View>
                </Tarjeta>
            ) : null}

            {verTalla && recordatorioTalla ? (
                <Tarjeta testID="inicio-reminder-size">
                    <View className="flex-row items-center gap-2">
                        <AppIcon name="tag" size={22} className="text-primary-dark" />
                        <Text className="text-[18px] font-display-extrabold text-ink">{recordatorioTalla.title}</Text>
                    </View>
                    <Text className="mt-1.5 text-[16px] leading-[1.35] text-ink-2">{recordatorioTalla.body}</Text>
                    <Text className="mt-2 text-[15px] font-sans-bold text-ink">{recordatorioTalla.fieldLabel}</Text>
                    <View className="mt-3 flex-row gap-2">
                        <Pressable
                            onPress={() => router.push('/profile/tallas' as never)}
                            accessibilityRole="button"
                            accessibilityLabel="Guardar talla"
                            className={`${BOTON_SECUNDARIO} flex-1`}
                        >
                            <Text className="text-[16px] font-sans-bold text-ink">Guardar talla</Text>
                        </Pressable>
                        <Pressable
                            onPress={() => dismissInicioReminder(userId, 'size')}
                            accessibilityRole="button"
                            accessibilityLabel="Ahora no"
                            className={`${BOTON_SECUNDARIO} flex-1`}
                        >
                            <Text className="text-[16px] font-sans-bold text-ink">Ahora no</Text>
                        </Pressable>
                    </View>
                </Tarjeta>
            ) : null}
        </>
    );

    const masAdelanteBlock =
        isDesktop && masAdelante.length > 0 ? (
            <Tarjeta testID="inicio-later">
                <Text accessibilityRole="header" className="text-[20px] font-display-extrabold leading-[1.2] text-ink">
                    Más adelante
                </Text>
                <Text className="mt-0.5 text-[15px] text-ink-2">En tus grupos, este año</Text>
                <View className="mt-2 gap-2.5">
                    {masAdelante.map((fila) => (
                        <View key={fila.id} className="flex-row items-center gap-2.5">
                            <AvatarInflable avatar={fila.avatar} nombre={fila.name} size={36} />
                            <View className="min-w-0 flex-1">
                                <Text className="text-[16px] font-sans-bold text-ink">{fila.name}</Text>
                                <Text className="text-[15px] leading-[1.3] text-ink-2">{laterDateLine(fila)}</Text>
                            </View>
                        </View>
                    ))}
                </View>
            </Tarjeta>
        ) : null;

    const wantedBlock =
        isDesktop && hero ? (
            <Tarjeta testID="inicio-wanted">
                <Text accessibilityRole="header" className="text-[20px] font-display-extrabold leading-[1.2] text-ink">
                    {`Lo que le gustaría a ${hero.celebration.name}`}
                </Text>
                <Text className="mt-1 text-[15px] leading-[1.35] text-ink-2">
                    Cuando reservas un regalo, el resto del grupo lo ve como reservado y nadie lo repite.
                </Text>
                <View className="mt-3 gap-3">
                    {data.personWishes.map((deseo) => (
                        <View key={deseo.id} className="flex-row items-center gap-3">
                            <CategoryTile category={deseo.category} size={44} />
                            <View className="min-w-0 flex-1">
                                <Text className="text-[17px] font-sans-bold leading-[1.25] text-ink" numberOfLines={2}>
                                    {deseo.title}
                                </Text>
                                <Text className="text-[15px] leading-[1.3] text-ink-2">
                                    {`${formatPrice(deseo.price, deseo.currency) ?? 'Sin precio'} · ${categoryMeta(deseo.category).name}`}
                                </Text>
                            </View>
                        </View>
                    ))}
                </View>
                <Pressable
                    onPress={() => router.push(hero.href as never)}
                    accessibilityRole="button"
                    accessibilityLabel="Ver su lista"
                    className={`${BOTON_SECUNDARIO} mt-3`}
                >
                    <Text className="text-[16px] font-sans-bold text-ink">Ver su lista</Text>
                </Pressable>
            </Tarjeta>
        ) : null;

    return (
        <View testID="inicio-screen" className="w-full flex-1">
            {saludo}
            {isDesktop ? (
                <View className="w-full px-4 pb-20 pt-2">
                    <View className="grid grid-cols-3 gap-6">
                        <View className="gap-4">
                            {heroBlock}
                            {recordatorios}
                            {masAdelanteBlock}
                        </View>
                        <View className="gap-4">{wantedBlock}</View>
                        <View className="gap-4">
                            {wishlistBlock}
                            {gruposBlock}
                        </View>
                    </View>
                </View>
            ) : (
                <View className="w-full gap-4 px-4 pb-20 pt-2">
                    {heroBlock}
                    {recordatorios}
                    {personasBlock}
                    {wishlistBlock}
                    {gruposBlock}
                </View>
            )}

            <InviteGroupPickerSheet
                visible={pickerOpen}
                groups={personas.groups.map((grupo) => ({
                    id: grupo.id,
                    name: grupo.name,
                    icon: grupo.icon,
                    memberCount: grupo.memberCount,
                }))}
                onClose={() => setPickerOpen(false)}
            />
        </View>
    );
}

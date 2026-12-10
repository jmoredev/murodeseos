import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AuthBackLink } from '@/components/auth/AuthBackLink';
import { AppIcon } from '@/components/ui/AppIcon';
import { useToast } from '@/components/Toast';
import type { TourTargetProps } from '@/components/tour/TourTargetProvider';
import { useIsDesktop } from '@/lib/use-is-desktop';
import type { GroupPageData } from '@/lib/groups/group-page';
import { groupOptionsLabel } from '@/lib/groups/group-options';
import { CelebrationList, CelebrationsHeading } from './CelebrationList';
import { GROUP_PAGE_COPY } from './copy';
import { GroupPageSkeleton } from './GroupPageSkeleton';
import { GroupPageLoadError, GroupPageNotFound } from './GroupPageStates';
import { InviteCard } from './InviteCard';
import { ParticipantList } from './ParticipantList';

/**
 * La ficha de grupo (artboard `design/rediseno-muro/04-ficha-grupo.html`, T7b · S4, S7, S18).
 *
 * Pinta **sólo** lo que le da el modelo (`lib/groups/group-page.ts`, T7a) y delega lo que es de la
 * ruta: la vuelta, el reintento, «Invitar a alguien» (la hoja común de T7e, que monta la ruta) y
 * «Opciones» (la hoja
 * «Opciones» de T7d, que monta la ruta). Navegar a la lista de una persona lo resuelve la propia
 * fila (`ParticipantList`), como en «Personas».
 *
 * Lo que el tramo promete, y dónde se cumple:
 *
 * - **Móvil como P1**: «‹ Personas», el nombre, la meta («6 participantes · Tú lo administras»),
 *   las dos acciones, «Próximas celebraciones» con «La próxima» en la primera fila y «Participantes»
 *   con su cuenta («6 personas») y una fila por persona —avatar, nombre, «N deseos» / «Mi lista», el
 *   alias o la fecha, flecha—. El subtítulo viejo («Detalles del grupo») y la tarjeta «Código: … /
 *   N participantes» **se retiran**: el código vive en la tarjeta de invitación de escritorio.
 * - **Escritorio como D1**: la cabecera en su tarjeta, dos columnas (participantes en rejilla de
 *   tarjetas con «Ver su lista» / «Ver mi lista» a la izquierda; celebraciones e «Invita a alguien»
 *   con su código a la derecha), en una columna de 1180 px.
 * - **Los estados de T6a**: el esqueleto con la forma de la pantalla, el aviso con «Reintentar» y el
 *   grupo que no existe con su salida. El vacío de las palabras también es de T6a: «Sin deseos
 *   todavía» y «Sin fechas todavía» llegan escritos desde el modelo.
 * - **El objetivo del tour** `grupo-participantes` se registra siempre en el bloque de participantes
 *   y es inerte cuando no hay tour montado (S18: sigue hasta T11).
 */

export type GroupPageView =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'not-found' }
    | { status: 'ready'; data: GroupPageData };

export interface GroupPageScreenProps {
    view: GroupPageView;
    /** La vuelta a «Personas» (`/?tab=groups`). */
    onBack: () => void;
    /** «Reintentar» del aviso de error. */
    onRetry: () => void;
    /** «Invitar a alguien»: abre la hoja común de T7e, que monta la ruta con el grupo cargado. */
    onInvite: () => void;
    /** «Opciones» (⋮): abre la hoja de 04 · P2, la misma que la fila de la pestaña Grupos. */
    onOptions: () => void;
    /** El grupo de ejemplo del tour: no existe en la base y no reparte su código. */
    demo?: boolean;
    /**
     * El objetivo de la parada `grupo-participantes` (S18: sigue hasta T11). Lo da de alta la ruta
     * `app/groups/[id]/index.tsx`, que es la que el guion abre: así el registro vive donde vivía
     * antes de T7b y esta pieza se puede montar sola en una prueba, sin registro y sin tour.
     */
    participantsTarget?: TourTargetProps;
}

/** El botón de la acción primaria de la cabecera (04 · P1 y D): «Invitar a alguien». */
function PrimaryAction({ onPress }: { onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={GROUP_PAGE_COPY.invite}
            testID="grupo-invitar"
            className="min-h-[48px] shrink-0 flex-row items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 shadow-sh-cta active:bg-primary-dark"
        >
            <AppIcon
                name="user-plus"
                size={20}
                className="text-on-primary"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="text-[17px] font-sans-bold text-on-primary">{GROUP_PAGE_COPY.invite}</Text>
        </Pressable>
    );
}

/**
 * El botón «Opciones» (⋮). Su nombre accesible es el mismo que el del ⋮ de la fila de la pestaña
 * Grupos (`groupOptionsLabel`): dos disparadores de la **misma** hoja se llaman igual (L61).
 */
function OptionsAction({ groupName, onPress }: { groupName: string; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={groupOptionsLabel(groupName)}
            accessibilityHint={`Abre las opciones del grupo ${groupName}`}
            testID="grupo-opciones"
            className="min-h-[48px] shrink-0 flex-row items-center justify-center gap-2 rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 py-2.5 active:bg-hover-control"
        >
            <AppIcon
                name="more-vertical"
                size={20}
                className="text-ink-2"
                accessibilityElementsHidden
                importantForAccessibility="no"
            />
            <Text className="text-[17px] font-sans-bold text-ink">{GROUP_PAGE_COPY.options}</Text>
        </Pressable>
    );
}

function PageHeader({
    data,
    isDesktop,
    onInvite,
    onOptions,
}: {
    data: GroupPageData;
    isDesktop: boolean;
    onInvite: () => void;
    onOptions: () => void;
}) {
    const titulo = (
        <View className="min-w-0 flex-1">
            <Text
                accessibilityRole="header"
                testID="grupo-nombre"
                className={`font-display-extrabold leading-[1.12] tracking-[-0.02em] text-ink ${
                    isDesktop ? 'text-[30px]' : 'text-[27px]'
                }`}
            >
                {data.name}
            </Text>
            <Text testID="grupo-meta" className="mt-1 text-[17px] font-sans leading-[1.3] text-ink-2">
                {data.metaLine}
            </Text>
        </View>
    );

    const acciones = (
        <View className={`flex-row items-center gap-2.5 ${isDesktop ? '' : 'flex-wrap'}`}>
            <PrimaryAction onPress={onInvite} />
            <OptionsAction groupName={data.name} onPress={onOptions} />
        </View>
    );

    if (isDesktop) {
        return (
            <View
                testID="grupo-cabecera"
                className="flex-row items-start justify-between gap-5 rounded-[20px] border border-border bg-surface-container-lowest px-5 py-[18px] shadow-sh-1"
            >
                {titulo}
                {acciones}
            </View>
        );
    }

    return (
        <View testID="grupo-cabecera">
            {titulo}
            <View className="mt-3">{acciones}</View>
        </View>
    );
}

export function GroupPageScreen({
    view,
    onBack,
    onRetry,
    onInvite,
    onOptions,
    demo = false,
    participantsTarget,
}: GroupPageScreenProps) {
    const isDesktop = useIsDesktop();
    const { showToast, ToastComponent } = useToast();

    if (view.status === 'loading') return <GroupPageSkeleton isDesktop={isDesktop} />;

    if (view.status === 'error') return <GroupPageLoadError onRetry={onRetry} />;

    if (view.status === 'not-found') return <GroupPageNotFound onBack={onBack} />;

    const { data } = view;

    const bloqueParticipantes = (
        <View>
            {/* «Participantes 6 personas» en el móvil; en escritorio el subtítulo es una pista
                («Cada tarjeta abre su lista»), como el artboard. */}
            <View
                testID="grupo-participantes-titulo"
                className={`flex-row flex-wrap items-baseline gap-2.5 ${isDesktop ? 'mt-5' : 'mt-3.5'}`}
            >
                <Text
                    accessibilityRole="header"
                    className="text-[24px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    {GROUP_PAGE_COPY.participants}
                </Text>
                <Text className="text-[16px] font-sans-bold leading-[1.3] text-ink-2">
                    {isDesktop ? GROUP_PAGE_COPY.participantsDesktopNote : data.participantsLine}
                </Text>
            </View>
            {/* El objetivo del tour abraza el bloque entero: es lo que la parada explica. */}
            <View {...participantsTarget} testID="grupo-participantes" className={isDesktop ? 'mt-2.5' : ''}>
                <ParticipantList participants={data.participants} isDesktop={isDesktop} />
            </View>
        </View>
    );

    return (
        <View testID="grupo" className="flex-1 bg-surface">
            <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 56 }}>
                <View className="w-full max-w-[1180px] self-center">
                    <AuthBackLink label={GROUP_PAGE_COPY.back} onPress={onBack} testID="grupo-back" />

                    {isDesktop ? (
                        <View className="mt-1 grid grid-cols-[1fr_340px] items-start gap-6">
                            <View className="gap-4">
                                <PageHeader
                                    data={data}
                                    isDesktop
                                    onInvite={onInvite}
                                    onOptions={onOptions}
                                />
                                {bloqueParticipantes}
                            </View>

                            <View className="gap-4">
                                {data.celebrations.length > 0 ? (
                                    <View
                                        testID="grupo-celebraciones-tarjeta"
                                        className="rounded-[20px] border border-border bg-surface-container-lowest p-[18px] shadow-sh-1"
                                    >
                                        <CelebrationsHeading />
                                        <CelebrationList celebrations={data.celebrations} isDesktop />
                                    </View>
                                ) : null}

                                <InviteCard
                                    groupName={data.name}
                                    code={data.code}
                                    demo={demo}
                                    onCopied={showToast}
                                />
                            </View>
                        </View>
                    ) : (
                        <View className="mt-1">
                            <PageHeader data={data} isDesktop={false} onInvite={onInvite} onOptions={onOptions} />

                            {data.celebrations.length > 0 ? (
                                <View className="mt-3.5">
                                    <CelebrationsHeading />
                                    <CelebrationList celebrations={data.celebrations} />
                                </View>
                            ) : null}

                            {bloqueParticipantes}
                        </View>
                    )}
                </View>
            </ScrollView>

            {ToastComponent}
        </View>
    );
}

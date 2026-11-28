import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui/AppIcon';
import { AuthAlert } from '@/components/auth/AuthAlert';
import { AuthBackLink } from '@/components/auth/AuthBackLink';
import { SCREEN_SUBTITLE, SCREEN_TITLE } from '@/components/auth/styles';
import { SAVE_COPY } from '@/lib/profile/copy';
import { ProfileRow } from './ProfileRow';
import { ProfilePanelSaveButton, ProfileSaveBar, type SaveBarState } from './ProfileSaveBar';

/**
 * Las dos formas del mismo apartado (10 · P1/P2 y la fila de escritorio):
 *
 * - `ProfileSectionScreen` es la pantalla propia: «‹ Perfil», título, subtítulo y la barra de
 *   guardado fija abajo. Es la que se abre desde el índice en el móvil y la que tiene URL
 *   (`/profile/datos`, `/profile/tallas`).
 * - `ProfileSectionPanel` es el panel derecho del escritorio: miga «Edita tu perfil · apartado 1 de
 *   2», el estado del guardado en píldora verde y el botón en línea, y la tarjeta «El otro
 *   apartado».
 *
 * El contenido del formulario es **el mismo** en las dos: lo pone la pantalla del apartado, que
 * pasa sus campos como `children`. Así el móvil y el escritorio no pueden separarse: si mañana
 * cambia un campo, cambia en los dos.
 *
 * Cuando la fila propia no se ha podido leer, la pantalla no pinta el formulario: enseña
 * `ProfileLoadError` y la barra queda deshabilitada (`load-error`). Sin la fila leída no hay nada
 * con lo que comparar lo escrito, así que guardar ahí sólo podría fingir que se ha guardado.
 */

/**
 * El aviso de que la fila propia no se ha podido leer, con su «Reintentar».
 *
 * Reusa el aviso de las pantallas de acceso (`AuthAlert`) y la forma del botón de reintento de la
 * banda «Sin conexión», con la copy de `SAVE_COPY.loadFailed`: el artboard no dibuja este estado y
 * no se le inventa nada, sólo se dice lo que ha pasado y cómo volver a intentarlo.
 */
export function ProfileLoadError({ onRetry }: { onRetry: () => void }) {
    return (
        <View>
            <AuthAlert
                variant="error"
                title={SAVE_COPY.loadFailed}
                testID="profile-load-banner"
            />
            <Pressable
                onPress={onRetry}
                accessibilityRole="button"
                accessibilityLabel={SAVE_COPY.retry}
                testID="profile-load-retry"
                className="mt-2.5 min-h-[48px] flex-row items-center justify-center gap-[7px] rounded-full border-2 border-border-strong bg-surface-container-lowest px-4 active:bg-hover-control"
            >
                <View aria-hidden importantForAccessibility="no-hide-descendants">
                    <AppIcon name="refresh-cw" size={20} className="text-ink" />
                </View>
                <Text className="font-display-extrabold text-[17px] text-ink">
                    {SAVE_COPY.retry}
                </Text>
            </Pressable>
        </View>
    );
}

export interface ProfileSectionScreenProps {
    title: string;
    subtitle: string;
    onBack: () => void;
    saveState: SaveBarState;
    saving: boolean;
    onSave: () => void;
    /** TestID del botón de guardar (la barra es su mensaje con `-msg`). */
    saveTestID: string;
    /** Aviso de error o de guardado, ya construido por la pantalla. */
    banner?: React.ReactNode;
    children: React.ReactNode;
    testID?: string;
}

export function ProfileSectionScreen({
    title,
    subtitle,
    onBack,
    saveState,
    saving,
    onSave,
    saveTestID,
    banner,
    children,
    testID,
}: ProfileSectionScreenProps) {
    return (
        <View testID={testID} className="flex-1 bg-surface">
            <ScrollView
                className="flex-1"
                contentContainerStyle={{ padding: 16, paddingBottom: 148 }}
            >
                <AuthBackLink label="Perfil" onPress={onBack} testID="profile-section-back" />

                <Text accessibilityRole="header" className={`mt-1 ${SCREEN_TITLE}`}>
                    {title}
                </Text>
                <Text className={SCREEN_SUBTITLE}>{subtitle}</Text>

                {banner}

                {children}
            </ScrollView>

            <ProfileSaveBar
                state={saveState}
                saving={saving}
                onPress={onSave}
                testID={saveTestID}
            />
        </View>
    );
}

export interface ProfileSectionPanelProps {
    /** 1 para «Tus datos y fechas», 2 para «Tallas y gustos». */
    index: 1 | 2;
    title: string;
    subtitle: string;
    saved: boolean;
    saveState: SaveBarState;
    saving: boolean;
    onSave: () => void;
    saveTestID: string;
    banner?: React.ReactNode;
    other: { title: string; summary: string; onPress: () => void };
    children: React.ReactNode;
    testID?: string;
}

export function ProfileSectionPanel({
    index,
    title,
    subtitle,
    saved,
    saveState,
    saving,
    onSave,
    saveTestID,
    banner,
    other,
    children,
    testID,
}: ProfileSectionPanelProps) {
    return (
        <View
            testID={testID}
            className="min-w-0 flex-1 rounded-[20px] border border-border bg-surface-container-lowest p-5 shadow-sh-1"
        >
            <View className="flex-row items-start justify-between gap-4">
                <View className="min-w-0 flex-1">
                    <View className="flex-row items-center gap-[7px]">
                        <AppIcon
                            name="edit-2"
                            size={17}
                            className="text-primary-dark"
                            accessibilityElementsHidden
                            importantForAccessibility="no"
                        />
                        <Text className="text-[15.5px] font-sans-bold leading-[1.3] text-ink-2">
                            Edita tu perfil · apartado {index} de 2
                        </Text>
                    </View>
                    <Text
                        accessibilityRole="header"
                        className="mt-1 text-[26px] font-display-extrabold leading-[1.1] tracking-[-0.02em] text-ink"
                    >
                        {title}
                    </Text>
                    <Text className="mt-[3px] text-[16.5px] leading-[1.3] text-ink-2">{subtitle}</Text>
                </View>

                <View className="flex-row items-center gap-2.5">
                    {saved ? (
                        <View
                            role="status"
                            className="flex-row items-center gap-1.5 rounded-full bg-accent-soft px-3 py-[5px]"
                        >
                            <AppIcon
                                name="check"
                                size={17}
                                className="text-accent"
                                accessibilityElementsHidden
                                importantForAccessibility="no"
                            />
                            <Text className="text-[16px] font-sans-bold text-accent-ink">
                                {SAVE_COPY.savedBanner}
                            </Text>
                        </View>
                    ) : null}
                    <ProfilePanelSaveButton
                        state={saveState}
                        saving={saving}
                        onPress={onSave}
                        testID={saveTestID}
                    />
                </View>
            </View>

            {banner}

            {children}

            <View className="mt-3 rounded-[20px] border border-border bg-surface-container-lowest px-3.5 py-3 shadow-sh-1">
                <Text
                    accessibilityRole="header"
                    className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    El otro apartado
                </Text>
                <Text className="mt-px text-[15.5px] font-sans text-ink-2">
                    Se guarda por separado, con su propio botón.
                </Text>
                <View className="mt-2">
                    <ProfileRow
                        title={other.title}
                        description={other.summary}
                        onPress={other.onPress}
                        testID="profile-other-section"
                    />
                </View>
            </View>
        </View>
    );
}

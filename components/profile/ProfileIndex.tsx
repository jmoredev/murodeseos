import React from 'react';
import { Text, View } from 'react-native';
import { ProfileIdentity } from './ProfileIdentity';
import { ProfileRow } from './ProfileRow';

/**
 * El cuerpo del índice del perfil (10 · P3). Se pinta igual en el móvil y en la columna izquierda
 * del escritorio: la diferencia es el ancho, no el contenido, así que una sola pieza evita que las
 * dos formas se separen con el tiempo.
 *
 * Las tres secciones y sus filas son las del artboard, con una decisión de alcance (S10) explícita:
 * **no hay fila «Instalar la app»** y **no hay sugerencia de santo por el nombre**. Las dos están
 * dibujadas en la ficha y las dos quedaron fuera.
 *
 * «Cambiar contraseña» y «Novedades» son botones que hacen algo en el sitio (envían el enlace,
 * abren el modal). Las dos filas de «Edita tu perfil» dicen **dónde** se edita: en móvil navegan a
 * `/profile/datos` y `/profile/tallas` (T3b) y en el escritorio seleccionan el apartado del panel de
 * la derecha, que es el mismo formulario sin cambiar de pantalla (`activeSection`).
 */

export interface ProfileIndexProps {
    avatar: string;
    displayName: string;
    birthday: string | null;
    nameDay: string | null;
    email: string;
    datesSummary: string;
    sizesSummary: string;
    /** «Lo que ha cambiado · 26 de octubre.», leído de la última entrada de `lib/updates.ts`. */
    whatsNewDescription: string;
    sendingPassword: boolean;
    /**
     * En el panel de escritorio, qué apartado está abierto: la fila elegida lo dice con
     * `aria-current`. En móvil es `null` porque las filas navegan a su pantalla.
     */
    activeSection?: 'datos' | 'tallas' | null;
    onOpenAvatar: () => void;
    onOpenDatos: () => void;
    onOpenTallas: () => void;
    onChangePassword: () => void;
    onOpenSignOut: () => void;
    onOpenWhatsNew: () => void;
    onRestartTour: () => void;
}

export function ProfileIndex({
    avatar,
    displayName,
    birthday,
    nameDay,
    email,
    datesSummary,
    sizesSummary,
    whatsNewDescription,
    sendingPassword,
    activeSection = null,
    onOpenAvatar,
    onOpenDatos,
    onOpenTallas,
    onChangePassword,
    onOpenSignOut,
    onOpenWhatsNew,
    onRestartTour,
}: ProfileIndexProps) {
    return (
        <View>
            <Text
                accessibilityRole="header"
                className="text-[27px] font-display-extrabold leading-[1.1] tracking-[-0.02em] text-ink"
            >
                Perfil
            </Text>
            <Text className="mt-1 text-[16.5px] leading-[1.35] text-ink-2">
                Elige qué quieres cambiar.
            </Text>

            <View className="mt-2">
                <ProfileIdentity
                    avatar={avatar}
                    displayName={displayName}
                    birthday={birthday}
                    nameDay={nameDay}
                    email={email}
                    onOpenAvatar={onOpenAvatar}
                />
            </View>
            <Text className="mt-1 text-[15px] leading-[1.35] text-ink-2">
                Toca tu dibujo si quieres cambiarlo.
            </Text>

            <Text
                accessibilityRole="header"
                className="mt-2.5 text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
            >
                Edita tu perfil
            </Text>
            <View className="mt-1.5 gap-[7px]">
                <ProfileRow
                    title="Tus datos y fechas"
                    description={datesSummary}
                    current={activeSection === 'datos'}
                    onPress={onOpenDatos}
                    testID="profile-row-datos"
                />
                <ProfileRow
                    title="Tallas y gustos"
                    description={sizesSummary}
                    current={activeSection === 'tallas'}
                    onPress={onOpenTallas}
                    testID="profile-row-tallas"
                />
            </View>

            <Text
                accessibilityRole="header"
                className="mt-2.5 text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
            >
                Tu cuenta
            </Text>
            <View className="mt-1.5 gap-[7px]">
                <ProfileRow
                    title="Cambiar contraseña"
                    description="Te enviamos un enlace a tu correo."
                    icon="key"
                    isNew
                    onPress={onChangePassword}
                    disabled={sendingPassword}
                    testID="profile-row-password"
                />
                <ProfileRow
                    title="Cerrar sesión"
                    description="Se pide confirmación."
                    icon="log-out"
                    onPress={onOpenSignOut}
                    testID="sign-out-button"
                />
            </View>

            <View className="mt-2.5 flex-row flex-wrap items-baseline gap-2">
                <Text
                    accessibilityRole="header"
                    className="text-[20px] font-display-extrabold leading-[1.2] tracking-[-0.015em] text-ink"
                >
                    La app
                </Text>
                <Text className="text-[16px] font-sans leading-[1.3] text-ink-2">Se toca una vez</Text>
            </View>
            <View className="mt-1.5 gap-[7px]">
                <ProfileRow
                    title="Novedades"
                    description={whatsNewDescription}
                    icon="star"
                    isNew
                    onPress={onOpenWhatsNew}
                    testID="profile-row-whats-new"
                />
                <ProfileRow
                    title="Ver el tour otra vez"
                    description="Dos minutos por todas las pantallas."
                    icon="map"
                    isNew
                    onPress={onRestartTour}
                    testID="profile-row-tour"
                />
            </View>
        </View>
    );
}

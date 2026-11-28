import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { signOut } from '@/lib/sign-out';
import { getSiteBaseUrl } from '@/lib/site-url';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { formatDayMonth } from '@/lib/profile/dates';
import { formatDatesSummary, formatSizesSummary } from '@/lib/profile/summary';
import { SAVE_COPY } from '@/lib/profile/copy';
import { saveProfileAvatar } from '@/lib/profile/avatar-save';
import type { ProfilePatch } from '@/lib/profile/section-save';
import { getLatestUpdate } from '@/lib/updates';
import { useToast } from '@/components/Toast';
import { ConfirmModal } from '@/components/ConfirmModal';
import { openWhatsNew } from '@/components/WhatsNewModal';
import { useTourRestart } from '@/components/tour/TourState';
import { AvatarSheet } from '@/components/profile/AvatarSheet';
import { ProfileDatosSection } from '@/components/profile/ProfileDatosSection';
import { ProfileIndex } from '@/components/profile/ProfileIndex';
import { ProfileSkeleton } from '@/components/profile/ProfileSkeleton';
import { ProfileTallasSection } from '@/components/profile/ProfileTallasSection';

/**
 * El perfil es un **índice**, no un formulario largo (10 · P3): dice quién eres y a qué apartado
 * entrar; editar vive en `/profile/datos` y `/profile/tallas` (T3b), con «‹ Perfil» para volver y su
 * propio «Guardar cambios». En el **escritorio** el índice es el raíl izquierdo y el apartado
 * elegido se edita en el panel derecho (miga con su número, estado del guardado, botón en línea y
 * «El otro apartado»), con las mismas piezas que las dos pantallas.
 *
 * Lo que sí se hace aquí, porque es de un toque:
 *
 * - **El dibujo se guarda al elegirlo** (nota 5 del artboard). Si la escritura falla, se vuelve al
 *   dibujo anterior y se dice con un brindis de error: dejarlo cambiado en pantalla cuando la base lo
 *   rechazó sería mentir sobre lo guardado.
 * - **Cambiar contraseña** manda el enlace al correo de la cuenta desde aquí (`resetPasswordForEmail`,
 *   el mismo y con el mismo `redirectTo` que la pantalla de recuperación). Se hace en la fila, sin
 *   pasar por otra pantalla, porque la copy del artboard ya promete el envío: «Te enviamos un enlace
 *   a tu correo.».
 * - **Cerrar sesión** pide confirmación con el correo real de la cuenta y sólo entonces llama a
 *   `lib/sign-out` (S11). Ese módulo sigue siendo el único que cierra la sesión y limpia las caches.
 * - **Novedades** abre el modal a mano y **«Ver el tour otra vez»** relanza el tour de la sesión sin
 *   tocar `tour_completed_at`.
 *
 * S10: **no** hay fila «Instalar la app» ni sugerencia de santo por el nombre, aunque las dos estén
 * dibujadas en el artboard: quedaron fuera del alcance.
 */

export interface ProfileTabProps {
    userId: string;
}

interface ProfileData {
    display_name: string | null;
    avatar_url: string | null;
    birth_date: string | null;
    name_day: string | null;
    shirt_size: string | null;
    pants_size: string | null;
    shoe_size: string | null;
    favorite_brands: string | null;
    favorite_color: string | null;
}

/** Lo que se pinta mientras no hay fila: vacío, nunca inventado. */
const PERFIL_VACIO: ProfileData = {
    display_name: null,
    avatar_url: null,
    birth_date: null,
    name_day: null,
    shirt_size: null,
    pants_size: null,
    shoe_size: null,
    favorite_brands: null,
    favorite_color: null,
};

const AVATAR_POR_DEFECTO = '👤';

export function ProfileTab({ userId }: ProfileTabProps) {
    const router = useRouter();
    const isDesktop = useIsDesktop();
    const reiniciarTour = useTourRestart();
    const { showToast, ToastComponent } = useToast();

    const [profile, setProfile] = useState<ProfileData | null>(null);
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
    const [savingAvatar, setSavingAvatar] = useState(false);
    const [sendingPassword, setSendingPassword] = useState(false);
    const [confirmSignOut, setConfirmSignOut] = useState(false);
    /** En escritorio, el apartado abierto en el panel derecho: `datos` (1) o `tallas` (2). */
    const [seccion, setSeccion] = useState<'datos' | 'tallas'>('datos');

    const montado = useRef(true);
    /** `true` cuando la primera lectura ha terminado: el foco vuelve a leer, pero no en el montaje. */
    const yaCargo = useRef(false);
    /**
     * El número de la última lectura pedida. Las relecturas del foco pueden solaparse (volver de un
     * apartado y volver a entrar) y llegar en cualquier orden: sólo la última puede escribir estado,
     * o una respuesta vieja pisaría lo recién guardado.
     */
    const lectura = useRef(0);

    /**
     * Lee la fila propia y el correo de la sesión. `silencioso` es el refresco al recuperar el foco:
     * no vuelve a enseñar el esqueleto ni pisa la pantalla con un error si la red falla justo ahí.
     */
    const cargarPerfil = useCallback(
        async (silencioso: boolean) => {
            const numero = ++lectura.current;

            try {
                const [profileResult, authResult] = await Promise.all([
                    supabase
                        .from('profiles')
                        .select(
                            'display_name, avatar_url, birth_date, name_day, shirt_size, pants_size, shoe_size, favorite_brands, favorite_color',
                        )
                        .eq('id', userId)
                        .single(),
                    supabase.auth.getUser(),
                ]);

                if (!montado.current || lectura.current !== numero) return;

                // El correo es el de la cuenta, no un campo del perfil: por eso se pide a la sesión.
                // Se guarda **antes** de mirar el error de la fila: aunque el perfil no llegue, la
                // confirmación de cerrar sesión tiene que decir con qué correo se vuelve a entrar y
                // «Cambiar contraseña» tiene que poder mandar el enlace.
                const correo = authResult?.data?.user?.email ?? '';
                if (correo) setEmail(correo);

                if (profileResult.error) throw profileResult.error;

                if (profileResult.data) setProfile(profileResult.data as ProfileData);

                setLoadError('');
            } catch (err) {
                if (!montado.current || lectura.current !== numero) return;

                console.error('Error fetching profile:', err);
                if (!silencioso) setLoadError(SAVE_COPY.loadFailed);
            } finally {
                // Solo la lectura vigente cierra la carga: una vieja que termina tarde no marca
                // «ya cargado», y la vigente quita el esqueleto aunque sea un refresco silencioso.
                if (montado.current && lectura.current === numero) {
                    yaCargo.current = true;
                    setLoading(false);
                }
            }
        },
        [userId],
    );

    useEffect(() => {
        montado.current = true;
        yaCargo.current = false;

        if (userId) void cargarPerfil(false);

        return () => {
            montado.current = false;
            // La lectura en vuelo deja de poder escribir estado al desmontar.
            lectura.current += 1;
        };
    }, [cargarPerfil, userId]);

    /**
     * Al volver de `/profile/datos` o `/profile/tallas` el índice sigue montado (es la pantalla de
     * debajo), así que sus filas se quedarían con el resumen de antes. Al recuperar el foco se vuelve
     * a leer la fila y el resumen dice lo que se acaba de guardar; el panel de escritorio, que no
     * navega, recibe el cambio por `onSaved` sin releer.
     */
    useFocusEffect(
        useCallback(() => {
            if (!yaCargo.current) return;

            void cargarPerfil(true);
        }, [cargarPerfil]),
    );

    const vista = profile ?? PERFIL_VACIO;
    const avatar = vista.avatar_url || AVATAR_POR_DEFECTO;

    /**
     * Guarda el dibujo **sólo** en la fila propia y **sólo** `avatar_url`: es lo único que cambia al
     * elegir, y así no se reescribe el resto del perfil (cada apartado tiene su propio guardado).
     */
    const elegirDibujo = useCallback(
        async (emoji: string) => {
            const anterior = profile?.avatar_url ?? AVATAR_POR_DEFECTO;

            setProfile((actual) => ({ ...(actual ?? PERFIL_VACIO), avatar_url: emoji }));
            setSavingAvatar(true);

            try {
                await saveProfileAvatar(userId, emoji);
            } catch (err) {
                console.error('Error actualizando el dibujo:', err);
                setProfile((actual) =>
                    actual ? { ...actual, avatar_url: anterior } : actual,
                );
                showToast(SAVE_COPY.avatarFailed, 'error');
            } finally {
                setSavingAvatar(false);
            }
        },
        [profile?.avatar_url, showToast, userId],
    );

    /**
     * El panel de escritorio guarda sin navegar: el índice que tiene al lado recibe lo guardado y
     * sus filas dicen lo nuevo en el acto. El dibujo también entra por aquí.
     */
    const aplicarCambios = useCallback((patch: ProfilePatch) => {
        setProfile((actual) => (actual ? { ...actual, ...patch } : actual));
    }, []);

    /** El enlace de recuperación, igual que en `app/(auth)/forgot-password`. */
    const cambiarContrasena = useCallback(async () => {
        if (sendingPassword) return;

        const destino = email.trim();

        if (!destino) {
            showToast('No sabemos tu correo. Vuelve a entrar y prueba otra vez.', 'error');

            return;
        }

        setSendingPassword(true);

        try {
            const { error } = await supabase.auth.resetPasswordForEmail(destino, {
                redirectTo: `${getSiteBaseUrl()}/reset-password`,
            });

            if (error) {
                if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
                    showToast(
                        'Se pidieron demasiados enlaces seguidos. Espera unos minutos e inténtalo otra vez.',
                        'error',
                    );
                } else {
                    showToast('No pudimos enviar el enlace. Inténtalo otra vez en unos minutos.', 'error');
                }

                return;
            }

            showToast('Te enviamos un enlace a tu correo.');
        } catch {
            showToast('No pudimos enviar el enlace. Comprueba tu conexión e inténtalo otra vez.', 'error');
        } finally {
            setSendingPassword(false);
        }
    }, [email, sendingPassword, showToast]);

    if (loading) return <ProfileSkeleton />;

    const ultimaNovedad = getLatestUpdate();
    const fechaNovedad = ultimaNovedad ? formatDayMonth(ultimaNovedad.date) : null;

    /**
     * En móvil cada fila abre su pantalla; en escritorio elige el apartado del panel de la derecha,
     * que es el mismo panel del artboard: no se navega para editar al lado.
     */
    const abrirDatos = () => {
        if (isDesktop) setSeccion('datos');
        else router.push('/profile/datos' as Parameters<typeof router.push>[0]);
    };

    const abrirTallas = () => {
        if (isDesktop) setSeccion('tallas');
        else router.push('/profile/tallas' as Parameters<typeof router.push>[0]);
    };

    const indice = (
        <ProfileIndex
            avatar={avatar}
            displayName={vista.display_name?.trim() || 'Tu nombre'}
            birthday={formatDayMonth(vista.birth_date)}
            nameDay={formatDayMonth(vista.name_day)}
            email={email}
            datesSummary={formatDatesSummary(vista)}
            sizesSummary={formatSizesSummary(vista)}
            whatsNewDescription={fechaNovedad ? `Lo que ha cambiado · ${fechaNovedad}.` : 'Lo que ha cambiado'}
            sendingPassword={sendingPassword}
            activeSection={isDesktop ? seccion : null}
            onOpenAvatar={() => setAvatarSheetOpen(true)}
            onOpenDatos={abrirDatos}
            onOpenTallas={abrirTallas}
            onChangePassword={() => void cambiarContrasena()}
            onOpenSignOut={() => setConfirmSignOut(true)}
            onOpenWhatsNew={openWhatsNew}
            onRestartTour={() => reiniciarTour?.()}
        />
    );

    return (
        <>
            <View className="flex-1">
                {loadError ? (
                    <View
                        role="alert"
                        className="mx-4 mt-2 rounded-2xl border-2 border-danger-line bg-danger-soft px-3 py-2.5"
                    >
                        <Text className="text-[16px] font-sans-bold leading-[1.35] text-danger-dark">
                            {loadError}
                        </Text>
                    </View>
                ) : null}

                {isDesktop ? (
                    // Escritorio (10 · fila «Navegador»): el índice en una columna de 352 px y, a
                    // la derecha, el apartado elegido con su miga, su estado de guardado y su
                    // «Guardar cambios». Las filas del raíl seleccionan el apartado en vez de
                    // navegar, y la elegida lo dice con `aria-current`.
                    <View className="flex-1 px-4 py-3.5">
                        <View className="mx-auto w-full max-w-[1180px] flex-row items-start gap-[22px]">
                            <View className="w-[352px] rounded-[20px] border border-border bg-surface-container-lowest p-3.5 shadow-sh-1">
                                {indice}
                            </View>
                            <View className="min-w-0 flex-1">
                                {seccion === 'datos' ? (
                                    <ProfileDatosSection
                                        variant="panel"
                                        userId={userId}
                                        onSaved={aplicarCambios}
                                        otherSummary={formatSizesSummary(vista)}
                                        onOpenOther={() => setSeccion('tallas')}
                                    />
                                ) : (
                                    <ProfileTallasSection
                                        variant="panel"
                                        userId={userId}
                                        onSaved={aplicarCambios}
                                        otherSummary={formatDatesSummary(vista)}
                                        onOpenOther={() => setSeccion('datos')}
                                    />
                                )}
                            </View>
                        </View>
                    </View>
                ) : (
                    <ScrollView
                        className="flex-1"
                        contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
                    >
                        {indice}
                    </ScrollView>
                )}
            </View>

            <AvatarSheet
                isOpen={avatarSheetOpen}
                avatar={avatar}
                saving={savingAvatar}
                onChoose={(emoji) => void elegirDibujo(emoji)}
                onClose={() => setAvatarSheetOpen(false)}
            />

            <ConfirmModal
                isOpen={confirmSignOut}
                onClose={() => setConfirmSignOut(false)}
                onConfirm={() => void signOut()}
                title="¿Cerrar sesión?"
                message={
                    email
                        ? `Tendrás que volver a entrar con tu correo ${email} y tu contraseña.`
                        : 'Tendrás que volver a entrar con tu correo y tu contraseña.'
                }
                note="No se borra nada: tus listas, tus grupos y tus reservas se quedan como están."
                cancelText="Seguir dentro"
                confirmText="Sí, cerrar sesión"
                isDestructive
            />

            {ToastComponent}
        </>
    );
}

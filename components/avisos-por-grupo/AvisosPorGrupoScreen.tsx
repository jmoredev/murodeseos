import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AuthBackLink } from '@/components/auth/AuthBackLink';
import { useIsDesktop } from '@/lib/use-is-desktop';
import { loadAvisosPorGrupo, type AvisosPorGrupoRow } from '@/lib/avisos-por-grupo/load';
import { NotificationSettingsLoadError } from '@/components/groups/notifications/NotificationSettingsLoadError';
import { AvisosPorGrupoEmpty } from './AvisosPorGrupoEmpty';
import { AvisosPorGrupoSkeleton } from './AvisosPorGrupoSkeleton';
import { GroupSummaryRow } from './GroupSummaryRow';
import { AVISOS_POR_GRUPO_COPY } from './copy';

/**
 * «Avisos por grupo» (artboard `design/rediseno-muro/09-avisos.html`, P6 y la tarjeta de la columna
 * derecha de D1 · T8b · S4, S7, S20, S21).
 *
 * Es el índice que el artboard pide: **una fila por grupo tuyo** con el resumen de tus ajustes, y
 * cada fila abre los avisos de ese grupo (`/groups/[id]/avisos`, la pantalla de T7f) para cambiarlos.
 * Lo que este tramo promete, y dónde se cumple:
 *
 * - **Nada de dispositivo**: ni «Avisos en este móvil» (P6) ni «Avisos en este ordenador» (D1). Sin
 *   push, ese interruptor no puede cumplir lo que promete, así que no se dibuja (S20/S21).
 * - **Una carga, no una por grupo**: `loadAvisosPorGrupo` hace cuatro lecturas para N grupos y
 *   devuelve cada fila con sus preferencias y su antelación ya resueltas.
 * - **Los estados de T7f y T6a**: el esqueleto de T2a mientras carga, el aviso de T7f con
 *   «Reintentar» si falla, y el vacío corto con salida a `/?tab=groups` si no tienes grupos.
 * - **Escritorio como T7f**: la misma columna centrada de 560 px; lo único que cambia es el resumen,
 *   que pierde el «avisa» como en D1.
 * - **La navegación no vive aquí**: la vuelta, la fila y la salida del vacío llegan como props, así
 *   que la ruta (`app/avisos/grupos.tsx`) es la única que conoce direcciones, como en T7f.
 */

export interface AvisosPorGrupoScreenProps {
    userId: string;
    /** «‹ Avisos»: vuelve a Avisos (historial) o a `/?tab=avisos` si no hay historial. */
    onBack: () => void;
    /** Abre `/groups/[id]/avisos` para ese grupo. */
    onOpenGroup: (groupId: string) => void;
    /** El vacío: a `/?tab=groups`, donde se crea o se une uno. */
    onOpenGroups: () => void;
}

/** La espera de los datos, con las dos caras de T7f: esqueleto o aviso con «Reintentar». */
type LoadState =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; rows: AvisosPorGrupoRow[] };

export function AvisosPorGrupoScreen({ userId, onBack, onOpenGroup, onOpenGroups }: AvisosPorGrupoScreenProps) {
    const isDesktop = useIsDesktop();
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    // Cambiar la clave reejecuta la carga: lo usa «Reintentar».
    const [retryNonce, setRetryNonce] = useState(0);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            setState({ status: 'loading' });
            try {
                const rows = await loadAvisosPorGrupo(userId);
                if (!cancelled) setState({ status: 'ready', rows });
            } catch (err) {
                if (cancelled) return;
                console.error('Error cargando los avisos por grupo:', err);
                setState({ status: 'error' });
            }
        };

        void load();

        return () => {
            cancelled = true;
        };
    }, [userId, retryNonce]);

    const retry = useCallback(() => setRetryNonce((nonce) => nonce + 1), []);

    if (state.status === 'loading') return <AvisosPorGrupoSkeleton />;

    // El aviso es el de T7f, con sus palabras: un fallo de red no es «no tienes grupos».
    if (state.status === 'error') return <NotificationSettingsLoadError onRetry={retry} />;

    const { rows } = state;

    return (
        <View testID="avisos-por-grupo" className="flex-1 bg-surface">
            <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
                {/* La columna de T7f: en escritorio la pantalla no se estira a 1180 px. */}
                <View className="w-full max-w-[560px] self-center">
                    <AuthBackLink
                        label={AVISOS_POR_GRUPO_COPY.back}
                        onPress={onBack}
                        testID="avisos-grupos-back"
                    />

                    <Text
                        accessibilityRole="header"
                        className="mt-1 text-[28px] font-display-extrabold leading-[1.15] tracking-[-0.02em] text-ink"
                    >
                        {AVISOS_POR_GRUPO_COPY.title}
                    </Text>
                    <Text className="mt-1.5 text-[17px] font-sans leading-[1.4] text-ink-2">
                        {AVISOS_POR_GRUPO_COPY.subtitle}
                    </Text>

                    {rows.length === 0 ? (
                        <AvisosPorGrupoEmpty onOpenGroups={onOpenGroups} />
                    ) : (
                        <>
                            <View className="mt-3.5 gap-2">
                                {rows.map((row) => (
                                    <GroupSummaryRow
                                        key={row.id}
                                        row={row}
                                        isDesktop={isDesktop}
                                        onPress={() => onOpenGroup(row.id)}
                                    />
                                ))}
                            </View>

                            <Text className="mt-3 text-[16px] font-sans leading-[1.4] text-ink-2">
                                {AVISOS_POR_GRUPO_COPY.footer}
                            </Text>
                        </>
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

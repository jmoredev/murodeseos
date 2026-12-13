import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';
import { AVISOS_POR_GRUPO_COPY } from './copy';

/**
 * La carga de «Avisos por grupo» (09 · P6 · T8b · S4, S7, S20): el **esqueleto de T2a** con la forma
 * de esta pantalla.
 *
 * Tiene la forma de lo que va a llegar —vuelta, título, subtítulo y las filas de grupo con su
 * icono, su nombre y su resumen— para que nada salte al cargar. No reusa el esqueleto de la pantalla
 * del grupo (`GroupNotificationsSkeleton`) a propósito: aquél dibuja cinco interruptores, un selector
 * de antelación y un botón de guardar, que es la forma de *otra* pantalla.
 *
 * El anuncio lo hace esta pieza **una sola vez**, con un `role="status"` que no se ve (molde de T7f y
 * de `PersonasSkeleton`): los bloques son decorativos y ya vienen `aria-hidden` del componente de
 * esqueleto, así que un lector de pantalla no lee ocho cajas.
 */

/** Texto sólo para lectores de pantalla (mismo molde que `PersonasSkeleton` y T7f). */
const SOLO_LECTOR = {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
} as const;

function FilaDeGrupo() {
    return (
        <SkeletonRow className="py-2">
            <Skeleton width={38} height={38} radius={9999} />
            <View className="flex-1 gap-2">
                <Skeleton variant="title" width="55%" />
                <Skeleton width="75%" />
            </View>
        </SkeletonRow>
    );
}

export function AvisosPorGrupoSkeleton() {
    return (
        <View testID="avisos-grupos-loading" className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>{AVISOS_POR_GRUPO_COPY.loading}</Text>
            </View>

            {/* La misma columna centrada que la pantalla (y que T7f): en escritorio no se estira. */}
            <View className="w-full max-w-[560px] self-center">
                <Skeleton width={132} height={22} />
                <Skeleton className="mt-3" variant="subtitle" width="45%" height={30} />
                <Skeleton className="mt-2" width="85%" />

                <SkeletonCard className="mt-4">
                    <FilaDeGrupo />
                    <FilaDeGrupo />
                    <FilaDeGrupo />
                </SkeletonCard>

                <Skeleton className="mt-3" width="80%" />
            </View>
        </View>
    );
}

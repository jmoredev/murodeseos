import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';

/**
 * La carga de la pestaña «Personas» (S9: el esqueleto de T2a se conecta en cada tramo).
 *
 * Tiene **la forma de la pestaña** que va a llegar —cabecera, selector de dos posiciones, buscador
 * y filas de personas— para que la pantalla no salte al cargar, y sustituye a la rueda con
 * «Cargando grupos...» de antes. En escritorio reserva las dos columnas de D1 («Tus personas» a la
 * izquierda y «Tus grupos» a la derecha).
 *
 * El anuncio de carga lo hace esta pieza **una sola vez**, con un `role="status"` que no se ve; los
 * bloques son decorativos y ya vienen `aria-hidden` del componente de esqueleto.
 */

/** Texto sólo para lectores de pantalla (mismo molde que `MyListSkeleton`). */
const SOLO_LECTOR = {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
} as const;

function FilaDePersona() {
    return (
        <SkeletonRow className="py-2">
            <Skeleton variant="avatar" width={48} height={48} radius={9999} />
            <View className="flex-1 gap-2">
                <Skeleton variant="title" width="60%" />
                <Skeleton width="45%" />
            </View>
        </SkeletonRow>
    );
}

export function PersonasSkeleton({ isDesktop = false }: { isDesktop?: boolean }) {
    const lista = (
        <SkeletonCard>
            <FilaDePersona />
            <FilaDePersona />
            <FilaDePersona />
            <FilaDePersona />
        </SkeletonCard>
    );

    return (
        <View testID="personas-loading" className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>Cargando personas</Text>
            </View>

            {isDesktop ? (
                <View className="grid grid-cols-[1fr_340px] gap-6">
                    <View className="gap-4">
                        <Skeleton variant="subtitle" width="35%" height={26} />
                        <Skeleton className="mt-1" width="62%" />
                        <Skeleton className="mt-2" height={52} radius={14} />
                        {lista}
                    </View>
                    <View className="gap-4">
                        <Skeleton variant="subtitle" width="55%" height={26} />
                        <Skeleton className="mt-1" width="80%" />
                        {lista}
                    </View>
                </View>
            ) : (
                <>
                    <Skeleton variant="subtitle" width="35%" height={30} />
                    <Skeleton className="mt-2" width="62%" />
                    <Skeleton className="mt-3" height={56} radius={16} />
                    <Skeleton className="mt-2.5" height={52} radius={14} />
                    <View className="mt-3.5">{lista}</View>
                </>
            )}
        </View>
    );
}

import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';

/**
 * La carga del perfil (S11: «el esqueleto de T2a se conecta en la carga del perfil»).
 *
 * Tiene **la forma del índice** que va a llegar —tarjeta «Tú» y sus bloques de filas— para que la
 * pantalla no salte al cargar, y sustituye a la rueda con «Cargando…» de antes (12 · nota 1).
 *
 * El anuncio de carga lo hace esta pieza **una sola vez**, con un `role="status"` que no se ve; los
 * bloques son decorativos y ya vienen `aria-hidden` del componente de esqueleto. Un lector de
 * pantalla no debe leer catorce cajas.
 */

/** Texto sólo para lectores de pantalla (mismo molde que `components/BootScreen.tsx`). */
const SOLO_LECTOR = {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
} as const;

export function ProfileSkeleton() {
    return (
        <View testID="profile-loading" className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>Cargando tu perfil</Text>
            </View>

            <Skeleton variant="subtitle" width="40%" height={27} />
            <Skeleton className="mt-2" width="65%" />

            <SkeletonCard className="mt-4">
                <SkeletonRow>
                    <Skeleton variant="avatar" width={72} height={72} radius={9999} />
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="50%" />
                        <Skeleton width="80%" />
                        <Skeleton width="60%" />
                    </View>
                </SkeletonRow>
            </SkeletonCard>

            <Skeleton className="mt-3.5" width="45%" height={20} />
            <SkeletonCard className="mt-2">
                <SkeletonRow>
                    <Skeleton variant="tile" />
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="65%" />
                        <Skeleton width="50%" />
                    </View>
                </SkeletonRow>
            </SkeletonCard>
            <SkeletonCard className="mt-2">
                <SkeletonRow>
                    <Skeleton variant="tile" />
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="55%" />
                        <Skeleton width="40%" />
                    </View>
                </SkeletonRow>
            </SkeletonCard>

            <Skeleton className="mt-3.5" width="35%" height={20} />
            <SkeletonCard className="mt-2">
                <SkeletonRow>
                    <Skeleton variant="tile" />
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="60%" />
                    </View>
                </SkeletonRow>
            </SkeletonCard>
        </View>
    );
}

import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';
import { GROUP_PAGE_COPY } from './copy';

/**
 * La carga de la ficha de grupo (S18: «Reusar las palabras y el esqueleto de T6a»).
 *
 * Es el molde de `components/people/PersonasSkeleton.tsx` con **la forma de esta pantalla**:
 * vuelta, título con su meta, las dos acciones, el bloque de celebraciones y la lista de personas —
 * en móvil una lista de filas, en escritorio las dos columnas de D1 (personas a la izquierda y
 * celebraciones + invitación a la derecha)—, para que nada salte al llegar los datos.
 *
 * El anuncio de carga lo hace esta pieza **una sola vez**, con un `role="status"` que no se ve: los
 * bloques son decorativos y ya vienen `aria-hidden` del componente de esqueleto.
 */

/** Texto sólo para lectores de pantalla (mismo molde que `PersonasSkeleton`). */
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

function FilaDeCelebracion() {
    return (
        <SkeletonRow className="py-2">
            <View className="flex-1 gap-2">
                <Skeleton variant="title" width="55%" />
                <Skeleton width="35%" />
            </View>
        </SkeletonRow>
    );
}

export function GroupPageSkeleton({ isDesktop = false }: { isDesktop?: boolean }) {
    const personas = (
        <SkeletonCard>
            <FilaDePersona />
            <FilaDePersona />
            <FilaDePersona />
            <FilaDePersona />
        </SkeletonCard>
    );

    const celebraciones = (
        <SkeletonCard>
            <FilaDeCelebracion />
            <FilaDeCelebracion />
            <FilaDeCelebracion />
        </SkeletonCard>
    );

    return (
        <View testID="grupo-loading" className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>{GROUP_PAGE_COPY.loading}</Text>
            </View>

            <View className="w-full max-w-[1180px] self-center">
                {isDesktop ? (
                    <View className="grid grid-cols-[1fr_340px] gap-6">
                        <View className="gap-4">
                            <SkeletonCard>
                                <Skeleton variant="subtitle" width="40%" height={30} />
                                <Skeleton className="mt-2" width="55%" />
                                <Skeleton className="mt-4" width={190} height={48} radius={9999} />
                            </SkeletonCard>
                            <Skeleton variant="subtitle" width="30%" height={26} />
                            {personas}
                        </View>
                        <View className="gap-4">
                            <Skeleton variant="subtitle" width="65%" height={26} />
                            {celebraciones}
                            <SkeletonCard>
                                <Skeleton variant="subtitle" width="55%" height={24} />
                                <Skeleton className="mt-2" width="85%" />
                                <Skeleton className="mt-3" height={52} radius={14} />
                                <Skeleton className="mt-3" height={48} radius={9999} />
                                <Skeleton className="mt-2" height={48} radius={9999} />
                            </SkeletonCard>
                        </View>
                    </View>
                ) : (
                    <>
                        <Skeleton width={132} height={22} />
                        <Skeleton className="mt-3" variant="subtitle" width="45%" height={30} />
                        <Skeleton className="mt-2" width="60%" />
                        <View className="mt-3 flex-row gap-2.5">
                            <Skeleton className="flex-1" height={48} radius={9999} />
                            <Skeleton width={132} height={48} radius={9999} />
                        </View>
                        <Skeleton variant="subtitle" width="55%" height={26} />
                        <View className="mt-2.5">{celebraciones}</View>
                        <Skeleton className="mt-4" variant="subtitle" width="40%" height={26} />
                        <View className="mt-2.5">{personas}</View>
                    </>
                )}
            </View>
        </View>
    );
}

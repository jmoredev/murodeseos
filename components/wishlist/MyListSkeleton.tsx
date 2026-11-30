import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';

/**
 * La carga de Mi lista (S13: «el esqueleto de T2a se conecta en la carga de la lista»).
 *
 * Tiene **la forma de la lista** que va a llegar —cabecera, acción principal, orden y tarjetas— para
 * que la pantalla no salte al cargar, y sustituye a la rueda con «Cargando deseos…» de antes
 * (12 · nota 1). La forma es la del artboard 05: una columna en móvil y dos en escritorio, la misma
 * rejilla que la lista real.
 *
 * El anuncio de carga lo hace esta pieza **una sola vez**, con un `role="status"` que no se ve; los
 * bloques son decorativos y ya vienen `aria-hidden` del componente de esqueleto.
 */

/** Texto sólo para lectores de pantalla (mismo molde que `ProfileSkeleton`). */
const SOLO_LECTOR = {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
} as const;

export interface MyListSkeletonProps {
    /** En escritorio se reservan dos columnas de tarjetas, como la lista. */
    isDesktop?: boolean;
}

function TarjetaDeDeseo() {
    return (
        <SkeletonCard>
            <SkeletonRow>
                <Skeleton variant="tile" width={48} height={48} radius={12} />
                <View className="flex-1 gap-2">
                    <Skeleton width="55%" height={18} />
                    <Skeleton width="30%" height={16} />
                </View>
            </SkeletonRow>
            <Skeleton className="mt-2.5" width="85%" height={18} />
            <Skeleton className="mt-2" width="45%" height={16} />
            <SkeletonRow className="mt-2.5">
                <Skeleton height={44} radius={9999} width="45%" />
                <Skeleton height={44} radius={9999} width="45%" />
            </SkeletonRow>
        </SkeletonCard>
    );
}

export function MyListSkeleton({ isDesktop = false }: MyListSkeletonProps) {
    return (
        <View testID="wishlist-loading" className="flex-1 px-4 pb-20 pt-1">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>Cargando tu lista</Text>
            </View>

            <Skeleton variant="subtitle" width="35%" height={29} />
            <Skeleton className="mt-2" width="62%" />

            <Skeleton className="mt-3" height={52} radius={9999} />
            <Skeleton className="mt-2.5" height={54} radius={14} />

            <View className={`mt-3.5 ${isDesktop ? 'grid grid-cols-2 gap-3.5' : 'grid gap-3'}`}>
                <TarjetaDeDeseo />
                <TarjetaDeDeseo />
            </View>
        </View>
    );
}

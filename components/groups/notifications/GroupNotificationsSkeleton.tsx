import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';
import { NOTIFICATIONS_COPY } from './copy';

/**
 * La carga de la pantalla de avisos del grupo (04 · P3, T7f · S18: el esqueleto de T6a se reusa).
 *
 * Tiene **la forma de la pantalla** que va a llegar —vuelta, título, leyenda, cinco filas con su
 * interruptor, el selector de antelación, el botón y la nota— para que no salte al cargar. El
 * anuncio lo hace esta pieza **una sola vez** con un `role="status"` que no se ve: los bloques son
 * decorativos y ya vienen `aria-hidden` del componente de esqueleto, así que un lector de pantalla
 * no lee diez cajas.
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

function FilaDeAviso() {
    return (
        <SkeletonRow className="py-2">
            <View className="flex-1 gap-2">
                <Skeleton variant="title" width="65%" />
                <Skeleton width="80%" />
            </View>
            <Skeleton width={116} height={48} radius={9999} />
        </SkeletonRow>
    );
}

export function GroupNotificationsSkeleton() {
    return (
        <View testID="avisos-loading" className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>{NOTIFICATIONS_COPY.loading}</Text>
            </View>

            <View className="w-full max-w-[560px] self-center">
                <Skeleton width={132} height={22} />
                <Skeleton className="mt-3" variant="subtitle" width="32%" height={30} />
                <Skeleton className="mt-2" width="70%" />

                <SkeletonCard className="mt-4">
                    <FilaDeAviso />
                    <FilaDeAviso />
                    <FilaDeAviso />
                    <FilaDeAviso />
                    <FilaDeAviso />
                </SkeletonCard>

                <Skeleton className="mt-5" width={170} height={20} />
                <Skeleton className="mt-2" height={56} radius={14} />
                <Skeleton className="mt-4" height={56} radius={9999} />
                <Skeleton className="mt-3" width="85%" />
            </View>
        </View>
    );
}

import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';
import { AVISOS_COPY } from '@/lib/avisos/copy';

/**
 * La carga de la pestaña «Avisos» (S9: el esqueleto de T2a se conecta en cada tramo).
 *
 * Tiene **la forma de la pantalla** que va a llegar —cabecera, entrada a los ajustes y filas de
 * aviso— para que la pantalla no salte al cargar, y sustituye a la rueda con «Cargando
 * notificaciones...» de la campana. En escritorio reserva las dos columnas de D1 (el hilo a la
 * izquierda y las tarjetas de la derecha).
 *
 * El anuncio de carga lo hace esta pieza **una sola vez**, con un `role="status"` que no se ve; los
 * bloques son decorativos y ya vienen `aria-hidden` del componente de esqueleto.
 */

/** Texto sólo para lectores de pantalla (el mismo molde que `PersonasSkeleton`). */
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
        <SkeletonRow className="py-1.5">
            <Skeleton variant="avatar" width={42} height={42} radius={9999} />
            <View className="flex-1 gap-2">
                <Skeleton variant="title" width="75%" />
                <Skeleton width="45%" />
            </View>
        </SkeletonRow>
    );
}

export function AvisosSkeleton({ isDesktop = false }: { isDesktop?: boolean }) {
    const lista = (
        <SkeletonCard>
            <FilaDeAviso />
            <FilaDeAviso />
            <FilaDeAviso />
            <FilaDeAviso />
        </SkeletonCard>
    );

    return (
        <View testID="avisos-loading" className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>{AVISOS_COPY.loading}</Text>
            </View>

            {isDesktop ? (
                <View className="grid grid-cols-[1fr_340px] gap-6">
                    <View className="gap-4">
                        <Skeleton variant="subtitle" width="25%" height={30} />
                        <Skeleton className="mt-1" width="45%" />
                        {lista}
                    </View>
                    <View className="gap-4">
                        <Skeleton variant="hero" height={120} />
                        <Skeleton variant="hero" height={96} />
                    </View>
                </View>
            ) : (
                <>
                    <Skeleton variant="subtitle" width="30%" height={30} />
                    <Skeleton className="mt-1.5" width="55%" />
                    <Skeleton className="mt-2" width="45%" height={48} radius={9999} />
                    <Skeleton className="mt-3" height={52} radius={14} />
                    <View className="mt-3.5">{lista}</View>
                </>
            )}
        </View>
    );
}

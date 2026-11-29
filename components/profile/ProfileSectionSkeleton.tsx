import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';

/**
 * La carga de un apartado del perfil (S11: el esqueleto de T2a se conecta en la carga del perfil).
 *
 * Tiene **la forma del formulario que va a llegar** —un bloque de campos, una tarjeta y su botón—
 * para que la pantalla no salte al cargar. El anuncio lo hace esta pieza **una sola vez**, con un
 * `role="status"` que no se ve: los bloques son decorativos y ya vienen `aria-hidden` del
 * componente de esqueleto, así que un lector de pantalla no lee catorce cajas.
 */

/** Texto sólo para lectores de pantalla (mismo molde que `ProfileSkeleton` y `BootScreen`). */
const SOLO_LECTOR = {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
} as const;

export interface ProfileSectionSkeletonProps {
    /** Lo que se anuncia: «Cargando tus datos» / «Cargando tus tallas». */
    message: string;
    testID: string;
}

export function ProfileSectionSkeleton({ message, testID }: ProfileSectionSkeletonProps) {
    return (
        <View testID={testID} className="flex-1 px-4 pb-20 pt-4">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>{message}</Text>
            </View>

            <Skeleton variant="subtitle" width="30%" height={26} />
            <Skeleton className="mt-2" width="60%" />

            <SkeletonCard className="mt-4">
                <SkeletonRow>
                    <Skeleton variant="avatar" width={72} height={72} radius={9999} />
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="40%" />
                        <Skeleton height={56} radius={14} />
                    </View>
                </SkeletonRow>
            </SkeletonCard>

            <Skeleton className="mt-4" width="35%" height={20} />
            <SkeletonCard className="mt-2">
                <SkeletonRow>
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="30%" />
                        <Skeleton height={56} radius={14} />
                    </View>
                    <View className="flex-1 gap-2">
                        <Skeleton variant="title" width="30%" />
                        <Skeleton height={56} radius={14} />
                    </View>
                </SkeletonRow>
            </SkeletonCard>
        </View>
    );
}

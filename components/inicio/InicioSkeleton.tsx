import React from 'react';
import { Text, View } from 'react-native';
import { Skeleton, SkeletonCard, SkeletonRow } from '@/components/ui/Skeleton';

/**
 * La carga de Inicio (12 · P2 · S9, S26).
 *
 * La forma del artboard: hero, tira de personas, tarjeta de la lista y tarjeta de grupos. En
 * escritorio reserva las tres columnas. El anuncio de carga lo hace una sola vez el `role="status"`
 * con la frase exacta del artboard; los bloques son decorativos y ya vienen `aria-hidden`.
 */

const SOLO_LECTOR = {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    padding: 0,
    overflow: 'hidden',
} as const;

function PersonaHueco() {
    return (
        <View className="items-center gap-2">
            <Skeleton variant="avatar" width={48} height={48} radius={9999} />
            <Skeleton width={46} height={12} />
        </View>
    );
}

export function InicioSkeleton({ isDesktop = false }: { isDesktop?: boolean }) {
    const hero = <Skeleton variant="hero" height={isDesktop ? 260 : 186} />;
    const personas = (
        <View>
            <Skeleton variant="subtitle" width="38%" height={22} />
            <SkeletonRow className="mt-3 justify-between">
                <PersonaHueco />
                <PersonaHueco />
                <PersonaHueco />
                <PersonaHueco />
                <PersonaHueco />
            </SkeletonRow>
        </View>
    );
    const lista = (
        <SkeletonCard>
            <Skeleton variant="title" width="55%" />
            <SkeletonRow className="mt-3">
                <Skeleton variant="tile" width={44} height={44} radius={12} />
                <Skeleton variant="tile" width={44} height={44} radius={12} />
                <Skeleton variant="tile" width={44} height={44} radius={12} />
            </SkeletonRow>
            <Skeleton className="mt-3" height={44} radius={9999} />
        </SkeletonCard>
    );
    const grupos = (
        <SkeletonCard>
            <Skeleton variant="title" width="45%" />
            <SkeletonRow className="mt-3">
                <Skeleton variant="avatar" width={40} height={40} radius={12} />
                <View className="flex-1 gap-2">
                    <Skeleton width="65%" />
                    <Skeleton width="35%" />
                </View>
            </SkeletonRow>
            <SkeletonRow className="mt-1">
                <Skeleton variant="avatar" width={40} height={40} radius={12} />
                <View className="flex-1 gap-2">
                    <Skeleton width="50%" />
                    <Skeleton width="35%" />
                </View>
            </SkeletonRow>
        </SkeletonCard>
    );

    return (
        <View testID="inicio-loading" className="flex-1 px-4 pb-20 pt-2">
            <View role="status" aria-live="polite" style={SOLO_LECTOR}>
                <Text>Cargando tu inicio: la próxima celebración, tus personas y tu lista de deseos.</Text>
            </View>

            {isDesktop ? (
                <View className="grid grid-cols-3 gap-6">
                    <View className="gap-4">
                        {hero}
                        <Skeleton variant="subtitle" width="48%" height={22} />
                        <Skeleton width="70%" />
                    </View>
                    <View className="gap-4">
                        <Skeleton variant="subtitle" width="60%" height={22} />
                        <Skeleton width="45%" />
                        {lista}
                    </View>
                    <View className="gap-4">
                        {lista}
                        {grupos}
                    </View>
                </View>
            ) : (
                <>
                    {hero}
                    <View className="mt-4">{personas}</View>
                    <View className="mt-4">{lista}</View>
                    <View className="mt-4">{grupos}</View>
                </>
            )}
        </View>
    );
}

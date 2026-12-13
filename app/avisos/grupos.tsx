import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AvisosPorGrupoScreen } from '@/components/avisos-por-grupo/AvisosPorGrupoScreen';
import { AvisosPorGrupoSkeleton } from '@/components/avisos-por-grupo/AvisosPorGrupoSkeleton';
import { useAvisosPorGrupoRoute } from '@/components/avisos-por-grupo/useAvisosPorGrupoRoute';
import { NotificationSettingsLoadError } from '@/components/groups/notifications/NotificationSettingsLoadError';

/**
 * «Avisos por grupo» como pantalla propia: `/avisos/grupos` (09 · P6 y la tarjeta de D1 · T8b ·
 * S4, S7, S20, S21).
 *
 * Es la ruta nueva que pide S21: el índice que el artboard dibuja y desde el que se llega a los
 * avisos de cada grupo (`/groups/[id]/avisos`, T7f). No tiene `Stack.Screen` propio en
 * `app/_layout.tsx` — igual que `/groups/[id]/avisos` y el resto de rutas de este rediseño: el
 * `Stack` de la raíz sólo declara la portada y expo-router registra el fichero— así que esta pantalla
 * monta su propio `SafeAreaView`, su vuelta y sus estados.
 *
 * La ruta sólo resuelve la sesión y las direcciones; el esqueleto de T2a cubre la espera de la sesión
 * y, en cuanto llega, la pantalla carga sus datos y vuelve a enseñar el suyo mientras llegan (el
 * mismo patrón de T7f y de los apartados del perfil). El aviso de error es el de T7f, con sus
 * palabras, en las dos esperas.
 */
export default function AvisosPorGrupoPage() {
    const { userId, failed, retry, volver, abrirGrupo, abrirGrupos } = useAvisosPorGrupoRoute();

    return (
        <SafeAreaView className="flex-1 bg-surface" edges={['top', 'left', 'right']}>
            {failed ? (
                <NotificationSettingsLoadError onRetry={retry} />
            ) : userId ? (
                <AvisosPorGrupoScreen
                    userId={userId}
                    onBack={volver}
                    onOpenGroup={abrirGrupo}
                    onOpenGroups={abrirGrupos}
                />
            ) : (
                <AvisosPorGrupoSkeleton />
            )}
        </SafeAreaView>
    );
}

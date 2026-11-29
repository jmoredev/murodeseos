import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileDatosSection } from '@/components/profile/ProfileDatosSection';
import { ProfileSectionSkeleton } from '@/components/profile/ProfileSectionSkeleton';
import { useProfileRoute } from '@/components/profile/useProfileRoute';

/**
 * «Tus datos y fechas» (10 · P1) como pantalla propia: `/profile/datos`.
 *
 * La ruta sólo resuelve la sesión y la vuelta; el formulario, su guardado por apartado y sus
 * estados viven en `ProfileDatosSection`, que es **la misma pieza** que el panel de escritorio del
 * índice. Así el móvil y el escritorio no pueden separarse.
 *
 * El esqueleto de T2a cubre la espera de la sesión; en cuanto hay `userId`, la sección trae la fila
 * y vuelve a enseñar el suyo mientras llega.
 */
export default function ProfileDatosPage() {
    const { userId, volver } = useProfileRoute();

    return (
        <SafeAreaView className="flex-1 bg-surface" edges={['top', 'left', 'right']}>
            {userId ? (
                <ProfileDatosSection userId={userId} onBack={volver} />
            ) : (
                <ProfileSectionSkeleton
                    message="Cargando tus datos"
                    testID="profile-datos-loading"
                />
            )}
        </SafeAreaView>
    );
}

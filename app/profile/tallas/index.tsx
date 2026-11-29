import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ProfileSectionSkeleton } from '@/components/profile/ProfileSectionSkeleton';
import { ProfileTallasSection } from '@/components/profile/ProfileTallasSection';
import { useProfileRoute } from '@/components/profile/useProfileRoute';

/**
 * «Tallas y gustos» (10 · P2) como pantalla propia: `/profile/tallas`.
 *
 * La ruta sólo resuelve la sesión y la vuelta; el formulario, la lista corta con «Otra…» y sus
 * estados viven en `ProfileTallasSection`, que es **la misma pieza** que el panel de escritorio del
 * índice.
 */
export default function ProfileTallasPage() {
    const { userId, volver } = useProfileRoute();

    return (
        <SafeAreaView className="flex-1 bg-surface" edges={['top', 'left', 'right']}>
            {userId ? (
                <ProfileTallasSection userId={userId} onBack={volver} />
            ) : (
                <ProfileSectionSkeleton
                    message="Cargando tus tallas"
                    testID="profile-tallas-loading"
                />
            )}
        </SafeAreaView>
    );
}

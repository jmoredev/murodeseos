import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { GroupNotificationSettingsScreen } from '@/components/groups/notifications/GroupNotificationSettingsScreen';
import { GroupNotificationsSkeleton } from '@/components/groups/notifications/GroupNotificationsSkeleton';
import { NotificationSettingsLoadError } from '@/components/groups/notifications/NotificationSettingsLoadError';
import { useGroupNotificationsRoute } from '@/components/groups/notifications/useGroupNotificationsRoute';

/**
 * «Avisos de «Familia Martín»» como pantalla propia: `/groups/[id]/avisos` (04 · P3, T7f · S4, S7,
 * S18).
 *
 * Sustituye al modal `GroupNotificationSettingsModal` que abría el botón de la ficha del grupo: el
 * botón ahora **navega aquí**. La ruta sólo resuelve la sesión, el nombre del grupo y la vuelta; las
 * preferencias, la antelación, el guardado y sus estados viven en
 * `GroupNotificationSettingsScreen`.
 *
 * El esqueleto de T2a cubre la espera de la sesión y del nombre; en cuanto llegan, la pantalla trae
 * sus datos y vuelve a enseñar el suyo mientras llegan (el mismo patrón de las pantallas de
 * apartado del perfil). El `key` por grupo es deliberado: al cambiar de grupo la pantalla se
 * desmonta y no puede heredar las preferencias ni la elección del anterior.
 */
export default function GroupNotificationsPage() {
    const params = useLocalSearchParams();
    const groupId = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';
    const { state, failed, retry, volver } = useGroupNotificationsRoute(groupId);

    return (
        <SafeAreaView className="flex-1 bg-surface" edges={['top', 'left', 'right']}>
            {failed ? (
                <NotificationSettingsLoadError onRetry={retry} />
            ) : state ? (
                <GroupNotificationSettingsScreen
                    key={groupId}
                    userId={state.userId}
                    groupId={groupId}
                    groupName={state.groupName}
                    onBack={volver}
                />
            ) : (
                <GroupNotificationsSkeleton />
            )}
        </SafeAreaView>
    );
}

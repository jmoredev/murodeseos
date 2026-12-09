import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ResponsiveLayout } from '@/components/ResponsiveLayout';
import { useTourTarget } from '@/components/tour/TourTargetProvider';
import { GroupPageScreen } from '@/components/groups/page/GroupPageScreen';
import { useGroupPageRoute } from '@/components/groups/page/useGroupPageRoute';
import { signOut } from '@/lib/sign-out';
import { shareGroup } from '@/lib/group-utils';

/**
 * La ficha de grupo: `/groups/[id]` (artboard 04, T7b · S4, S7, S18).
 *
 * La ruta sólo resuelve la cuenta, la carga, la vuelta y las dos acciones que todavía no tienen
 * hoja; el dibujo y las palabras viven en `components/groups/page/`, y el modelo en
 * `lib/groups/group-page.ts`. Así la pantalla no consulta nada y las palabras se prueban sin
 * render.
 *
 * Las dos acciones de la cabecera, hoy:
 *
 * - **«Invitar a alguien»** comparte como siempre (`shareGroup`: enlace + código). La hoja común con
 *   la pestaña es T7e; el artboard (nota 4) pide justo eso: «desde aquí ya sabe el grupo».
 * - **«Opciones»** navega a los avisos del grupo (`/groups/[id]/avisos`, T7f), que por ahora es la
 *   única opción. La hoja «Opciones» es T7d. El nombre accesible del botón no cambia: es por donde
 *   los e2e llegan a los avisos.
 *
 * Con el grupo de ejemplo del tour las dos son inertes: ese grupo no existe en la base de datos, así
 * que no hay nada que compartir ni avisos que abrir (D5).
 */
export default function GroupPageRoute() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const groupId = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';

    const { view, userId, demo, retry, volver } = useGroupPageRoute(groupId);

    // Objetivo de la parada que enseña las personas del grupo (S18: sigue hasta T11), registrado
    // aquí y no en la pieza de pintado: es la ruta que el guion abre, y así el alta se da de baja al
    // desmontarse la pantalla entera. Es inerte cuando no hay tour montado.
    const objetivoParticipantes = useTourTarget('grupo-participantes');

    const invitar = useCallback(() => {
        if (demo || view.status !== 'ready') return;

        void shareGroup(view.data.name, view.data.code);
    }, [demo, view]);

    const abrirOpciones = useCallback(() => {
        if (demo || !groupId) return;

        router.push(`/groups/${groupId}/avisos` as never);
    }, [demo, groupId, router]);

    return (
        <ResponsiveLayout
            userId={userId}
            activeTab="groups"
            setActiveTab={(tab) => router.push(`/?tab=${tab}` as never)}
            onSignOut={signOut}
        >
            <GroupPageScreen
                view={view}
                onBack={volver}
                onRetry={retry}
                onInvite={invitar}
                onOptions={abrirOpciones}
                demo={demo}
                participantsTarget={objetivoParticipantes}
            />
        </ResponsiveLayout>
    );
}

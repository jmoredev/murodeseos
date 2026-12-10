import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ResponsiveLayout } from '@/components/ResponsiveLayout';
import { useTourTarget } from '@/components/tour/TourTargetProvider';
import { GroupPageScreen } from '@/components/groups/page/GroupPageScreen';
import { useGroupPageRoute } from '@/components/groups/page/useGroupPageRoute';
import { useGroupOptions } from '@/components/groups/options/useGroupOptions';
import { signOut } from '@/lib/sign-out';
import { shareGroup } from '@/lib/group-utils';

/**
 * La ficha de grupo: `/groups/[id]` (artboard 04, T7b · S4, S7, S18; «Opciones» desde T7d).
 *
 * La ruta sólo resuelve la cuenta, la carga, la vuelta y las dos acciones; el dibujo y las palabras
 * viven en `components/groups/page/`, el modelo en `lib/groups/group-page.ts` y la hoja «Opciones»
 * en `components/groups/options/`. Así la pantalla no consulta nada ni guarda el estado de la hoja.
 *
 * Las dos acciones de la cabecera, hoy:
 *
 * - **«Invitar a alguien»** comparte como siempre (`shareGroup`: enlace + código). La hoja común con
 *   la pestaña es T7e; el artboard (nota 4) pide justo eso: «desde aquí ya sabe el grupo».
 * - **«Opciones»** abre la hoja de 04 · P2 con el grupo cargado (T7d): avisos, cambiar el nombre,
 *   salir (12) y eliminar. Es la **misma** hoja que la fila de la pestaña Grupos, montada por el
 *   mismo gancho (S18: «En la ficha y en la pestaña»), así que no hay dos administraciones que se
 *   separen con el tiempo.
 *
 * Lo que la hoja devuelve: renombrar parchea el nombre en el modelo **sin recargar**; eliminar y
 * salir vuelven a «Personas» (`dismissTo('/?tab=groups')`), que es donde dejas de ver el grupo.
 * Con el grupo de ejemplo del tour las dos acciones son inertes: ese grupo no existe en la base de
 * datos, así que no hay nada que compartir ni opciones que abrir (D5).
 */
export default function GroupPageRoute() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const groupId = typeof params.id === 'string' ? params.id : Array.isArray(params.id) ? params.id[0] : '';

    const { view, userId, demo, retry, renombrar, volver } = useGroupPageRoute(groupId);

    // Objetivo de la parada que enseña las personas del grupo (S18: sigue hasta T11), registrado
    // aquí y no en la pieza de pintado: es la ruta que el guion abre, y así el alta se da de baja al
    // desmontarse la pantalla entera. Es inerte cuando no hay tour montado.
    const objetivoParticipantes = useTourTarget('grupo-participantes');

    const invitar = useCallback(() => {
        if (demo || view.status !== 'ready') return;

        void shareGroup(view.data.name, view.data.code);
    }, [demo, view]);

    /**
     * El mismo gancho que la pestaña. Renombrar parchea el nombre en el modelo; eliminar y salir
     * dejan la ficha (el grupo ya no es tuyo) y vuelven a «Personas».
     */
    const { open: abrirHojaDeOpciones, sheets: hojasDeOpciones } = useGroupOptions({
        userId,
        onRenamed: (_id, name) => renombrar(name),
        onDeleted: volver,
        onLeft: volver,
    });

    const abrirOpciones = useCallback(() => {
        if (demo || view.status !== 'ready') return;

        abrirHojaDeOpciones({
            id: view.data.id,
            name: view.data.name,
            code: view.data.code,
            isAdmin: view.data.isAdmin,
            adminCount: view.data.adminCount,
        });
    }, [demo, view, abrirHojaDeOpciones]);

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
            {hojasDeOpciones}
        </ResponsiveLayout>
    );
}

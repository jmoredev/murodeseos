import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ResponsiveLayout } from '@/components/ResponsiveLayout';
import { useTourTarget } from '@/components/tour/TourTargetProvider';
import { GroupPageScreen } from '@/components/groups/page/GroupPageScreen';
import { useGroupPageRoute } from '@/components/groups/page/useGroupPageRoute';
import { useGroupInvite } from '@/components/groups/invite/useGroupInvite';
import { useGroupOptions } from '@/components/groups/options/useGroupOptions';
import { signOut } from '@/lib/sign-out';

/**
 * La ficha de grupo: `/groups/[id]` (artboard 04, T7b · S4, S7, S18; «Opciones» desde T7d y la hoja
 * de invitación desde T7e).
 *
 * La ruta sólo resuelve la cuenta, la carga, la vuelta y las dos acciones; el dibujo y las palabras
 * viven en `components/groups/page/`, el modelo en `lib/groups/group-page.ts`, la hoja «Opciones»
 * en `components/groups/options/` y la hoja «Invita a alguien» en `components/groups/invite/`. Así
 * la pantalla no consulta nada ni guarda el estado de ninguna hoja.
 *
 * Las dos acciones de la cabecera, hoy:
 *
 * - **«Invitar a alguien»** abre la hoja común con la pestaña (T7e), con el grupo que ya sabe (04 ·
 *   nota 4: «no pregunta nada y abre directamente el enlace y el código»): «Copiar enlace» y
 *   «Copiar código» y, en el móvil donde se pueda, «Compartir…» con el compartir del sistema (L64).
 * - **«Opciones»** abre la hoja de 04 · P2 con el grupo cargado (T7d): avisos, cambiar el nombre,
 *   salir (12) y eliminar. Es la **misma** hoja que la fila de la pestaña Grupos, montada por el
 *   mismo gancho (S18: «En la ficha y en la pestaña»), así que no hay dos administraciones que se
 *   separen con el tiempo.
 *
 * Lo que las hojas devuelven: renombrar parchea el nombre en el modelo **sin recargar**; eliminar y
 * salir vuelven a «Personas» (`dismissTo('/?tab=groups')`), que es donde dejas de ver el grupo. Con
 * el grupo de ejemplo del tour las dos acciones son inertes: ese grupo no existe en la base de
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

    /**
     * La hoja «Invita a alguien», montada aquí y en la pestaña con el **mismo** gancho (T7e, S18:
     * «hoja común con la pestaña»). Se declara antes de `invitar` porque es lo que la acción abre:
     * el grupo ya está cargado, así que la hoja no pregunta nada (04 · nota 4).
     */
    const { open: abrirHojaDeInvitacion, sheets: hojasDeInvitacion } = useGroupInvite();

    const invitar = useCallback(() => {
        if (demo || view.status !== 'ready') return;

        abrirHojaDeInvitacion({ id: view.data.id, name: view.data.name, code: view.data.code });
    }, [demo, view, abrirHojaDeInvitacion]);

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
            {hojasDeInvitacion}
        </ResponsiveLayout>
    );
}

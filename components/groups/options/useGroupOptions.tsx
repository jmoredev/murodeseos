import React, { useCallback, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useToast } from '@/components/Toast';
import { deleteGroup, leaveGroup, updateGroupName } from '@/lib/group-utils';
import { GroupNotFoundError } from '@/lib/groups/errors';
import {
    GROUP_OPTIONS_COPY,
    canLeaveGroup,
    type GroupOptionId,
    type GroupOptionsTarget,
} from '@/lib/groups/group-options';
import { DeleteGroupSheet, LastAdminSheet, LeaveGroupSheet, RenameGroupSheet } from './GroupOptionsDialogs';
import { GroupOptionsSheet } from './GroupOptionsSheet';

// El contrato del gancho es el de la hoja, no el de su carpeta: quien la monta (la ficha, la
// pestaña) importa el tipo desde aquí y no tiene por qué saber en qué módulo puro vive.
export type { GroupOptionsTarget } from '@/lib/groups/group-options';

/**
 * El estado y las peticiones de la hoja «Opciones» de un grupo (04 · P2) y de las que abre —cambiar
 * el nombre, eliminar, salir (12) y la explicación del último administrador—, T7d · S4, S7, S18.
 *
 * Existe para que la ficha (`app/groups/[id]`) y la fila de la pestaña Grupos
 * (`components/GroupsTab.tsx`) no tengan **dos** copias de la misma administración (S18: «En la
 * ficha y en la pestaña»; L61: «La misma hoja «Opciones»»): un solo sitio que abre, pide y cuenta lo
 * que pasa. Quien lo monta sólo dice qué hacer después:
 *
 * - `onRenamed(id, name)`: el nombre nuevo, ya guardado, para que la pantalla lo pinte sin recargar
 *   (la pestaña parchea su fila; la ficha, su modelo).
 * - `onDeleted(id)` y `onLeft(id)`: el grupo ya no es tuyo. Las dos hacen lo mismo en la pestaña
 *   —quitarlo de la lista y a quien se quedara sin grupos—; la ficha vuelve a «Personas».
 *
 * Reglas que se cumplen aquí y no en cada pantalla:
 *
 * 1. **Una hoja a la vez**: abrir cualquier opción cierra la de «Opciones», así que no hay dos
 *    modales apilados ni dos «Salir del grupo» a los que apuntar.
 * 2. **El último administrador no sale y se le explica** (S18, L61): la fila está, y al tocarla se
 *    abre «No puedes salir de «…»» en vez de pedir la baja. La regla es `canLeaveGroup`, la misma
 *    que usa el modelo de la ficha.
 * 3. **Mientras la petición está en vuelo no se repite**: confirmar queda deshabilitado (y el
 *    manejador lo comprueba también por referencia, porque dos toques seguidos llegan antes de que
 *    React vuelva a pintar). Cerrar no se bloquea: quien decide qué hacer al cerrar es la pantalla.
 * 4. **El nombre se guarda recortado** (los espacios de los extremos no son un nombre) y un fallo no
 *    cambia nada: se dice con un brindis y la hoja sigue abierta para reintentar.
 * 5. **Los avisos navegan**: «Avisos de este grupo» lleva a `/groups/[id]/avisos` (04 · P3), que es
 *    la pantalla de T7f; la hoja no la pinta.
 */

type StepKind = 'options' | 'rename' | 'delete' | 'leave' | 'lastAdmin';

interface Step {
    kind: StepKind;
    target: GroupOptionsTarget;
}

export interface UseGroupOptionsArgs {
    /** Tu id: el de la fila de `group_members` que se borra al salir. */
    userId: string;
    onRenamed: (groupId: string, name: string) => void;
    onDeleted: (groupId: string) => void;
    onLeft: (groupId: string) => void;
}

export interface UseGroupOptionsResult {
    /** Abre la hoja para ese grupo (con tu papel dentro de él). */
    open: (target: GroupOptionsTarget) => void;
    /** Las hojas y su brindis, ya montadas: se pintan una sola vez. */
    sheets: React.ReactNode;
}

export function useGroupOptions({ userId, onRenamed, onDeleted, onLeft }: UseGroupOptionsArgs): UseGroupOptionsResult {
    const router = useRouter();
    const { showToast, ToastComponent } = useToast();

    const [step, setStep] = useState<Step | null>(null);
    const [busy, setBusy] = useState(false);
    const [draftName, setDraftName] = useState('');
    /** El cerrojo de verdad: dos toques antes del siguiente render no ven `busy`. */
    const enVuelo = useRef(false);

    // Abrir no toca el cerrojo: si una petición sigue en vuelo (la hoja se cerró sin esperarla),
    // la confirmación de la hoja nueva sigue bloqueada hasta que acabe (R3-INFLIGHT-RESET).
    const open = useCallback((target: GroupOptionsTarget) => {
        setDraftName(target.name);
        setStep({ kind: 'options', target });
    }, []);

    const close = useCallback(() => {
        setStep(null);
    }, []);

    /**
     * Al acabar una petición se cierra la hoja **de ese grupo**, sea la que la pidió o una que se
     * volvió a abrir para él; la de otro grupo abierta mientras tanto se queda (R2-001).
     */
    const cerrarDelGrupo = useCallback((groupId: string) => {
        setStep((actual) => (actual && actual.target.id === groupId ? null : actual));
    }, []);

    const select = useCallback(
        (id: GroupOptionId) => {
            if (!step) return;

            if (id === 'avisos') {
                setStep(null);
                router.push(`/groups/${step.target.id}/avisos` as never);
                return;
            }

            if (id === 'leave' && !canLeaveGroup(step.target)) {
                setStep({ kind: 'lastAdmin', target: step.target });
                return;
            }

            setStep({ kind: id, target: step.target });
        },
        [step, router],
    );

    const renombrar = useCallback(async () => {
        if (!step || step.kind !== 'rename' || enVuelo.current) return;

        const nombre = draftName.trim();
        if (!nombre) return;

        enVuelo.current = true;
        setBusy(true);

        try {
            await updateGroupName(step.target.id, nombre);
            cerrarDelGrupo(step.target.id);
            onRenamed(step.target.id, nombre);
        } catch (error) {
            console.error('Error renaming group:', error);
            if (error instanceof GroupNotFoundError) {
                // S19: no hay nada que renombrar; la hoja no puede hacer más.
                cerrarDelGrupo(step.target.id);
                showToast(GROUP_OPTIONS_COPY.groupGone, 'error');
            } else {
                showToast(GROUP_OPTIONS_COPY.renameFailed, 'error');
            }
        } finally {
            enVuelo.current = false;
            setBusy(false);
        }
    }, [step, draftName, onRenamed, showToast, cerrarDelGrupo]);

    const eliminar = useCallback(async () => {
        if (!step || step.kind !== 'delete' || enVuelo.current) return;

        const { id } = step.target;
        enVuelo.current = true;
        setBusy(true);

        try {
            await deleteGroup(id);
            cerrarDelGrupo(id);
            onDeleted(id);
        } catch (error) {
            console.error('Error deleting group:', error);
            if (error instanceof GroupNotFoundError) {
                cerrarDelGrupo(id);
                showToast(GROUP_OPTIONS_COPY.groupGone, 'error');
            } else {
                showToast(GROUP_OPTIONS_COPY.deleteFailed, 'error');
            }
        } finally {
            enVuelo.current = false;
            setBusy(false);
        }
    }, [step, onDeleted, showToast, cerrarDelGrupo]);

    const salir = useCallback(async () => {
        if (!step || step.kind !== 'leave' || enVuelo.current) return;

        const { id } = step.target;
        enVuelo.current = true;
        setBusy(true);

        try {
            await leaveGroup(id, userId);
            cerrarDelGrupo(id);
            onLeft(id);
        } catch (error) {
            console.error('Error leaving group:', error);
            showToast(GROUP_OPTIONS_COPY.leaveFailed, 'error');
        } finally {
            enVuelo.current = false;
            setBusy(false);
        }
    }, [step, userId, onLeft, showToast, cerrarDelGrupo]);

    const sheets = (
        <>
            {step ? (
                step.kind === 'options' ? (
                    <GroupOptionsSheet
                        visible
                        target={step.target}
                        onClose={close}
                        onSelect={select}
                    />
                ) : step.kind === 'rename' ? (
                    <RenameGroupSheet
                        visible
                        value={draftName}
                        busy={busy}
                        onChange={setDraftName}
                        onCancel={close}
                        onSubmit={() => void renombrar()}
                    />
                ) : step.kind === 'delete' ? (
                    <DeleteGroupSheet
                        visible
                        groupName={step.target.name}
                        busy={busy}
                        onCancel={close}
                        onConfirm={() => void eliminar()}
                    />
                ) : step.kind === 'leave' ? (
                    <LeaveGroupSheet
                        visible
                        groupName={step.target.name}
                        code={step.target.code}
                        busy={busy}
                        onCancel={close}
                        onConfirm={() => void salir()}
                    />
                ) : (
                    <LastAdminSheet visible groupName={step.target.name} onClose={close} />
                )
            ) : null}
            {ToastComponent}
        </>
    );

    return { open, sheets };
}

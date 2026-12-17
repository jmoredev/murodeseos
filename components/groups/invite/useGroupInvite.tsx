import React, { useCallback, useState } from 'react';
import { useToast } from '@/components/Toast';
import { InviteSheet, type GroupInvite } from './InviteSheet';

// El contrato de la hoja es el de su carpeta: quien la monta (la ficha, la pestaña) importa el tipo
// desde aquí y no tiene que saber en qué módulo vive el dibujo.
export type { GroupInvite } from './InviteSheet';

/**
 * El estado de la hoja «Invita a alguien» (04 · D y la pestaña, T7e · S4, S7, S18).
 *
 * Existe por la misma razón que `useGroupOptions` (T7d): la ficha (`app/groups/[id]`) y la pestaña
 * (`components/GroupsTab.tsx`) tienen **una sola** hoja de invitación detrás (S18: «hoja común con
 * la pestaña»), así que abrir, copiar y confirmar viven en un único sitio y no en dos copias que se
 * separan con el tiempo. Quien lo monta sólo dice **qué grupo** invita:
 *
 * - La **ficha** pasa el grupo que ya cargó (04 · nota 4: «desde aquí ya sabe el grupo»).
 * - La **pestaña** pasa el de la fila cuyo «Compartir grupo» se ha tocado, o el único que hay
 *   cuando «Invitar a alguien» sale del vacío.
 *
 * Reglas que se cumplen aquí y no en cada pantalla:
 *
 * 1. **Una hoja a la vez**: abrir otro grupo sustituye el contenido de la hoja, no apila una
 *    segunda; y la hoja se cierra sola al cerrarla, sin dejar estado que reabrir.
 * 2. **La confirmación no se pierde al cerrar**: el brindis vive en el gancho, no dentro de la
 *    hoja, así que cerrarla mientras se lee el aviso no lo borra.
 * 3. **Copiar no cierra la hoja**: los dos botones del artboard están a un toque el uno del otro.
 *
 * Con el grupo de ejemplo del tour no se monta nada: quien llama no abre la hoja (el código de un
 * grupo que no existe no sirve para entrar), la misma regla que la tarjeta de escritorio con
 * `demo`.
 */

export interface UseGroupInviteResult {
    /** Abre la hoja para ese grupo. */
    open: (target: GroupInvite) => void;
    /** La hoja y su brindis, ya montados: se pintan una sola vez. */
    sheets: React.ReactNode;
    /** El mismo brindis de las hojas, para quien copia el código antes de abrirla (Inicio, T10a). */
    notify: (message: string) => void;
}

export function useGroupInvite(): UseGroupInviteResult {
    const { showToast, ToastComponent } = useToast();
    const [target, setTarget] = useState<GroupInvite | null>(null);

    const open = useCallback((grupo: GroupInvite) => {
        setTarget(grupo);
    }, []);

    const close = useCallback(() => {
        setTarget(null);
    }, []);

    const sheets = (
        <>
            {target ? (
                <InviteSheet
                    visible
                    target={target}
                    onClose={close}
                    // Las dos confirmaciones —la copia y el fallo al compartir— son brindis (R2-001):
                    // el gancho es el único que tiene `ToastComponent`, así que las dos acaban aquí,
                    // pero llegan por canales distintos y la hoja no las puede confundir.
                    onCopied={showToast}
                    onShareFailed={showToast}
                />
            ) : null}
            {ToastComponent}
        </>
    );

    return { open, sheets, notify: showToast };
}

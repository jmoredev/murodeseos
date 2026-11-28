import { useCallback, useRef, useState } from 'react';
import {
    classifySaveError,
    saveProfileColumns,
    type ProfilePatch,
    type SaveErrorKind,
} from '@/lib/profile/section-save';

/**
 * El guardado de un apartado, con sus tres estados de pantalla (10 · P1/P2, nota 5): en reposo, con
 * el aviso honesto de que no se ha guardado, y en verde cuando sí.
 *
 * Es un `hook` y no copy en cada pantalla porque las dos —«Tus datos y fechas» y «Tallas y gustos»—
 * prometen el mismo comportamiento: un solo guardado en vuelo, sin escrituras dobles; el fallo se
 * clasifica para que la barra sepa si ofrecer «Reintentar»; y `onSaved` deja que el índice que tiene
 * al lado (el panel de escritorio) diga lo nuevo sin volver a leer.
 */

export interface UseProfileSectionSave {
    saving: boolean;
    /** `null` mientras no hay fallo; el tipo decide la copy de la barra. */
    saveError: SaveErrorKind | null;
    /** `true` sólo cuando la última escritura terminó bien. */
    saved: boolean;
    /** Guarda el patch; devuelve si se guardó. Con un patch vacío no escribe y da por guardado. */
    save: (patch: ProfilePatch) => Promise<boolean>;
    /** El usuario ha tocado el formulario: el verde deja de ser cierto. */
    touch: () => void;
}

export function useProfileSectionSave(
    userId: string,
    onSaved?: (patch: ProfilePatch) => void,
): UseProfileSectionSave {
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<SaveErrorKind | null>(null);
    const [saved, setSaved] = useState(false);
    /** Dos toques seguidos no pueden dejar dos escrituras compitiendo por el mismo campo. */
    const enVuelo = useRef(false);

    const save = useCallback(
        async (patch: ProfilePatch) => {
            if (enVuelo.current) return false;

            enVuelo.current = true;
            setSaving(true);
            setSaveError(null);

            try {
                await saveProfileColumns(userId, patch);

                setSaved(true);
                if (Object.keys(patch).length > 0) onSaved?.(patch);

                return true;
            } catch (err) {
                console.error('Error guardando el apartado del perfil:', err);
                setSaveError(classifySaveError(err));
                setSaved(false);

                return false;
            } finally {
                setSaving(false);
                enVuelo.current = false;
            }
        },
        [onSaved, userId],
    );

    const touch = useCallback(() => setSaved(false), []);

    return { saving, saveError, saved, save, touch };
}

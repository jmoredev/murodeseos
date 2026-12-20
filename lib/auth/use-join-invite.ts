import { useEffect, useState } from 'react';
import { getInvitePreview, type InvitePreview } from '@/lib/groups/invite-preview';
import { joinTargetFromNext } from './next';

/**
 * La vista previa de una invitación contenida en un `next` interno (T10b2).
 *
 * La usan acceso y alta para pintar la franja P6 encima del formulario. Si el `next` no es una
 * invitación válida no consulta nada; si el RPC falla o no encuentra el código devuelve un estado
 * que no pinta franja, y el `next` sigue llevando a `/groups/join` para que allí se explique.
 */
export type JoinInviteState =
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'ready'; preview: InvitePreview }
    | { status: 'missing' }
    | { status: 'error' };

type StoredState = { key: string; value: JoinInviteState };

export function useJoinInvitePreview(next: string | null): JoinInviteState {
    const target = joinTargetFromNext(next);
    const code = target?.code ?? null;
    const tag = target?.tag ?? null;
    const key = code ? `${code}|${tag ?? ''}` : null;
    const [stored, setStored] = useState<StoredState | null>(null);

    useEffect(() => {
        if (!code || !key) return undefined;

        let cancelled = false;

        getInvitePreview(code, tag)
            .then((preview) => {
                if (cancelled) return;
                setStored({
                    key,
                    value: preview ? { status: 'ready', preview } : { status: 'missing' },
                });
            })
            .catch((err) => {
                if (cancelled) return;
                console.error('No se pudo leer la vista previa de la invitación:', err);
                setStored({ key, value: { status: 'error' } });
            });

        return () => {
            cancelled = true;
        };
    }, [code, tag, key]);

    if (!key) return { status: 'idle' };
    if (!stored || stored.key !== key) return { status: 'loading' };
    return stored.value;
}

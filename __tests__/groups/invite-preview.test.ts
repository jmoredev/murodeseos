import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import { getInvitePreview } from '@/lib/groups/invite-preview';

/**
 * La vista previa de una invitación (T10b2 · S26): llama al RPC de T10b1 con el código y la
 * etiqueta, devuelve los dos nombres o `null` si el código no existe, y deja escapar un fallo de
 * red para que la pantalla pueda ofrecer «Volver a intentarlo» sin disfrazarlo de código inexistente.
 */
const rpc = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    (supabase as any).rpc = rpc;
});

describe('getInvitePreview', () => {
    it('devuelve el nombre del grupo y el del invitador', async () => {
        rpc.mockResolvedValue({
            data: [{ group_name: 'Familia Martín', inviter_name: 'Lucía' }],
            error: null,
        });

        await expect(getInvitePreview('K7P2QX', 'etiqueta')).resolves.toEqual({
            groupName: 'Familia Martín',
            inviterName: 'Lucía',
        });
        expect(rpc).toHaveBeenCalledWith('get_group_invite_preview', {
            p_code: 'K7P2QX',
            p_tag: 'etiqueta',
        });
    });

    it('devuelve inviterName null cuando el RPC no conoce al invitador y pasa p_tag null sin etiqueta', async () => {
        rpc.mockResolvedValue({
            data: [{ group_name: 'Familia Martín', inviter_name: null }],
            error: null,
        });

        await expect(getInvitePreview('K7P2QX')).resolves.toEqual({
            groupName: 'Familia Martín',
            inviterName: null,
        });
        expect(rpc).toHaveBeenCalledWith('get_group_invite_preview', {
            p_code: 'K7P2QX',
            p_tag: null,
        });
    });

    it('devuelve null cuando el código no existe (cero filas)', async () => {
        rpc.mockResolvedValue({ data: [], error: null });
        await expect(getInvitePreview('NOEXIS')).resolves.toBeNull();

        rpc.mockResolvedValue({ data: null, error: null });
        await expect(getInvitePreview('NOEXIS')).resolves.toBeNull();
    });

    it('lanza el fallo del RPC y también un fallo de red', async () => {
        rpc.mockResolvedValue({ data: null, error: { message: 'sin conexión' } });
        await expect(getInvitePreview('K7P2QX')).rejects.toThrow('sin conexión');

        rpc.mockRejectedValue(new TypeError('Failed to fetch'));
        await expect(getInvitePreview('K7P2QX')).rejects.toThrow('Failed to fetch');
    });
});

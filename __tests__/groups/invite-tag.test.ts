import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import { buildInviteLink } from '@/lib/groups/invite-link';
import { readInviteTag } from '@/lib/groups/invite-tag';

/**
 * El enlace de invitación lleva `de=<invite_tag>` de la membresía de quien comparte (L117): la
 * etiqueta aleatoria que cada miembro lee de su propia fila. Si la etiqueta no se puede leer, el
 * enlace sale sin `de` y compartir nunca se bloquea.
 */
function mockMembresia(resultado: { data: unknown; error: unknown }) {
    const maybeSingle = vi.fn().mockResolvedValue(resultado);
    const segundoEq = vi.fn(() => ({ maybeSingle }));
    const primerEq = vi.fn(() => ({ eq: segundoEq }));
    const select = vi.fn(() => ({ eq: primerEq }));

    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ select });
    return { select, primerEq, segundoEq, maybeSingle };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('buildInviteLink', () => {
    it('añade de cuando hay etiqueta y lo omite cuando falta', () => {
        expect(buildInviteLink('K7P2QX', 'etiqueta123')).toContain(
            '/groups/join?code=K7P2QX&de=etiqueta123',
        );
        expect(buildInviteLink('K7P2QX')).toContain('/groups/join?code=K7P2QX');
        expect(buildInviteLink('K7P2QX', null)).not.toContain('&de=');
        expect(buildInviteLink('K7P2QX', '')).not.toContain('&de=');
    });
});

describe('readInviteTag', () => {
    it('lee la etiqueta de la fila propia en group_members', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: { id: 'yo' } },
            error: null,
        } as never);
        const cadena = mockMembresia({ data: { invite_tag: 'etiqueta123' }, error: null });

        await expect(readInviteTag('K7P2QX')).resolves.toBe('etiqueta123');
        expect(supabase.from).toHaveBeenCalledWith('group_members');
        expect(cadena.select).toHaveBeenCalledWith('invite_tag');
        expect(cadena.primerEq).toHaveBeenCalledWith('group_id', 'K7P2QX');
        expect(cadena.segundoEq).toHaveBeenCalledWith('user_id', 'yo');
    });

    it('devuelve null sin sesión, sin fila o con error, sin lanzar', async () => {
        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: null },
            error: null,
        } as never);
        await expect(readInviteTag('K7P2QX')).resolves.toBeNull();

        vi.mocked(supabase.auth.getUser).mockResolvedValue({
            data: { user: { id: 'yo' } },
            error: null,
        } as never);
        mockMembresia({ data: null, error: null });
        await expect(readInviteTag('K7P2QX')).resolves.toBeNull();

        mockMembresia({ data: { invite_tag: 'etiqueta' }, error: { message: 'sin permiso' } });
        await expect(readInviteTag('K7P2QX')).resolves.toBeNull();

        vi.mocked(supabase.auth.getUser).mockRejectedValue(new Error('red caída'));
        await expect(readInviteTag('K7P2QX')).resolves.toBeNull();
    });
});

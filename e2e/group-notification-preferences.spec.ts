import { test, expect } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { supabaseAdmin } from './supabase-admin';

/**
 * Preferencias de aviso por grupo y por usuario.
 *
 * Recorre la interfaz real: desde la ficha del grupo, el botón de avisos abre la **pantalla**
 * `/groups/[id]/avisos` (04 · P3, T7f · S18), donde se desactiva un aviso, se guarda con su único
 * «Guardar cambios» y se comprueba que la preferencia se guarda y que la base deja de insertar ese
 * aviso. Al reactivarlo, vuelve a llegar. El filtrado vive en un trigger `BEFORE INSERT` sobre
 * `notifications`, así que se comprueba de punta a punta contra la API real.
 *
 * El grupo es propio de la prueba para no tocar los del seed.
 */

async function getUserIdByEmail(email: string) {
    const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ page: 0, perPage: 100 });
    const user = users?.find((u) => u.email === email);
    if (!user?.id) throw new Error(`No se encontró userId para ${email}`);
    return user.id;
}

test.describe('Notificaciones configurables por grupo', () => {
    const groupId = `NTP${Date.now()}`;
    let memberId = ''; // usuario E2E, autenticado por auth.setup.ts
    let actorId = ''; // otro miembro que provoca el aviso

    async function reservedPreferenceEnabled(): Promise<boolean | undefined> {
        const { data } = await supabaseAdmin
            .from('group_notification_preferences')
            .select('enabled')
            .eq('user_id', memberId)
            .eq('group_id', groupId)
            .eq('notification_type', 'wish_reserved')
            .maybeSingle();
        return data?.enabled;
    }

    async function insertReservedNotice() {
        const { error } = await supabaseAdmin.from('notifications').insert({
            user_id: memberId,
            actor_id: actorId,
            group_id: groupId,
            type: 'wish_reserved',
        });
        if (error) throw new Error(`No se pudo insertar el aviso de prueba: ${error.message}`);
    }

    async function reservedNotices(): Promise<number> {
        const { data } = await supabaseAdmin
            .from('notifications')
            .select('id')
            .eq('user_id', memberId)
            .eq('group_id', groupId)
            .eq('type', 'wish_reserved');
        return data?.length ?? 0;
    }

    test.beforeAll(async () => {
        memberId = await getUserIdByEmail(E2E_CONFIG.user.email);
        actorId = await getUserIdByEmail(E2E_CONFIG.secondaryUser.email);

        const { error: groupError } = await supabaseAdmin.from('groups').insert({
            id: groupId,
            name: `Grupo prefs ${groupId}`,
            icon: '🔔',
            creator_id: memberId,
        });
        if (groupError) throw new Error(`No se pudo crear el grupo de la prueba: ${groupError.message}`);

        const { error: membersError } = await supabaseAdmin.from('group_members').insert([
            { group_id: groupId, user_id: memberId, role: 'admin' },
            { group_id: groupId, user_id: actorId, role: 'member' },
        ]);
        if (membersError) throw new Error(`No se pudieron crear los miembros: ${membersError.message}`);
    });

    test.afterAll(async () => {
        await supabaseAdmin.from('notifications').delete().eq('group_id', groupId);
        await supabaseAdmin.from('group_notification_preferences').delete().eq('group_id', groupId);
        await supabaseAdmin.from('group_members').delete().eq('group_id', groupId);
        await supabaseAdmin.from('groups').delete().eq('id', groupId);
    });

    test('desactiva un aviso, deja de llegar, y al reactivarlo vuelve', async ({ page }) => {
        await page.goto(`/groups/${groupId}`);
        await expect(page).toHaveURL(new RegExp(`/groups/${groupId}`));

        // La ficha ya no lleva directa a los avisos: el ⋮ abre la hoja «Opciones» (T7d) y su
        // primera fila navega a la pantalla de avisos del grupo (T7f).
        await page.getByLabel(/^Opciones del grupo /).click();
        await page.getByLabel('Avisos de este grupo').click();
        await expect(page).toHaveURL(new RegExp(`/groups/${groupId}/avisos`));
        await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible();

        const avisoReserva = page.getByRole('switch', { name: 'Alguien reserva un regalo' });

        // Por defecto está activado.
        await expect(avisoReserva).toBeChecked();
        await avisoReserva.click();
        await expect(avisoReserva).not.toBeChecked();

        // Nada se guarda hasta pulsar el único botón de la pantalla.
        await expect.poll(reservedPreferenceEnabled).toBe(undefined);
        await page.getByRole('button', { name: 'Guardar cambios' }).click();
        await expect(page.getByText('Cambios guardados')).toBeVisible();
        await expect.poll(reservedPreferenceEnabled).toBe(false);

        // Con el aviso desactivado, la base no inserta la fila.
        await insertReservedNotice();
        await expect.poll(reservedNotices).toBe(0);

        // Recargar la pantalla: la preferencia persiste.
        await page.reload();
        await expect(page.getByRole('switch', { name: 'Alguien reserva un regalo' })).not.toBeChecked();

        // Reactivar: el aviso vuelve a llegar.
        await page.getByRole('switch', { name: 'Alguien reserva un regalo' }).click();
        await page.getByRole('button', { name: 'Guardar cambios' }).click();
        await expect.poll(reservedPreferenceEnabled).toBe(true);

        await insertReservedNotice();
        await expect.poll(reservedNotices).toBe(1);

        // La vuelta de la pantalla lleva a la ficha del grupo.
        await page.getByLabel(`Grupo prefs ${groupId}`).click();
        await expect(page).toHaveURL(new RegExp(`/groups/${groupId}$`));
    });
});

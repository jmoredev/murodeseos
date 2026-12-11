import { test, expect } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { supabaseAdmin } from './supabase-admin';

/**
 * «Avisos por grupo», el índice `/avisos/grupos` (09 · P6 y la tarjeta de D1 · T8b · S4, S7, S20,
 * S21).
 *
 * Lo que se comprueba de punta a punta, contra la API real:
 *
 * - La ruta nueva existe y enseña **una fila por grupo tuyo** con el nombre del grupo y **el resumen
 *   de tus ajustes en él**: el grupo de la prueba tiene los tres avisos de deseos apagados y una
 *   antelación de 7 días guardada, así que la fila dice «Sin avisos de deseos · avisa 7 días antes»
 *   (P6) o «Sin avisos de deseos · 7 días antes» (D1): la prueba acepta las dos porque el verbo
 *   cambia con el ancho de la ventana.
 * - Cada fila abre los avisos de ese grupo (`/groups/[id]/avisos`, T7f) y su vuelta regresa aquí.
 * - **No hay interruptor de dispositivo** (S20/S21: «Avisos en este móvil» no entra en T8).
 *
 * El grupo y sus ajustes los prepara la prueba con la clave de servicio, así que no dependen del
 * seed ni de los grupos de otras pruebas. El vacío y el error no se recorren aquí: son estados de
 * unidad (`__tests__/avisos-por-grupo/screen.test.tsx`) y montarlos exigiría dejar a la persona E2E
 * sin ningún grupo, que es justo lo que usan los demás specs.
 */

async function getUserIdByEmail(email: string) {
    const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ page: 0, perPage: 100 });
    const user = users?.find((item) => item.email === email);
    if (!user?.id) throw new Error(`No se encontró userId para ${email}`);
    return user.id;
}

test.describe('Avisos por grupo', () => {
    const groupId = `APG${Date.now()}`;
    const groupName = `Avisos del grupo ${groupId}`;
    let memberId = ''; // usuario E2E, autenticado por auth.setup.ts

    test.beforeAll(async () => {
        memberId = await getUserIdByEmail(E2E_CONFIG.user.email);

        const { error: groupError } = await supabaseAdmin.from('groups').insert({
            id: groupId,
            name: groupName,
            icon: '🔔',
            creator_id: memberId,
        });
        if (groupError) throw new Error(`No se pudo crear el grupo de la prueba: ${groupError.message}`);

        const { error: memberError } = await supabaseAdmin
            .from('group_members')
            .insert({ group_id: groupId, user_id: memberId, role: 'admin' });
        if (memberError) throw new Error(`No se pudo crear el miembro: ${memberError.message}`);

        // Los tres avisos de deseos apagados: la fila tiene que resumirlo en una frase.
        const { error: preferencesError } = await supabaseAdmin.from('group_notification_preferences').insert(
            ['wish_reserved', 'wish_added', 'wish_deleted_by_owner'].map((notification_type) => ({
                group_id: groupId,
                user_id: memberId,
                notification_type,
                enabled: false,
            })),
        );
        if (preferencesError) throw new Error(`No se pudieron crear las preferencias: ${preferencesError.message}`);

        const { error: leadDaysError } = await supabaseAdmin.from('group_reminder_settings').insert({
            group_id: groupId,
            user_id: memberId,
            lead_days: 7,
        });
        if (leadDaysError) throw new Error(`No se pudo guardar la antelación: ${leadDaysError.message}`);
    });

    test.afterAll(async () => {
        await supabaseAdmin.from('group_notification_preferences').delete().eq('group_id', groupId);
        await supabaseAdmin.from('group_reminder_settings').delete().eq('group_id', groupId);
        await supabaseAdmin.from('group_members').delete().eq('group_id', groupId);
        await supabaseAdmin.from('groups').delete().eq('id', groupId);
    });

    test('resume tus ajustes de cada grupo y abre los avisos de ese grupo', async ({ page }) => {
        await page.goto('/avisos/grupos');

        await expect(page.getByRole('heading', { name: 'Avisos por grupo' })).toBeVisible({ timeout: 20000 });
        await expect(
            page.getByText('Cada grupo se ajusta por separado y solo cambia lo que te llega a ti.'),
        ).toBeVisible();

        const fila = page.locator(`[data-testid="avisos-grupo-${groupId}"]`);
        await expect(fila, 'El índice no ha pintado el grupo de la prueba.').toBeVisible({ timeout: 20000 });
        await expect(fila).toContainText(groupName);
        // P6 («avisa 7 días antes») y D1 («7 días antes») según el ancho de la ventana.
        await expect(fila).toContainText(/Sin avisos de deseos · (avisa )?7 días antes/);

        // El interruptor del dispositivo no entra en T8 (S20/S21).
        await expect(page.getByText(/^Avisos en este (móvil|ordenador)$/)).toHaveCount(0);

        // El pie de la lista, con la promesa de lo que hace tocar una fila.
        await expect(
            page.getByText('Toca un grupo para elegir qué avisos te llegan y con cuánta antelación.'),
        ).toBeVisible();

        // Cada fila abre los avisos de ese grupo (T7f)…
        await fila.click();
        await expect(page).toHaveURL(new RegExp(`/groups/${groupId}/avisos`));
        await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible({ timeout: 20000 });

        // …y la vuelta de T7f regresa al índice. La vuelta es el enlace de T7f, que lleva el
        // **nombre del grupo** por etiqueta (`AuthBackLink` en
        // `GroupNotificationSettingsScreen`): se busca por su `testID` y se comprueba la etiqueta
        // aparte, porque la pantalla del índice sigue montada debajo en la pila del router y su
        // fila se llama igual —`getByLabel(groupName)` casa con las dos y rompe en modo estricto.
        const volver = page.getByTestId('avisos-back');
        await expect(volver).toHaveAccessibleName(groupName);
        await volver.click();
        await expect(page).toHaveURL(/\/avisos\/grupos/);
    });
});

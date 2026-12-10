import { test, expect } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { supabaseAdmin } from './supabase-admin';
import { CAMPO_TITULO_DEL_DESEO, abrirFormularioDeDeseo } from './helpers/nuevo-deseo';

test.describe('Funcionalidad "Ya lo tengo"', () => {

    test.beforeEach(async ({ page }) => {
        // Asegurarnos de estar en la pestaña de deseos
        await page.goto('/?tab=wishlist');
        await page.waitForLoadState('networkidle');
    });

    // Referencias de limpieza del deseo sembrado para el amigo en el
    // segundo test, para poder eliminarlo y no dejar filas residuales.
    let friendWishIdToCleanup: string | null = null;
    let friendWishTitleToCleanup: string | null = null;

    test.afterEach(async () => {
        if (friendWishIdToCleanup) {
            await supabaseAdmin.from('wishlist_items').delete().eq('id', friendWishIdToCleanup);
        } else if (friendWishTitleToCleanup) {
            await supabaseAdmin.from('wishlist_items').delete().eq('title', friendWishTitleToCleanup);
        }
        friendWishIdToCleanup = null;
        friendWishTitleToCleanup = null;
    });

    test('debe permitir borrar un deseo rápidamente con el botón "Ya lo tengo"', async ({ page }) => {
        // 1. Crear un deseo de prueba
        const testTitle = `Deseo de prueba ${Date.now()}`;
        // El «+» pasa por la pantalla del enlace: el helper elige «No tengo enlace» y abre el formulario.
        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(testTitle);

        // Interceptar respuesta para confirmar creación
        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            (r.status() === 200 || r.status() === 201)
        );
        // Sin `force`: un click forzado competía con la animación de entrada
        // del modal móvil (slide de 250 ms) y pulsaba fuera del viewport.
        // El click por etiqueta de accesibilidad espera la estabilidad sola.
        await page.getByLabel('Guardar deseo').click();
        await responsePromise;

        // 2. Verificar que el deseo aparece y tiene el botón "Ya lo tengo"
        const createdTitle = page.getByText(testTitle, { exact: true }).first();
        await expect(createdTitle).toBeVisible({ timeout: 15000 });

        // 3. Hacer clic en el botón "✓ Ya lo tengo" de la MISMA tarjeta que contiene `testTitle`
        const card = page
            .locator('[data-testid^="wishlist-card-"]')
            .filter({ hasText: testTitle })
            .first();
        const quickDeleteBtn = card.getByText(/Ya lo tengo/i).first();
        await expect(quickDeleteBtn).toBeVisible();
        await quickDeleteBtn.evaluate((el) => (el as HTMLElement).click());

        const confirmBtn = page.getByText('Borrar', { exact: true }).first();
        await expect(confirmBtn).toBeVisible({ timeout: 5000 });
        await confirmBtn.evaluate((el) => (el as HTMLElement).click());

        // 4. Verificar que desaparece
        await expect(createdTitle).not.toBeVisible({ timeout: 15000 });
    });

    test('no debe mostrar el botón "Ya lo tengo" en la lista de un amigo', async ({ page }) => {
        // Asegurar que el amigo tenga al menos un deseo, para que exista el botón "Reservar".
        const friendEmail = E2E_CONFIG.secondaryUser.email;
        const friendName = E2E_CONFIG.secondaryUser.displayName;

        const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ page: 0, perPage: 100 });
        const friendUser = users?.find(u => u.email === friendEmail);
        if (!friendUser?.id) throw new Error(`No se encontró el userId del amigo (${friendEmail})`);

        const seededFriendWishTitle = `Friend Wish ${Date.now()}`;
        const { data: insertedRow, error: insertError } = await supabaseAdmin
            .from('wishlist_items')
            .insert({
                user_id: friendUser.id,
                title: seededFriendWishTitle,
                price_numeric: E2E_CONFIG.wishlistItems[0].price,
                currency: 'EUR',
                image_url: null,
                links: [],
                notes: '',
                priority: E2E_CONFIG.wishlistItems[2].priority,
            })
            .select('id, title')
            .single();

        if (insertError) throw new Error(`Error insertando wishlist para el amigo: ${insertError.message}`);
        friendWishTitleToCleanup = insertedRow!.title;
        friendWishIdToCleanup = insertedRow!.id;

        // Ir a la lista de un amigo (Juan Pérez por ejemplo)
        // Se navega directo a la página del grupo (patrón ya establecido en
        // e2e/wishlist-visibility.spec.ts): desde '/?tab=groups',
        // `page.getByText(friendName).first()` puede resolver a un nodo no visible.
        const groupId = E2E_CONFIG.group.id;
        await page.goto(`/groups/${groupId}`);
        await expect(page).toHaveURL(new RegExp(`/groups/${groupId}`));
        // T7b: la fila de la persona es un enlace con nombre propio. El nombre suelto ya no basta:
        // en la ficha nueva también aparece en «Próximas celebraciones», que no navega. La etiqueta
        // va **exacta** para que no case por subcadena con otra persona de nombre más largo.
        await page.getByLabel(`Ver la lista de ${friendName}`, { exact: true }).click();

        // Verificar que estamos en la lista del amigo
        await expect(page.getByText(`Lista de ${friendName}`)).toBeVisible({ timeout: 15000 });

        // El botón "Ya lo tengo" NO debería estar para ningún deseo del amigo
        await expect(page.getByText(/Ya lo tengo/i)).not.toBeVisible();
        await expect(page.getByText('Reservar', { exact: true }).first()).toBeVisible({ timeout: 10000 });
    });
});

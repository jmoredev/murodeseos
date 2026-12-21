import { test, expect } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { LAST_SEEN_UPDATE_ID_KEY, getLatestUpdate } from '../lib/updates'
import { supabaseAdmin } from './supabase-admin';
import { CAMPO_TITULO_DEL_DESEO, abrirFormularioDeDeseo } from './helpers/nuevo-deseo';

test.describe('Visibilidad de Deseos por Grupo', () => {
    // El usuario E2E ya está logueado por auth.setup.ts

    test('debe ocultar deseos excluidos de grupos específicos', async ({ page }) => {
        const publicTitle = `Regalo Público ${Date.now()}`;
        const secretTitle = `Regalo Secreto ${Date.now()}`;

        // 1. Usuario E2E crea regalos (T10a: la portada aterriza en Inicio; la lista se pide con su `?tab=`)
        await page.goto('/?tab=wishlist');
        await expect(page).toHaveURL(/tab=wishlist/);

        // Crear Regalo Público
        // El «+» pasa primero por la pantalla del enlace; el helper elige «No tengo enlace».
        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(publicTitle);
        const saveBtn1 = page.getByRole('button', { name: 'Guardar deseo' });
        await saveBtn1.evaluate((el) => (el as HTMLElement).click());
        await expect(page.locator(`text=${publicTitle}`)).toBeVisible();

        // Crear Regalo Secreto (Excluido de E2E Test Group)
        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(secretTitle);

        // La visibilidad son los radios del artboard (S12) en todas las plataformas: «Solo
        // algunos grupos» abre la lista de grupos, y cada uno dice «Lo verá» o «No lo verá».
        await page.getByRole('radio', { name: 'Solo algunos grupos' }).click();
        const verGrupo = page.getByRole('checkbox', { name: new RegExp(E2E_CONFIG.group.name) });
        await expect(verGrupo).toBeVisible({ timeout: 10000 });
        await expect(verGrupo).toHaveAttribute('aria-checked', 'true');
        await verGrupo.click();
        await expect(verGrupo).toHaveAttribute('aria-checked', 'false');

        const saveBtn2 = page.getByRole('button', { name: 'Guardar deseo' });
        await saveBtn2.evaluate((el) => (el as HTMLElement).click());
        await expect(page.locator(`text=${secretTitle}`)).toBeVisible();

        // 2. Logout del usuario E2E y Login como Juan Pérez
        await page.context().clearCookies();
        const latestUpdate = getLatestUpdate();
        await page.evaluate(({ key, id }) => {
            localStorage.clear();
            sessionStorage.clear();
            // Evitar que aparezca el modal de novedades: se marca la entrada actual como vista.
            // Se guarda el `id` de la entrada, no la versión de la app.
            if (id) localStorage.setItem(key, id);
        }, { key: LAST_SEEN_UPDATE_ID_KEY, id: latestUpdate?.id ?? null });

        await page.goto('/login');
        const emailInput = page.getByTestId('email-input');
        const passwordInput = page.getByTestId('password-input');

        await expect(emailInput).toBeVisible();
        await expect(passwordInput).toBeVisible();

        // Mobile Safari puede perder el valor en inputs justo antes del submit.
        // Reintentamos con tecleo secuencial si el valor no queda persistido.
        const fillRobustly = async (input: any, value: string) => {
            await expect(input).toBeEditable();
            await input.fill('');
            await input.fill(value);
            if (await input.inputValue() !== value) {
                await input.fill('');
                await input.pressSequentially(value, { delay: 60 });
            }
            if (await input.inputValue() !== value) {
                await input.evaluate((el: Element, v: string) => {
                    const inputEl = el as HTMLInputElement;
                    inputEl.value = v;
                    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
                    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
                }, value);
            }
            await expect(input).toHaveValue(value);
        };

        const loginAsSecondaryUser = async () => {
            for (let attempt = 1; attempt <= 2; attempt++) {
                await fillRobustly(emailInput, E2E_CONFIG.secondaryUser.email);
                await fillRobustly(passwordInput, E2E_CONFIG.secondaryUser.password);

                const loginBtn = page.getByTestId('login-button');
                await loginBtn.evaluate((el) => (el as HTMLElement).click());

                try {
                    await page.waitForURL(url => url.pathname === '/' || url.pathname === '/profile/setup', { timeout: 15000 });
                    return;
                } catch {
                    if (attempt === 2) {
                        const currentUrl = page.url();
                        const errorMsg = await page.locator('div[role="alert"], .text-red-500').textContent().catch(() => null);
                        throw new Error(`Login secundario fallido. URL: ${currentUrl}. Error: ${errorMsg ?? 'sin mensaje visible'}`);
                    }
                    await page.waitForTimeout(1000);
                }
            }
        };

        await loginAsSecondaryUser();
        await expect(page.getByText(/Cargando/i)).not.toBeVisible({ timeout: 15000 });

        // Manejar posible redirección a /profile/setup (común en primer login o pérdida de estado)
        if (page.url().includes('/profile/setup')) {
            console.log('⚠️ Redirigido a setup, completando perfil básico...');
            // Paso 1: identidad (nombre y dibujo; el nombre es el único dato obligatorio).
            await page.getByTestId('setup-name-input').fill(E2E_CONFIG.secondaryUser.displayName);
            await page.getByTestId('setup-continue-button').click();

            // Paso 2: fechas opcionales. «Ahora no» guarda nombre y dibujo con las fechas vacías.
            await page.getByTestId('setup-skip-button').click();

            // Sin deseos, el alta termina en «Tu primer deseo» (T10c2): se deja para más tarde.
            await page.waitForURL(
                (url) => url.pathname === '/' || url.pathname === '/onboarding/primer-deseo',
                { timeout: 15000 },
            );
            if (page.url().includes('/onboarding/primer-deseo')) {
                await page.getByTestId('first-wish-later').click();
                await page.waitForURL('/', { timeout: 15000 });
            }
        }

        // Asegurar que el dashboard base está cargado antes de navegar (T10a: tras el acceso se
        // aterriza en Inicio, así que se pide la lista por su `?tab=wishlist` de siempre).
        await page.goto('/?tab=wishlist');
        // La cabecera de Mi lista, por su papel de encabezado: la pestaña del dock y la de la tablist
        // se llaman igual desde T8 (S20, L77), y ahí se espera a la pantalla, no a una etiqueta.
        await expect(page.getByRole('heading', { name: 'Mi lista', exact: true })).toBeVisible({ timeout: 20000 });

        // 3. Juan navega directo al grupo E2E para evitar fragilidad del tab "Mis grupos"
        await page.goto(`/groups/${E2E_CONFIG.group.id}`);
        await expect(page).toHaveURL(new RegExp(`/groups/${E2E_CONFIG.group.id}`));
        // T7b: cada fila de «Participantes» es un enlace con nombre propio («Ver la lista de …»).
        // Ya no se busca el nombre por su texto: en la ficha nueva ese nombre también aparece en
        // «Próximas celebraciones», que no navega a ninguna parte. La etiqueta va **exacta**: por
        // defecto `getByLabel` casa por subcadena y sin distinguir mayúsculas, así que
        // «Ver la lista de E2E Test User» también casaría con «Ver la lista de E2E Test User 2» y
        // abriría la lista de otra persona (o rompería por coincidencia múltiple). Tu propia fila
        // dice «Mi lista» (móvil) / «Ver mi lista» (escritorio), así que con la etiqueta exacta esta
        // fila sólo puede ser la de la otra persona.
        await page.getByLabel(`Ver la lista de ${E2E_CONFIG.user.displayName}`, { exact: true }).click();

        // 4. Verificar visibilidad
        // El regalo público debe ser visible
        await expect(page.locator(`text=${publicTitle}`).first()).toBeVisible({ timeout: 15000 });

        // El regalo secreto NO debe ser visible
        await expect(page.locator(`text=${secretTitle}`).first()).not.toBeVisible();

        // 5. Limpieza (DB directa para evitar flakiness de UI móvil)
        await supabaseAdmin.from('wishlist_items').delete().eq('title', publicTitle);
        await supabaseAdmin.from('wishlist_items').delete().eq('title', secretTitle);
    });
});

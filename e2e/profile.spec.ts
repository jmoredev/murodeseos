import { test, expect } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { supabaseAdmin } from './supabase-admin';

// Valores sembrados del usuario E2E (scripts/seed-complete-database.ts).
// Sin esta restauración, el renombrado del perfil se filtra a specs posteriores
// (wishlist-visibility.spec.ts espera el nombre sembrado bajo workers: 1).
const SEEDED_PROFILE = {
    display_name: 'E2E Test User',
    avatar_url: '🤖',
    shirt_size: 'L',
    pants_size: '42',
    shoe_size: '44',
    favorite_brands: 'Google, Apple',
    favorite_color: 'Gris'
};

test.describe('Funcionalidad de Perfil', () => {
    // Ejecución en serie para evitar colisiones en la base de datos con el mismo usuario
    test.describe.configure({ mode: 'serial' });

    // Restaurar el fixture E2E tras cada test: antes este spec renombraba al usuario
    // compartido de forma permanente y eso rompía wishlist-visibility.spec.ts
    // (que busca el nombre sembrado 'E2E Test User') bajo workers: 1.
    test.afterEach(async () => {
        const { data: { users }, error: usersError } = await supabaseAdmin.auth.admin.listUsers({ page: 0, perPage: 100 });
        if (usersError) throw new Error(`listUsers falló: ${usersError.message}`);
        const e2eUser = users?.find(u => u.email === E2E_CONFIG.user.email);
        if (!e2eUser?.id) throw new Error(`No se encontró el userId del usuario E2E (${E2E_CONFIG.user.email})`);

        const { error } = await supabaseAdmin
            .from('profiles')
            .update(SEEDED_PROFILE)
            .eq('id', e2eUser.id);
        if (error) throw new Error(`No se pudo restaurar el fixture del usuario E2E: ${error.message}`);
    });

    test.beforeEach(async ({ page }) => {
        // Captura de logs para depuración
        page.on('console', msg => {
            if (msg.type() === 'error') console.error(`[Navegador] ERROR: ${msg.text()}`);
        });

        // Ir directamente a la pestaña de perfil para mayor estabilidad
        await page.goto('/?tab=profile');

        // T3a: el perfil es un índice, no el formulario largo. El subtítulo es el ancla de
        // contenido: el título «Perfil» también existe en la barra del escritorio.
        await expect(page.getByText('Elige qué quieres cambiar.')).toBeVisible({ timeout: 15000 });

        // El cierre de sesión vive en el índice, así que está en todos los anchos
        // (el layout solo lo ofrecía en escritorio).
        await expect(page.getByTestId('sign-out-button')).toBeVisible({ timeout: 15000 });
    });

    test.fixme('debe actualizar el nombre y preferencias de estilo', async ({ page }) => {
        // moved to T3b sections
        const uniqueName = `Usuario E2E ${Date.now()}`;

        // Rellenar Nombre
        const nameInput = page.getByPlaceholder('Tu nombre');
        await expect(nameInput).toBeVisible();
        const previousName = await nameInput.inputValue();
        await nameInput.fill('');
        await nameInput.fill(uniqueName);

        // Rellenar Tallas
        await page.getByPlaceholder('M, L, XL...').fill('XL');
        await page.getByPlaceholder('42, 32...').fill('44');

        // Guardar cambios
        await page.getByText(/Guardar Cambios/i).first().click();

        // Verificar mensaje de éxito
        await expect(page.getByText('Perfil actualizado')).toBeVisible();

        // Recargar e ir directamente a la pestaña de perfil para verificar persistencia
        await page.goto('/?tab=profile');

        // Esperar a que cargue
        await expect(page.getByText('Elige qué quieres cambiar.')).toBeVisible();

        // Verificar persistencia sin depender de igualdad exacta (evita carreras entre runs móviles paralelos)
        const persistedName = page.getByPlaceholder('Tu nombre');
        await expect(persistedName).not.toHaveValue(previousName, { timeout: 10000 });
        await expect(persistedName).toHaveValue(/Usuario E2E \d+/, { timeout: 10000 });
    });

    test('debe cambiar el dibujo y guardarlo al elegirlo', async ({ page }) => {
        // T3a: el dibujo se guarda al elegirlo (nota 5 del artboard), sin «Guardar cambios».
        const dibujo = '🎸';

        await page.getByTestId('profile-avatar-button').click();

        await expect(page.getByText('Elige tu dibujo')).toBeVisible();
        await expect(page.getByText('Es el dibujo que ven tus grupos. Se guarda al elegir.')).toBeVisible();

        await page.getByRole('radio', { name: /Guitarra/ }).click();

        // La marca de elegido es la respuesta: el elegido queda marcado.
        await expect(page.getByRole('radio', { name: /Guitarra/ })).toHaveAttribute('aria-checked', 'true');

        await page.getByRole('button', { name: 'Listo, ya está elegido' }).click();
        await expect(page.getByText('Elige tu dibujo')).not.toBeVisible();

        // Recarga: el dibujo se guardó en la fila propia.
        await page.goto('/?tab=profile');
        await expect(page.getByText('Elige qué quieres cambiar.')).toBeVisible({ timeout: 15000 });
        await expect(page.getByTestId('profile-avatar-button')).toContainText(dibujo);
    });

    test('cerrar sesión pide confirmación con el correo real y «Seguir dentro» no sale', async ({ page }) => {
        await page.getByTestId('sign-out-button').click();

        const dialogo = page.getByRole('dialog');
        await expect(dialogo).toBeVisible();
        await expect(dialogo.getByText('¿Cerrar sesión?')).toBeVisible();
        await expect(dialogo).toContainText(E2E_CONFIG.user.email);
        await expect(dialogo).toContainText(
            'No se borra nada: tus listas, tus grupos y tus reservas se quedan como están.',
        );

        await dialogo.getByRole('button', { name: 'Seguir dentro' }).click();

        await expect(dialogo).not.toBeVisible();
        // Sigue dentro: el índice del perfil continúa montado.
        await expect(page.getByTestId('sign-out-button')).toBeVisible();
    });

    test.fixme('debe mostrar error de validación para nombre corto', async ({ page }) => {
        // moved to T3b sections
        const nameInput = page.getByPlaceholder('Tu nombre');
        await expect(nameInput).toBeVisible();

        const saveButton = page.getByRole('button', { name: /Guardar cambios del perfil/i });

        // Primero se comprueba que el botón responde con un nombre válido: sin esto, la
        // aserción de abajo pasaría también si el botón estuviera deshabilitado por otro
        // motivo, como un nombre que llegara vacío desde el servidor.
        await expect(saveButton).toBeEnabled();

        await nameInput.clear();
        await nameInput.fill('X');

        // El feedback de esta UI es deshabilitar el CTA, sin mensaje literal. Se apunta al
        // botón por rol y nombre accesible: el texto visible vive dentro del botón, así que
        // no es el elemento que puede quedar deshabilitado.
        await expect(saveButton).toBeDisabled();
    });
});

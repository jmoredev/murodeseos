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

    test('debe actualizar el nombre y las tallas, cada apartado por su pantalla', async ({ page }) => {
        // T3b: el nombre se edita en /profile/datos y las tallas en /profile/tallas; cada pantalla
        // guarda sólo sus columnas y su «Guardar cambios». Al volver, el índice vuelve a leer la
        // fila y su resumen dice lo nuevo (por eso se comprueba ahí, no releyendo el campo).
        const uniqueName = `Usuario E2E ${Date.now()}`;

        // Se entra por la ruta: en escritorio la fila del raíl selecciona el apartado del panel (no
        // navega), así que el spec comprueba la pantalla con URL, que es la misma en los dos anchos.
        await page.goto('/profile/datos');
        await expect(page.getByText('Tus datos y fechas')).toBeVisible();

        const nameInput = page.getByLabel('Tu nombre');
        await expect(nameInput).toBeVisible();
        await nameInput.fill(uniqueName);

        await page.getByTestId('profile-datos-save').click();
        await expect(page.getByText('Cambios guardados')).toBeVisible();

        // «‹ Perfil» vuelve al índice, que ya dice el nombre nuevo en la tarjeta «Tú». (El resumen de
        // la fila solo lleva el nombre cuando hay fechas; el usuario de prueba no tiene, y ahí dice
        // «Sin fechas», como el artboard.)
        await page.getByTestId('profile-section-back').click();
        await expect(page.getByText('Elige qué quieres cambiar.')).toBeVisible();
        await expect(page.getByText(uniqueName, { exact: true }).first()).toBeVisible();

        await page.goto('/profile/tallas');
        await expect(page.getByText('Tallas y gustos')).toBeVisible();

        await page.getByTestId('profile-shirt-select').click();
        await page.getByTestId('profile-shirt-select-option-XL').click();
        await page.getByTestId('profile-tallas-save').click();
        await expect(page.getByText('Cambios guardados')).toBeVisible();

        // Recarga: lo guardado sigue en la fila propia y el índice lo resume.
        await page.goto('/?tab=profile');
        await expect(page.getByText('Elige qué quieres cambiar.')).toBeVisible({ timeout: 15000 });
        await expect(page.getByText(uniqueName, { exact: true }).first()).toBeVisible();
        await expect(page.getByTestId('profile-row-tallas')).toContainText('Camiseta XL');
    });

    test('debe cambiar el dibujo y guardarlo al elegirlo', async ({ page }) => {
        // T3a: el dibujo se guarda al elegirlo (nota 5 del artboard), sin «Guardar cambios».
        const dibujo = '🎸';

        await page.getByTestId('profile-avatar-button').click();

        await expect(page.getByText('Elige tu dibujo')).toBeVisible();
        await expect(page.getByText('Es el dibujo que ven tus grupos. Se guarda al elegir.')).toBeVisible();

        // Se espera la escritura del dibujo (`PATCH` a la fila propia) antes de recargar.
        const escrituraEsperada = page.waitForResponse(
            (respuesta) =>
                respuesta.url().includes('/rest/v1/profiles') &&
                respuesta.request().method() === 'PATCH',
        );

        await page.getByRole('radio', { name: /Guitarra/ }).click();

        // La marca de elegido es la respuesta: el elegido queda marcado. Pero es una marca
        // optimista, así que hay que esperar a que la escritura termine antes de recargar; si no,
        // la recarga puede leer la fila anterior y el spec se vuelve intermitente.
        await expect(page.getByRole('radio', { name: /Guitarra/ })).toHaveAttribute('aria-checked', 'true');
        const guardado = await escrituraEsperada;
        expect(guardado.ok()).toBe(true);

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

    test('debe mostrar error de validación para nombre corto', async ({ page }) => {
        // T3b: el nombre vive en «Tus datos y fechas» y su error tiene copy propia (artboard
        // «El nombre no vale»), además de deshabilitar el botón.
        await page.goto('/profile/datos');

        const nameInput = page.getByLabel('Tu nombre');
        await expect(nameInput).toBeVisible();

        const saveButton = page.getByTestId('profile-datos-save');

        // Primero se comprueba que el botón responde con un nombre válido: sin esto, la
        // aserción de abajo pasaría también si el botón estuviera deshabilitado por otro
        // motivo, como un nombre que llegara vacío desde el servidor.
        await expect(saveButton).toBeEnabled();

        await nameInput.fill('X');

        await expect(
            page.getByText('Escribe al menos 3 letras: es el nombre que verán tus grupos.'),
        ).toBeVisible();
        await expect(page.getByText('Corrige tu nombre para poder guardar.')).toBeVisible();
        await expect(nameInput).toHaveAttribute('aria-invalid', 'true');
        await expect(saveButton).toBeDisabled();
    });
});

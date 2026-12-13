import { test, expect, type Page } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { supabaseAdmin } from './supabase-admin';
import { CAMPO_TITULO_DEL_DESEO, abrirFormularioDeDeseo } from './helpers/nuevo-deseo';

/**
 * «Ya lo tengo» y **Recibidos** (T9a2 · artboard 05 · S23, S24).
 *
 * Desde T9a2 «Ya lo tengo» **no borra**: marca el deseo con `received_at` y lo mueve a Recibidos, con
 * un aviso que ofrece «Deshacer». Lo que se fija aquí es lo que se puede romper sin que las pruebas
 * unitarias lo noten:
 *
 * 1. El deseo sale de Pendientes, entra en Recibidos y **no** se borra (la fila sigue en la base).
 * 2. «Deshacer» lo devuelve a Pendientes.
 * 3. En Recibidos, «Volver a pedirlo» lo devuelve a Pendientes con sus datos y «Borrar» —con la
 *    confirmación de T4a— lo borra para siempre.
 * 4. Un deseo recibido **no lo ve nadie más**: la lista del amigo no lo pinta (lo esconde la RLS de
 *    T9a1, no la app).
 * 5. En la lista de un amigo sigue sin haber «Ya lo tengo».
 */

async function getUserIdByEmail(email: string) {
    const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ page: 0, perPage: 100 });
    const user = users?.find(u => u.email === email);
    if (!user?.id) throw new Error(`No se encontró userId para ${email}`);
    return user.id;
}

/** Siembra un deseo propio y devuelve su id: es más rápido y más estable que crearlo por la UI. */
async function sembrarDeseoPropio(titulo: string, extra: Record<string, unknown> = {}) {
    const userId = await getUserIdByEmail(E2E_CONFIG.user.email);
    const { data, error } = await supabaseAdmin
        .from('wishlist_items')
        .insert({
            user_id: userId,
            title: titulo,
            price_numeric: 25,
            currency: 'EUR',
            image_url: null,
            links: [],
            notes: 'Nota que viaja con el deseo',
            priority: 'medium',
            ...extra,
        })
        .select('id')
        .single();

    if (error) throw new Error(`Error sembrando el deseo: ${error.message}`);
    return data!.id as string;
}

/** El segmentado de Mi lista: la pestaña cuyo texto empieza por `lado`. */
function pestanaDelSegmentado(page: Page, lado: 'Pendientes' | 'Recibidos') {
    return page.getByRole('tab', { name: new RegExp(`^${lado} · \\d+$`) });
}

test.describe('Funcionalidad "Ya lo tengo" · Recibidos', () => {
    let idsParaLimpiar: string[] = [];
    // Referencias de limpieza de los deseos sembrados en la lista del amigo.
    let idsDelAmigoParaLimpiar: string[] = [];

    test.beforeEach(async ({ page }) => {
        // Asegurarnos de estar en la pestaña de deseos
        await page.goto('/?tab=wishlist');
        await page.waitForLoadState('networkidle');
    });

    test.afterEach(async () => {
        for (const id of [...idsParaLimpiar, ...idsDelAmigoParaLimpiar]) {
            await supabaseAdmin.from('wishlist_items').delete().eq('id', id);
        }
        idsParaLimpiar = [];
        idsDelAmigoParaLimpiar = [];
    });

    test('«Ya lo tengo» mueve el deseo a Recibidos y «Deshacer» lo devuelve a Pendientes', async ({ page }) => {
        // 1. Un deseo nuevo, creado como lo crea la app (pantalla del enlace + formulario).
        const testTitle = `Deseo de prueba ${Date.now()}`;
        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(testTitle);

        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            (r.status() === 200 || r.status() === 201)
        );
        await page.getByLabel('Guardar deseo').click();
        const created = await responsePromise;
        const createdBody = await created.json().catch(() => null);
        if (createdBody?.id) idsParaLimpiar.push(createdBody.id);

        // 2. Aparece en Pendientes, con su botón.
        const card = page
            .locator('[data-testid^="wishlist-card-"]')
            .filter({ hasText: testTitle })
            .first();
        await expect(card).toBeVisible({ timeout: 15000 });
        await expect(card.getByText('Ya lo tengo')).toBeVisible();

        // 3. «Ya lo tengo» ya no pide confirmación: se pulsa y el deseo se mueve.
        await card.getByTestId('wish-already-have').click();

        await expect(page.getByText(`«${testTitle}» se ha movido a Recibidos.`)).toBeVisible({
            timeout: 10000,
        });
        // Sin confirmación: el diálogo de borrar para siempre no aparece.
        await expect(page.getByText(`¿Borrar «${testTitle}» para siempre?`)).toHaveCount(0);
        // Y sale de Pendientes.
        await expect(card).toHaveCount(0, { timeout: 10000 });

        // 4. «Deshacer» lo devuelve a Pendientes.
        await page.getByRole('button', { name: 'Deshacer' }).click();
        await expect(
            page.locator('[data-testid^="wishlist-card-"]').filter({ hasText: testTitle }).first(),
        ).toBeVisible({ timeout: 10000 });
    });

    test('Recibidos enseña la fila con su fecha, «Volver a pedirlo» y «Borrar»', async ({ page }) => {
        const testTitle = `Recibido E2E ${Date.now()}`;
        const id = await sembrarDeseoPropio(testTitle);
        idsParaLimpiar.push(id);

        await page.reload();
        await expect(pestanaDelSegmentado(page, 'Pendientes')).toBeVisible({ timeout: 15000 });

        // 1. Mover a Recibidos desde la tarjeta.
        const card = page.locator(`[data-testid="wishlist-card-${id}"]`);
        await expect(card).toBeVisible({ timeout: 15000 });
        await card.getByTestId('wish-already-have').click();
        await expect(page.getByText(`«${testTitle}» se ha movido a Recibidos.`)).toBeVisible({
            timeout: 10000,
        });

        // 2. La pestaña Recibidos: su intro, la fila y su fecha en español.
        await pestanaDelSegmentado(page, 'Recibidos').click();
        await expect(
            page.getByText('Aquí guardamos lo que ya tienes. Tus grupos ya no lo ven.'),
        ).toBeVisible();

        const fila = page.locator(`[data-testid="wish-received-${id}"]`);
        await expect(fila).toBeVisible();
        await expect(fila.getByText(testTitle)).toBeVisible();
        await expect(fila.getByText(/Recibido el \d+ de [a-z]+/)).toBeVisible();
        await expect(
            fila.getByRole('button', { name: 'Vuelve a Pendientes con su precio, su nota y su enlace.' }),
        ).toBeVisible();
        await expect(
            fila.getByRole('button', { name: `Borrar para siempre: ${testTitle}` }),
        ).toBeVisible();

        // 3. Borrar pide la confirmación de T4a; el deseo sigue ahí hasta confirmar.
        await fila.getByRole('button', { name: `Borrar para siempre: ${testTitle}` }).click();
        await expect(page.getByText(`¿Borrar «${testTitle}» para siempre?`)).toBeVisible();
        await expect(page.getByText('No se puede deshacer.')).toBeVisible();
        await page.getByRole('button', { name: 'Borrar', exact: true }).click();
        await expect(fila).toHaveCount(0, { timeout: 10000 });

        // Y no queda en la base.
        const { data: restante } = await supabaseAdmin
            .from('wishlist_items')
            .select('id')
            .eq('id', id);
        expect(restante ?? []).toHaveLength(0);
    });

    test('«Volver a pedirlo» devuelve el deseo a Pendientes con sus datos', async ({ page }) => {
        const testTitle = `Vuelve E2E ${Date.now()}`;
        const id = await sembrarDeseoPropio(testTitle, { received_at: new Date().toISOString() });
        idsParaLimpiar.push(id);

        await page.reload();
        await pestanaDelSegmentado(page, 'Recibidos').click();

        const fila = page.locator(`[data-testid="wish-received-${id}"]`);
        await expect(fila).toBeVisible({ timeout: 15000 });
        await fila
            .getByRole('button', { name: 'Vuelve a Pendientes con su precio, su nota y su enlace.' })
            .click();

        await expect(fila).toHaveCount(0, { timeout: 10000 });

        // Vuelve a Pendientes con su precio y su nota: no es un deseo nuevo.
        await pestanaDelSegmentado(page, 'Pendientes').click();
        const card = page.locator(`[data-testid="wishlist-card-${id}"]`);
        await expect(card).toBeVisible({ timeout: 10000 });
        await expect(page.getByTestId(`wish-price-${id}`)).toHaveText(/25,00\s€/);

        // Y en la base, `received_at` volvió a estar vacío en la misma fila.
        const { data } = await supabaseAdmin
            .from('wishlist_items')
            .select('id, received_at')
            .eq('id', id)
            .single();
        expect(data?.received_at).toBeNull();
    });

    test('un deseo recibido no lo ve el amigo: la RLS lo esconde', async ({ page }) => {
        const friendEmail = E2E_CONFIG.secondaryUser.email;
        const friendName = E2E_CONFIG.secondaryUser.displayName;
        const friendUserId = await getUserIdByEmail(friendEmail);

        // Dos deseos del amigo: uno recibido —que nadie más debe ver— y uno pendiente, para que la
        // lista tenga algo que enseñar (y un «Reservar» que comprobar).
        const marca = Date.now();
        const tituloRecibido = `Friend Received ${marca}`;
        const tituloPendiente = `Friend Pending ${marca}`;
        const { data: insertados, error } = await supabaseAdmin
            .from('wishlist_items')
            .insert([
                {
                    user_id: friendUserId,
                    title: tituloRecibido,
                    price_numeric: 10,
                    currency: 'EUR',
                    image_url: null,
                    links: [],
                    notes: '',
                    priority: 'low',
                    received_at: new Date().toISOString(),
                },
                {
                    user_id: friendUserId,
                    title: tituloPendiente,
                    price_numeric: 20,
                    currency: 'EUR',
                    image_url: null,
                    links: [],
                    notes: '',
                    priority: 'medium',
                },
            ])
            .select('id');
        if (error || !insertados) {
            throw new Error(`Error sembrando los deseos del amigo: ${error?.message}`);
        }
        idsDelAmigoParaLimpiar = insertados.map((fila) => fila.id as string);

        const groupId = E2E_CONFIG.group.id;
        await page.goto(`/groups/${groupId}`);
        await expect(page.getByLabel(`Ver la lista de ${friendName}`, { exact: true })).toBeVisible({
            timeout: 15000,
        });
        await page.getByLabel(`Ver la lista de ${friendName}`, { exact: true }).click();

        await expect(page.getByText(`Lista de ${friendName}`)).toBeVisible({ timeout: 15000 });
        // El deseo recibido no está, aunque la lectura de la lista sea `select('*')`.
        await expect(page.getByText(tituloRecibido)).toHaveCount(0);
        // El pendiente sí está, con su botón de reservar.
        await expect(page.getByText(tituloPendiente)).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Reservar', { exact: true }).first()).toBeVisible({
            timeout: 10000,
        });
        // Y sigue sin haber «Ya lo tengo» en la lista de otra persona.
        await expect(page.getByText(/Ya lo tengo/i)).toHaveCount(0);
    });
});

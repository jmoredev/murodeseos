import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from './supabase-admin';
import { abrirFormularioDeDeseo } from './helpers/nuevo-deseo';
const createdIds = new Set<string>();

/**
 * Devuelve el índice DOM relativo de la tarjeta de wishlist cuyo texto
 * contiene `title`, o -1 si no se encuentra. Se basa en el orden del DOM
 * (no en geometría) para que la comparación sea estable en cualquier layout responsivo.
 */
async function getCardIndex(page: Page, title: string): Promise<number> {
    return page
        .locator('[data-testid^="wishlist-card-"]')
        .evaluateAll((cards, t) =>
            cards.findIndex((c) => (c.textContent ?? '').includes(t)),
        title);
}

/** Elige un orden en el selector de Mi lista (`05`, S13). */
async function elegirOrden(page: Page, opcion: 'ilusion' | 'recientes' | 'precio'): Promise<void> {
    await page.getByTestId('wishlist-sort').click();
    await page.getByTestId(`wishlist-sort-option-${opcion}`).click();
}

test.describe('Funcionalidad de Lista de Deseos', () => {
    test.setTimeout(60000);

    test.beforeEach(async ({ page }) => {
        // Navegar directamente a la pestaña de deseos
        await page.goto('/?tab=wishlist');

        // Esperar a que la vista de wishlist esté lista.
        // En RN Web el texto del logout no siempre es consistente entre viewports,
        // así que validamos por un elemento estable de la pantalla.
        await expect(page.getByLabel('Añadir un deseo')).toBeVisible({ timeout: 15000 });

        // Esperar a que termine de cargar el esqueleto si existe
        await expect(page.getByText(/Cargando/i)).not.toBeVisible();

        // Verificar que estamos en la vista de lista (en RN Web suele no haber "heading" por roles)
        await expect(page.getByLabel('Añadir un deseo')).toBeVisible();
    });

    test.afterEach(async () => {
        for (const id of createdIds) {
            console.log(`🧹 [Limpieza] Borrando deseo ID: ${id}`);
            const { error } = await supabaseAdmin
                .from('wishlist_items')
                .delete()
                .eq('id', id);
            if (error) {
                console.error(`🔴 Error al borrar deseo ${id}: ${error.message}`);
            } else {
                console.log(`✅ [Limpieza] Deseo ${id} borrado vía Supabase`);
            }
        }
        createdIds.clear();
    });

    test('debe crear, ver, ordenar y eliminar un deseo con imagen y prioridad', async ({ page }) => {
        const timestamp = Date.now();
        // El precio se guarda como número y se teclea y se pinta en formato español.
        const toPriceText = (value: number) => value.toFixed(2).replace('.', ',');
        const testItem = {
            title: `Deseo E2E ${timestamp}`,
            price: 99.99,
            notes: 'Este es un deseo de prueba con imagen y prioridad alta',
            link: 'https://example.com/producto-e2e',
            imageUrl: 'https://placehold.co/600x400/png',
            priority: 'Alta'
        };

        const anotherItem = {
            title: `A-Z Item Especial ${timestamp}`,
            price: 10,
            priority: 'Baja'
        };

        // --- 1. Crear Primer Item ---
        // El «+» pasa por la pantalla del enlace: el helper elige «No tengo enlace» y deja el
        // formulario abierto, que es el punto de partida de siempre.
        await abrirFormularioDeDeseo(page);

        await page.getByPlaceholder('¿Qué deseas?').fill(testItem.title);
        await page.getByPlaceholder('0,00').fill(toPriceText(testItem.price));
        await page.getByPlaceholder('https://tienda.com/articulo').fill(testItem.link);
        await page.getByPlaceholder('Talla, color, detalles...').fill(testItem.notes);
        await page.getByPlaceholder('URL de la foto (opcional)').fill(testItem.imageUrl);
        await page.getByText(testItem.priority, { exact: true }).first().click();

        // Interceptar respuesta para sacar el ID (PostgREST de Supabase)
        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await page.getByText('Guardar', { exact: true }).last().click();
        const response = await responsePromise;
        const body = await response.json();
        if (body.id) createdIds.add(body.id);

        // Esperar a que el modal se cierre
        await expect(page.getByPlaceholder('¿Qué deseas?')).not.toBeVisible();

        // Verificar que aparece en la lista (anclado por título único)
        const title1 = page.getByText(testItem.title, { exact: true }).first();
        await expect(title1).toBeVisible();
        // El precio vive en la columna numérica y la app lo pinta con dos decimales
        // y coma (`99,99 €`): `lib/format-price.ts`, formato español.
        await expect(page.getByText(`${toPriceText(testItem.price)} €`).first()).toBeVisible();
        await expect(page.getByText(/Prioridad Alta/i).first()).toBeVisible();
        await expect(page.getByRole('link', { name: /example\.com/i }).first()).toBeVisible();

        // --- 2. Crear Segundo Item (para probar ordenación) ---
        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder('¿Qué deseas?').fill(anotherItem.title);
        await page.getByPlaceholder('0,00').fill(toPriceText(anotherItem.price));
        await page.getByText(anotherItem.priority, { exact: true }).first().click();

        const responsePromise2 = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await page.getByText('Guardar', { exact: true }).last().click();
        const response2 = await responsePromise2;
        const body2 = await response2.json();
        if (body2.id) createdIds.add(body2.id);

        await expect(page.getByPlaceholder('¿Qué deseas?')).not.toBeVisible();

        // --- 3. Orden por defecto: «Más ilusión» (Alta antes que Baja) ---
        // Se compara el ORDEN RELATIVO EN EL DOM (no la posición geométrica): en escritorio las dos
        // tarjetas comparten fila. El orden se elige en el selector de la lista (`05`, S13) y sus
        // opciones se localizan por testID, sin depender del copy de cada una.
        await expect
            .poll(async () => {
                const anotherIdx = await getCardIndex(page, anotherItem.title);
                const testIdx = await getCardIndex(page, testItem.title);
                // Ambas tarjetas deben existir: un índice -1 falla como tarjeta faltante.
                expect(anotherIdx, `Tarjeta "${anotherItem.title}" no encontrada en el DOM`).toBeGreaterThanOrEqual(0);
                expect(testIdx, `Tarjeta "${testItem.title}" no encontrada en el DOM`).toBeGreaterThanOrEqual(0);
                return testIdx < anotherIdx;
            })
            .toBe(true);

        // --- 4. Probar «Más recientes» ---
        await elegirOrden(page, 'recientes');
        // El segundo deseo se creó después: va primero.
        await expect
            .poll(async () => {
                const anotherIdx = await getCardIndex(page, anotherItem.title);
                const testIdx = await getCardIndex(page, testItem.title);
                expect(anotherIdx, `Tarjeta "${anotherItem.title}" no encontrada en el DOM`).toBeGreaterThanOrEqual(0);
                expect(testIdx, `Tarjeta "${testItem.title}" no encontrada en el DOM`).toBeGreaterThanOrEqual(0);
                return anotherIdx < testIdx;
            })
            .toBe(true);

        // --- 5. Probar «Precio, de menor a mayor» ---
        await elegirOrden(page, 'precio');
        // 10 € (segundo deseo) antes que 99,99 € (primero).
        await expect
            .poll(async () => {
                const anotherIdx = await getCardIndex(page, anotherItem.title);
                const testIdx = await getCardIndex(page, testItem.title);
                expect(anotherIdx, `Tarjeta "${anotherItem.title}" no encontrada en el DOM`).toBeGreaterThanOrEqual(0);
                expect(testIdx, `Tarjeta "${testItem.title}" no encontrada en el DOM`).toBeGreaterThanOrEqual(0);
                return anotherIdx < testIdx;
            })
            .toBe(true);

        // --- 6. Eliminar los items creados ---
        // En Mi lista la tarjeta ya no se pulsa entera: se edita con su botón «Editar».
        await page.getByLabel(`Editar: ${testItem.title}`).click();

        // Esperar a que el modal de edición esté abierto
        await expect(page.getByPlaceholder('¿Qué deseas?')).toBeVisible();
        await page.waitForTimeout(500);

        // Clic en eliminar y luego confirmar en el modal personalizado
        const deleteBtn1 = page.getByLabel('Eliminar deseo');
        await deleteBtn1.click();

        // La confirmación dice qué se borra y que no se puede deshacer (S13).
        await expect(page.getByText(`¿Borrar «${testItem.title}» para siempre?`)).toBeVisible();
        await expect(page.getByText('No se puede deshacer.')).toBeVisible();
        const confirmBtn = page.getByRole('button', { name: 'Borrar' });
        await expect(confirmBtn).toBeVisible();
        await confirmBtn.click();

        await expect(page.getByText(testItem.title)).not.toBeVisible();

        // Eliminar segundo
        await page.getByLabel(`Editar: ${anotherItem.title}`).click();

        await expect(page.getByPlaceholder('¿Qué deseas?')).toBeVisible();
        await page.waitForTimeout(500);

        const deleteBtn2 = page.getByLabel('Eliminar deseo');
        await deleteBtn2.click();

        await page.getByRole('button', { name: 'Borrar' }).click();

        await expect(page.getByText(anotherItem.title)).not.toBeVisible();
    });

    test('debe validar las entradas del formulario', async ({ page }) => {
        await abrirFormularioDeDeseo(page);
        await page.getByText('Guardar', { exact: true }).last().click();
        await expect(page.getByPlaceholder('¿Qué deseas?')).toBeVisible();
    });

    test('el campo de precio sólo admite un número decimal', async ({ page }) => {
        await abrirFormularioDeDeseo(page);

        const price = page.getByPlaceholder('0,00');

        // Se teclea letra a letra, que es la única forma de comprobar que el filtro
        // actúa en cada pulsación y no cuando el valor llega entero de golpe.
        await price.pressSequentially('12abc3,50€');
        await expect(price).toHaveValue('123,50');

        // Y un segundo separador tampoco: manda el primero.
        await price.fill('');
        await price.pressSequentially('1,2,3');
        await expect(price).toHaveValue('1,23');

        await page.getByPlaceholder('¿Qué deseas?').fill(`Deseo precio ${Date.now()}`);
        await price.fill('');
        await price.pressSequentially('99,99');

        // Se mira lo que la app **envía**, no lo que devuelve el servidor: la fila
        // devuelta trae también la columna de texto, que sigue ahí hasta el paso 2.
        const requestPromise = page.waitForRequest(r =>
            r.method() === 'POST' && r.url().includes('wishlist_items')
        );
        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await page.getByText('Guardar', { exact: true }).last().click();

        const payload = (await requestPromise).postDataJSON();
        // El número va a la columna numérica con su valor, y la de texto no se toca.
        expect(payload.price_numeric).toBe(99.99);
        expect(payload).not.toHaveProperty('price');

        const body = await (await responsePromise).json();
        if (body?.id) createdIds.add(body.id);
    });

    test('un precio pegado con separador de millares se guarda como el número que es', async ({ page }) => {
        await abrirFormularioDeDeseo(page);

        const price = page.getByPlaceholder('0,00');

        // `fill` entrega el texto entero de una vez, que es exactamente lo que pasa al
        // pegar: el filtro ve la cadena completa, no una pulsación detrás de otra. Antes
        // de la convención de millares, pegar `1.234` guardaba 1,234 y pegar
        // `1.234,56` guardaba 1,23456: mil veces menos, en silencio.
        await price.fill('1.234,56');
        await expect(price).toHaveValue('1.234,56');

        await page.getByPlaceholder('¿Qué deseas?').fill(`Deseo millares ${Date.now()}`);

        const requestPromise = page.waitForRequest(r =>
            r.method() === 'POST' && r.url().includes('wishlist_items')
        );
        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await page.getByText('Guardar', { exact: true }).last().click();

        const payload = (await requestPromise).postDataJSON();
        expect(payload.price_numeric).toBe(1234.56);

        const body = await (await responsePromise).json();
        if (body?.id) createdIds.add(body.id);
    });

    test('el precio se ve entero y las acciones de la tarjeta parecen botones a 360px', async ({ page }) => {
        // El peor caso de ancho posible: el precio más largo que admite la columna
        // (`numeric(12,2)`), que da `9999999999,99 €`. Si el precio se recorta, se
        // recorta aquí antes que en ningún sitio. Y a 360px, que es el ancho que manda
        // (móvil primero).
        const titulo = `Deseo ancho ${Date.now()}`;

        await page.setViewportSize({ width: 360, height: 800 });
        await page.reload();

        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder('¿Qué deseas?').fill(titulo);
        await page.getByPlaceholder('0,00').fill('9999999999,99');
        // Un dominio LARGO a propósito: si el enlace es corto, la fila no queda apretada
        // y la prueba pasaría sin probar nada. Con este, el enlace por sí solo no cabe
        // junto al precio, así que la fila tiene que elegir: envolver, o recortar el dato.
        await page.getByPlaceholder('https://tienda.com/articulo').fill(
            'https://www.tienda-online-muy-larga.example.es/producto'
        );

        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await page.getByText('Guardar', { exact: true }).last().click();
        const body = await (await responsePromise).json();
        if (body?.id) createdIds.add(body.id);
        await expect(page.getByPlaceholder('¿Qué deseas?')).not.toBeVisible();

        // 1) El precio, **medido**. Y se miden los DOS ejes: según cómo recorte cada
        //    plataforma, un texto con `numberOfLines={1}` desborda a lo ancho (elipsis)
        //    o a lo alto (line clamp), así que mirar uno solo dejaría pasar el recorte
        //    del otro. Se localiza por su texto, no por un testID, para que la medición
        //    valga igual contra la versión anterior (que es lo que la hace falsable).
        const precio = page.getByText('9999999999,99 €').first();
        await expect(precio).toBeVisible();

        const medir = (locator: typeof precio) =>
            locator.evaluate((el) => ({
                ancho: el.scrollWidth - el.clientWidth,
                alto: el.scrollHeight - el.clientHeight,
            }));

        const [textoPrecio, chipPrecio] = await Promise.all([
            medir(precio),
            medir(precio.locator('..')),
        ]);

        expect(textoPrecio.ancho, `el precio se recorta a lo ancho (${textoPrecio.ancho}px)`).toBeLessThanOrEqual(1);
        expect(textoPrecio.alto, `el precio se recorta a lo alto (${textoPrecio.alto}px)`).toBeLessThanOrEqual(1);
        expect(chipPrecio.ancho, `el chip del precio desborda la tarjeta (${chipPrecio.ancho}px)`).toBeLessThanOrEqual(1);

        // 2) El enlace es un botón con el dominio, con objetivo táctil de 44px, y no
        //    pinta la URL.
        const enlace = page.getByRole('link', { name: /Abrir en la tienda \(tienda-online-muy-larga\.example\.es\)/ }).first();
        await expect(enlace).toBeVisible();
        await expect(enlace).not.toHaveText(/https?:\/\//);
        const altoEnlace = await enlace.evaluate((el) => el.getBoundingClientRect().height);
        expect(altoEnlace, 'el botón del enlace no llega a 44px').toBeGreaterThanOrEqual(44);

        // 3) «Ya lo tengo» tiene forma de botón: 44px de alto y fondo propio (no puede
        //    ser transparente, que es lo que lo hacía parecer un enlace).
        const yaLoTengo = page.getByTestId('wish-already-have').first();
        await expect(yaLoTengo).toBeVisible();
        const boton = await yaLoTengo.evaluate((el) => ({
            alto: el.getBoundingClientRect().height,
            fondo: getComputedStyle(el).backgroundColor,
        }));
        expect(boton.alto, 'el botón no llega a 44px').toBeGreaterThanOrEqual(44);
        expect(boton.fondo, 'el botón no tiene fondo: seguiría pareciendo un enlace').not.toBe(
            'rgba(0, 0, 0, 0)'
        );
    });

    test('el control de imagen no se recorta y no compite con Guardar', async ({ page }) => {
        // La causa que se pudo afirmar leyendo el código es la de **jerarquía**: el
        // selector usaba `PrimaryButton`, el mismo relleno de la acción principal.
        // Aquí se comprueba midiendo: el control de imagen no lleva el relleno
        // `primary` y el de Guardar sí, así que la app dice cuál es la acción principal.
        // Desde el rediseño «Personas primero» ese relleno es plano (`bg-primary`,
        // `sistema-nuevo.md` §10.1), no un degradado; el token se lee de
        // `tailwind.config.cjs`, como en `pwa.spec.ts`, en vez de repetir el hex.
        const config = readFileSync(path.resolve(__dirname, '..', 'tailwind.config.cjs'), 'utf8');
        const primario = config.match(/(?:^|\n)\s*primary:\s*'(#[0-9a-fA-F]{6})'/)?.[1];
        if (!primario) throw new Error('No se encontró el token `primary` en tailwind.config.cjs.');
        const rgbPrimario = `rgb(${[1, 3, 5].map((i) => parseInt(primario.slice(i, i + 2), 16)).join(', ')})`;
        await page.setViewportSize({ width: 360, height: 800 });
        await page.reload();
        await abrirFormularioDeDeseo(page);

        const anadir = page.getByRole('button', { name: 'Añadir foto del deseo' });
        await expect(anadir).toBeVisible();

        const medida = await anadir.evaluate((el) => ({
            ancho: el.scrollWidth - el.clientWidth,
            alto: el.scrollHeight - el.clientHeight,
            caja: el.getBoundingClientRect().height,
        }));

        // Ni el texto ni el icono pueden desbordar el control: eso es lo que se ve
        // como «cortado».
        expect(medida.ancho, `el control se recorta a lo ancho (${medida.ancho}px)`).toBeLessThanOrEqual(1);
        expect(medida.alto, `el control se recorta a lo alto (${medida.alto}px)`).toBeLessThanOrEqual(1);
        expect(medida.caja, 'el control no llega a 44px').toBeGreaterThanOrEqual(44);

        // El relleno no vive en el `Pressable` exterior sino en un hijo (`View` con
        // `bg-primary` dentro de `PrimaryButton`). Mirar solo el elemento exterior daría
        // «sin relleno» para la propia acción principal, así que se busca en el botón y
        // en sus descendientes.
        const tieneRellenoPrimario = (el: Element, rgb: string): boolean =>
            [el, ...Array.from(el.querySelectorAll('*'))].some(
                (nodo) => getComputedStyle(nodo).backgroundColor === rgb
            );

        const guardar = page.getByRole('button', { name: 'Guardar deseo' });
        const [rellenoImagen, rellenoGuardar] = await Promise.all([
            anadir.evaluate(tieneRellenoPrimario, rgbPrimario),
            guardar.evaluate(tieneRellenoPrimario, rgbPrimario),
        ]);
        expect(rellenoImagen, 'el control de imagen no debe llevar el relleno principal').toBe(false);
        expect(rellenoGuardar, 'Guardar es la acción principal y lleva el relleno primary').toBe(true);
    });
});

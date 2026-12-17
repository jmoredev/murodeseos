import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from './supabase-admin';
import {
    CAMPO_NOTA_DEL_DESEO,
    CAMPO_TITULO_DEL_DESEO,
    abrirFormularioDeDeseo,
    botonGuardarDelDeseo,
} from './helpers/nuevo-deseo';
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
        // El bloque de la foto (S14) se deja vacío a propósito: el alta sin foto y la tarjeta de la
        // lista, que usa el icono en vez de la imagen, son lo que fija este recorrido. La subida y
        // el enlace de la foto tienen sus propias pruebas en Vitest.
        const testItem = {
            title: `Deseo E2E ${timestamp}`,
            price: 99.99,
            notes: 'Este es un deseo de prueba con prioridad alta',
            link: 'https://example.com/producto-e2e',
            priority: 'Me hace mucha ilusión',
        };

        const anotherItem = {
            title: `A-Z Item Especial ${timestamp}`,
            price: 10,
            priority: 'Un detalle',
        };

        // --- 1. Crear Primer Item ---
        // El «+» pasa por la pantalla del enlace: el helper elige «No tengo enlace» y deja el
        // formulario abierto, que es el punto de partida de siempre.
        await abrirFormularioDeDeseo(page);

        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(testItem.title);
        await page.getByPlaceholder('0,00').fill(toPriceText(testItem.price));
        await page.getByTestId('wish-link-input-0').fill(testItem.link);
        await page.getByPlaceholder(CAMPO_NOTA_DEL_DESEO).fill(testItem.notes);
        await page.getByRole('radio', { name: testItem.priority }).click();

        // Interceptar respuesta para sacar el ID (PostgREST de Supabase)
        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await botonGuardarDelDeseo(page, 'nuevo').click();
        const response = await responsePromise;
        const body = await response.json();
        if (body.id) createdIds.add(body.id);

        // Esperar a que el modal se cierre
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).not.toBeVisible();

        // Verificar que aparece en la lista (anclado por título único)
        const title1 = page.getByText(testItem.title, { exact: true }).first();
        await expect(title1).toBeVisible();
        // El precio vive en la columna numérica y la app lo pinta con dos decimales
        // y coma (`99,99 €`): `lib/format-price.ts`, formato español.
        await expect(page.getByText(`${toPriceText(testItem.price)} €`).first()).toBeVisible();
        // La ilusión se dice con palabras (06) y la tarjeta de Mi lista las repite.
        await expect(page.getByText('Me hace mucha ilusión').first()).toBeVisible();
        await expect(page.getByRole('link', { name: /example\.com/i }).first()).toBeVisible();

        // --- 2. Crear Segundo Item (para probar ordenación) ---
        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(anotherItem.title);
        await page.getByPlaceholder('0,00').fill(toPriceText(anotherItem.price));
        await page.getByRole('radio', { name: anotherItem.priority }).click();

        const responsePromise2 = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await botonGuardarDelDeseo(page, 'nuevo').click();
        const response2 = await responsePromise2;
        const body2 = await response2.json();
        if (body2.id) createdIds.add(body2.id);

        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).not.toBeVisible();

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
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).toBeVisible();
        await page.waitForTimeout(500);

        // «Borrar este deseo» son las palabras del artboard (sólo al editar), y luego se confirma
        // en la hoja de confirmación.
        await page.getByRole('button', { name: 'Borrar este deseo' }).click();

        // La confirmación dice qué se borra y que no se puede deshacer (S13).
        await expect(page.getByText(`¿Borrar «${testItem.title}» para siempre?`)).toBeVisible();
        await expect(page.getByText('No se puede deshacer.')).toBeVisible();
        const confirmBtn = page.getByRole('button', { name: 'Borrar', exact: true });
        await expect(confirmBtn).toBeVisible();
        await confirmBtn.click();

        // Por la tarjeta y no por el texto: hasta que el DELETE responde, el título también está
        // en la vista previa del formulario de escritorio, y `getByText` encontraría dos.
        await expect(page.getByTestId(`wishlist-card-${body.id}`)).toHaveCount(0);

        // Eliminar segundo
        await page.getByLabel(`Editar: ${anotherItem.title}`).click();

        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).toBeVisible();
        await page.waitForTimeout(500);

        await page.getByRole('button', { name: 'Borrar este deseo' }).click();

        await page.getByRole('button', { name: 'Borrar', exact: true }).click();

        await expect(page.getByTestId(`wishlist-card-${body2.id}`)).toHaveCount(0);
    });

    test('la categoría se adivina del título, se cambia con «Cambiar» y se guarda', async ({ page }) => {
        // T9b2 · S23, S24, S25: el título adivina la categoría y la banda de la tarjeta la escribe
        // con su nombre; «Cambiar» abre las doce y lo elegido es lo que queda guardado.
        const titulo = `Zapatillas de running ${Date.now()}`;

        await abrirFormularioDeDeseo(page);
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(titulo);

        // En el formulario, entre el título y el precio: la adivinanza y su ayuda (S25).
        const selector = page.getByTestId('wish-category-select');
        await expect(selector).toContainText('Calzado');
        await expect(page.getByTestId('wish-category-help')).toHaveText('Elegida a partir del título');

        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await botonGuardarDelDeseo(page, 'nuevo').click();
        const body = await (await responsePromise).json();
        if (body.id) createdIds.add(body.id);

        // La clave viaja a la base, no el nombre en castellano.
        expect(body.category).toBe('shoes');

        // Y la banda de la tarjeta dice la categoría adivinada.
        const categoriaDeLaTarjeta = page
            .getByTestId(`wishlist-card-${body.id}`)
            .getByTestId(`wish-card-category-${body.id}`);
        await expect(categoriaDeLaTarjeta).toHaveText('Calzado');

        // Se cambia con «Cambiar»: las doce se abren como opciones grandes y se elige «Libros».
        await page.getByLabel(`Editar: ${titulo}`).click();
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).toBeVisible();
        await page.getByTestId('wish-category-select').click();
        await expect(page.getByRole('radiogroup', { name: 'Categoría del deseo' })).toBeVisible();
        await page.getByTestId('wish-category-option-books').click();

        // Elegida a mano: la ayuda de la adivinanza desaparece (S25).
        await expect(page.getByTestId('wish-category-select')).toContainText('Libros');
        await expect(page.getByTestId('wish-category-help')).toHaveCount(0);

        await botonGuardarDelDeseo(page, 'editar').click();
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).not.toBeVisible();

        await expect(categoriaDeLaTarjeta).toHaveText('Libros');
    });

    test('debe validar las entradas del formulario', async ({ page }) => {
        await abrirFormularioDeDeseo(page);
        await botonGuardarDelDeseo(page, 'nuevo').click();
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).toBeVisible();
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

        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(`Deseo precio ${Date.now()}`);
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
        await botonGuardarDelDeseo(page, 'nuevo').click();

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

        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(`Deseo millares ${Date.now()}`);

        const requestPromise = page.waitForRequest(r =>
            r.method() === 'POST' && r.url().includes('wishlist_items')
        );
        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await botonGuardarDelDeseo(page, 'nuevo').click();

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
        await page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO).fill(titulo);
        await page.getByPlaceholder('0,00').fill('9999999999,99');
        // Un dominio LARGO a propósito: si el enlace es corto, la fila no queda apretada
        // y la prueba pasaría sin probar nada. Con este, el enlace por sí solo no cabe
        // junto al precio, así que la fila tiene que elegir: envolver, o recortar el dato.
        await page.getByTestId('wish-link-input-0').fill(
            'https://www.tienda-online-muy-larga.example.es/producto'
        );

        const responsePromise = page.waitForResponse(r =>
            r.request().method() === 'POST' &&
            r.url().includes('wishlist_items') &&
            r.status() === 201
        );
        await botonGuardarDelDeseo(page, 'nuevo').click();
        const body = await (await responsePromise).json();
        if (body?.id) createdIds.add(body.id);
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).not.toBeVisible();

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

        //    Y cae **exactamente** sobre su hueco junto al título (T5c): el botón se pinta en
        //    absoluto (`top-[68px]`) para quedar fuera de la zona que abre el detalle, así que si
        //    cambia la altura de la banda o el margen del título, se separaría del hueco.
        if (body?.id) {
            const tarjeta = page.getByTestId(`wishlist-card-${body.id}`);
            const [hueco, botonTienda] = await Promise.all([
                tarjeta.getByTestId(`wish-link-slot-${body.id}`).boundingBox(),
                tarjeta.getByTestId(`wish-link-${body.id}`).boundingBox(),
            ]);
            expect(hueco, 'no se encontró el hueco del botón de la tienda').not.toBeNull();
            expect(botonTienda, 'no se encontró el botón de la tienda').not.toBeNull();
            for (const eje of ['x', 'y', 'width', 'height'] as const) {
                expect(
                    Math.abs(botonTienda![eje] - hueco![eje]),
                    `el botón de la tienda se separa de su hueco en ${eje}`,
                ).toBeLessThanOrEqual(1);
            }
        }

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

    test('la barra de guardado es la única acción principal y no se mueve', async ({ page }) => {
        // Sustituye al antiguo «el control de imagen no compite con Guardar»: desde T4b (06) el
        // bloque de la foto volvió al formulario (S14), así que lo que hay que fijar es que sus
        // acciones son **secundarias** —contorno, nunca el relleno de la acción principal— y que
        // la barra fija del artboard sigue siendo la única acción principal y no se mueve al
        // recorrer el formulario.
        //
        // El relleno `primary` es plano (`bg-primary`, `sistema-nuevo.md` §10.1); el token se lee
        // de `tailwind.config.cjs`, como en `pwa.spec.ts`, en vez de repetir el hex.
        const config = readFileSync(path.resolve(__dirname, '..', 'tailwind.config.cjs'), 'utf8');
        const primario = config.match(/(?:^|\n)\s*primary:\s*'(#[0-9a-fA-F]{6})'/)?.[1];
        if (!primario) throw new Error('No se encontró el token `primary` en tailwind.config.cjs.');
        const rgbPrimario = `rgb(${[1, 3, 5].map((i) => parseInt(primario.slice(i, i + 2), 16)).join(', ')})`;

        await page.setViewportSize({ width: 360, height: 800 });
        await page.reload();
        await abrirFormularioDeDeseo(page);

        // 1) El bloque de la foto (S14) está y no compite con la barra: sus acciones llevan
        //    contorno y superficie clara, no el relleno `primary`.
        const anadirFoto = page.getByLabel('Añadir foto del deseo');
        await expect(anadirFoto).toBeVisible();
        await expect(page.getByLabel('Enlace de la foto (opcional)')).toBeVisible();
        const accionFoto = await anadirFoto.evaluate((el) => ({
            alto: el.getBoundingClientRect().height,
            fondo: getComputedStyle(el).backgroundColor,
        }));
        expect(accionFoto.alto, 'la acción de la foto no llega a 44px').toBeGreaterThanOrEqual(44);
        expect(
            accionFoto.fondo,
            'la acción de la foto lleva el relleno de la acción principal'
        ).not.toBe(rgbPrimario);

        // 2) La acción principal es la de la barra: 44 px de alto, sin recortes y con el relleno
        //    `primary` (que no vive en el `Pressable` exterior sino en un hijo con `bg-primary`
        //    dentro de `PrimaryButton`).
        const guardar = botonGuardarDelDeseo(page, 'nuevo');
        await expect(guardar).toBeVisible();

        const medida = await guardar.evaluate((el) => ({
            ancho: el.scrollWidth - el.clientWidth,
            alto: el.scrollHeight - el.clientHeight,
            caja: el.getBoundingClientRect().height,
        }));
        expect(medida.ancho, `el botón se recorta a lo ancho (${medida.ancho}px)`).toBeLessThanOrEqual(1);
        expect(medida.alto, `el botón se recorta a lo alto (${medida.alto}px)`).toBeLessThanOrEqual(1);
        expect(medida.caja, 'el botón de guardar no llega a 44px').toBeGreaterThanOrEqual(44);

        const tieneRellenoPrimario = (el: Element, rgb: string): boolean =>
            [el, ...Array.from(el.querySelectorAll('*'))].some(
                (nodo) => getComputedStyle(nodo).backgroundColor === rgb
            );
        expect(
            await guardar.evaluate(tieneRellenoPrimario, rgbPrimario),
            'Guardar es la acción principal y lleva el relleno primary'
        ).toBe(true);

        // Y es **la única**: ningún otro control del formulario lleva ese relleno (era lo que
        // hacía que la foto pareciera la acción principal). Los corazones de ilusión se pintan
        // rellenos de `primary` (`FilledHeart`, artboard 05/06), pero son decorativos
        // (`aria-hidden`), no acciones: sus piezas quedan fuera de la cuenta.
        const dialogo = page.getByRole('dialog');
        const conRellenoPrimario = await dialogo.evaluate(
            (el, rgb) =>
                [el, ...Array.from(el.querySelectorAll('*'))].filter(
                    (nodo) =>
                        getComputedStyle(nodo).backgroundColor === rgb &&
                        !nodo.closest('[data-testid="wish-heart-part"]')
                ).length,
            rgbPrimario
        );
        expect(
            conRellenoPrimario,
            'hay más de un elemento con el relleno de la acción principal en el formulario'
        ).toBe(1);

        // 3) La barra está pegada al borde inferior (ancho completo, con su línea) y no se mueve al
        //    recorrer el formulario: es lo que promete el dibujo.
        const barra = page.getByTestId('wish-form-bar');
        const medirBarra = async () => {
            const caja = await barra.boundingBox();
            if (!caja) throw new Error('La barra de guardado no se puede medir.');
            return caja;
        };

        const antes = await medirBarra();
        expect(antes.width, 'la barra no ocupa el ancho de la pantalla').toBeGreaterThanOrEqual(360 - 1);
        expect(
            antes.y + antes.height,
            'la barra no está pegada al borde inferior'
        ).toBeGreaterThanOrEqual(800 - 2);
        expect(
            await barra.evaluate((el) => getComputedStyle(el).borderTopWidth),
            'la barra no lleva la línea superior del artboard'
        ).not.toBe('0px');

        // El puntero al centro del formulario: la rueda va al elemento que hay debajo, y en la
        // esquina superior izquierda solo hay cabecera.
        await page.mouse.move(180, 420);
        await page.mouse.wheel(0, 600);
        await page.waitForTimeout(300);
        const despues = await medirBarra();
        expect(
            Math.abs(despues.y - antes.y),
            'la barra se movió al recorrer el formulario'
        ).toBeLessThanOrEqual(1);
    });
});

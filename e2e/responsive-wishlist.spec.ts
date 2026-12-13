import { test, expect, type Page } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { supabaseAdmin } from './supabase-admin';

async function getUserIdByEmail(email: string) {
    const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ page: 0, perPage: 100 });
    const user = users?.find(u => u.email === email);
    if (!user?.id) throw new Error(`No se encontró userId para ${email}`);
    return user.id;
}

/**
 * Same mobile-first overflow check as `e2e/mobile-layout.spec.ts` (Unit F),
 * kept local here: spec files cannot import each other without Playwright
 * re-collecting the imported file's tests, and a shared helper module is not
 * part of this unit's edit surfaces. Fails naming which surface (html/body)
 * scrolled and which elements stick out, same reporting as the harness spec.
 */
async function expectNoHorizontalOverflow(page: Page, route: string) {
    const state = await page.evaluate(() => {
        function describeElement(el: Element): string {
            let name = el.tagName.toLowerCase();
            if (el.id) name += `#${el.id}`;
            const cls = (el.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.');
            if (cls) name += `.${cls}`;
            const label = el.getAttribute('aria-label') ?? el.getAttribute('data-testid');
            if (label) name += `[${label.slice(0, 40)}]`;
            const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
            if (text) name += ` ${JSON.stringify(text)}`;
            return name;
        }

        function isContentful(el: Element): boolean {
            if (['IMG', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'A'].includes(el.tagName)) return true;
            return el.children.length === 0 && (el.textContent ?? '').trim().length > 0;
        }

        const vw = window.innerWidth;
        const main = document.getElementById('muro-main-content');
        const offenders: string[] = [];
        let scanned = 0;
        for (const el of document.querySelectorAll('body *')) {
            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            scanned++;
            if (!isContentful(el)) continue;
            if (rect.right <= vw + 1 && rect.left >= -1) continue;
            let insideScrollContainer = false;
            for (let ancestor = el.parentElement; ancestor; ancestor = ancestor.parentElement) {
                const sx = getComputedStyle(ancestor).overflowX;
                if (sx === 'auto' || sx === 'scroll') {
                    insideScrollContainer = true;
                    break;
                }
            }
            if (insideScrollContainer) continue;
            offenders.push(`${describeElement(el)} (box ${Math.round(rect.left)}…${Math.round(rect.right)}px, width=${Math.round(rect.width)}px)`);
            if (offenders.length >= 10) break;
        }
        return {
            innerWidth: vw,
            documentScrollWidth: document.documentElement.scrollWidth,
            bodyScrollWidth: document.body.scrollWidth,
            mainFound: !!main,
            mainScrollWidth: main?.scrollWidth ?? -1,
            mainClientWidth: main?.clientWidth ?? -1,
            scanned,
            offenders,
        };
    });
    const offenderHeader = state.offenders.length
        ? `\nElementos con contenido fuera del viewport: ${state.offenders.join('; ')}`
        : '';
    expect(
        state.scanned,
        `${route}: el escáner de overflow no vio ningún elemento renderizado (drift de ruta o selector).`,
    ).toBeGreaterThan(0);
    expect(
        state.mainFound,
        `${route}: el contenedor principal #muro-main-content no existe (drift del layout).`,
    ).toBe(true);
    expect(
        state.offenders,
        `${route}: hay contenido que se sale del viewport.${offenderHeader}`,
    ).toEqual([]);
    expect(
        state.mainScrollWidth,
        `${route}: #muro-main-content.scrollWidth (${state.mainScrollWidth}) > clientWidth + 1 (${state.mainClientWidth + 1}) (contenido recortado por el ScrollView).${offenderHeader}`,
    ).toBeLessThanOrEqual(state.mainClientWidth + 1);
    expect(
        state.documentScrollWidth,
        `${route}: document.documentElement.scrollWidth (${state.documentScrollWidth}) > window.innerWidth + 1 (${state.innerWidth + 1}).${offenderHeader}`,
    ).toBeLessThanOrEqual(state.innerWidth + 1);
    expect(
        state.bodyScrollWidth,
        `${route}: document.body.scrollWidth (${state.bodyScrollWidth}) > window.innerWidth + 1 (${state.innerWidth + 1}).${offenderHeader}`,
    ).toBeLessThanOrEqual(state.innerWidth + 1);
}

test.describe('Lista de Deseos de Amigo Responsiva', () => {
    let createdFriendWish: { userId: string; title: string; id: string } | null = null;

    test.afterEach(async ({ page }) => {
        // Limpiar reservas realizadas durante el test
        const cancelButtons = page.getByText('Cancelar reserva', { exact: true });
        // Hacemos una limpieza secuencial robusta
        while (await cancelButtons.count() > 0) {
            await cancelButtons.first().click();
            await page.waitForTimeout(500);
        }

        if (createdFriendWish) {
            await supabaseAdmin
                .from('wishlist_items')
                .delete()
                .eq('user_id', createdFriendWish.userId)
                .eq('title', createdFriendWish.title);
            createdFriendWish = null;
        }
    });

    test.beforeEach(async ({ page }) => {
        // Asegurar que el amigo tenga al menos un deseo para que el test encuentre "Reservar"
        const friendUserId = await getUserIdByEmail(E2E_CONFIG.secondaryUser.email);
        const friendWishTitle = `Friend Wish ${Date.now()}`;
        const { data: insertedWish, error: insertError } = await supabaseAdmin
            .from('wishlist_items')
            .insert({
                user_id: friendUserId,
                title: friendWishTitle,
                price_numeric: E2E_CONFIG.wishlistItems[0].price,
                currency: 'EUR',
                image_url: null,
                links: [],
                notes: '',
                priority: E2E_CONFIG.wishlistItems[2].priority,
            })
            .select('id')
            .single();

        if (insertError || !insertedWish?.id) {
            // El mensaje importa: si el `user_id` no llega, la columna toma su valor por
            // defecto (`auth.uid()`, nulo con el cliente de servicio) y PostgREST responde
            // «new row violates row-level security policy», que apunta a permisos y no al
            // problema real.
            throw new Error(
                `Error insertando el deseo del amigo (user_id=${friendUserId}, código=${insertError?.code ?? 'sin código'}): ` +
                    `${insertError?.message ?? 'sin id devuelto'}`,
            );
        }
        createdFriendWish = { userId: friendUserId, title: friendWishTitle, id: insertedWish.id };

        // Navegar directo al detalle del grupo E2E (evita fragilidad del tab "Mis grupos")
        const groupId = E2E_CONFIG.group.id;
        await page.goto(`/groups/${groupId}`);
        await expect(page).toHaveURL(new RegExp(`/groups/${groupId}`));

        const friendName = E2E_CONFIG.secondaryUser.displayName;
        // T7b: cada fila de «Participantes» es un enlace con nombre propio («Ver la lista de …»).
        // La etiqueta va **exacta**: por defecto `getByLabel` casa por subcadena, así que
        // «Ver la lista de Juan Perez» también casaría con la de «Juan Perez Ruiz».
        const filaDelAmigo = page.getByLabel(`Ver la lista de ${friendName}`, { exact: true });
        await expect(filaDelAmigo).toBeVisible({ timeout: 10000 });

        // Entrar en la wishlist del miembro
        await filaDelAmigo.click();

        // Verificar que estamos en su lista
        await expect(page).toHaveURL(/\/wishlist\//);
        await expect(page.getByText(`Lista de ${friendName}`)).toBeVisible({ timeout: 15000 });
    });

    test('debe mostrar la barra lateral integrada en escritorio', async ({ page }) => {
        // Forzar viewport de escritorio
        await page.setViewportSize({ width: 1280, height: 800 });
        // El layout depende del umbral de breakpoint (`useIsDesktop`, suscrito a `resize`);
        // recargamos para recalcularlo desde cero.
        await page.reload();

        // En desktop, la ficha de perfil lateral debe estar visible.
        await expect(page.getByText('Detalles y Tallas', { exact: true })).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Talla Camiseta')).toBeVisible({ timeout: 10000 });
    });

    test('el diálogo de reserva de escritorio cabe con sus dos botones y sin solaparse (R3-001)', async ({ page }) => {
        // El fallo que vigila: en el diálogo de escritorio los dos botones de la hoja «¿Lo regalas
        // tú?» comparten una fila y los dos pedían el ancho completo (`w-full`). Dentro de un
        // `flex-row` eso es más que la fila, y como en React Native el `flexShrink` por defecto es
        // `0`, «Ahora no» se salía de la caja y se montaba sobre «Sí, lo regalo yo». jsdom no
        // calcula geometría, así que la regla se fija por clases en
        // `__tests__/wishlist/reserve-sheet-layout.test.tsx` y el tamaño real se mide aquí.
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.reload();

        const card = page.getByTestId(`wishlist-card-${createdFriendWish!.id}`);
        await card.getByText(createdFriendWish!.title, { exact: true }).click();
        await expect(page.getByTestId('wish-detail-modal')).toBeVisible({ timeout: 10000 });

        await page.getByTestId('wish-detail-reserve-button').click();
        await expect(page.getByTestId('reserve-sheet')).toBeVisible({ timeout: 10000 });

        // Los dos botones existen y se ven.
        await expect(page.getByTestId('reserve-sheet-confirm')).toBeVisible();
        await expect(page.getByTestId('reserve-sheet-cancel')).toBeVisible();

        const cajas = await page.evaluate(() => {
            const caja = (testID: string) => {
                const el = document.querySelector(`[data-testid="${testID}"]`);
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return {
                    left: Math.round(r.left * 10) / 10,
                    right: Math.round(r.right * 10) / 10,
                    top: Math.round(r.top * 10) / 10,
                    bottom: Math.round(r.bottom * 10) / 10,
                    width: Math.round(r.width * 10) / 10,
                };
            };
            return {
                sheet: caja('reserve-sheet'),
                confirm: caja('reserve-sheet-confirm'),
                cancel: caja('reserve-sheet-cancel'),
            };
        });

        const { sheet, confirm, cancel } = cajas;
        expect(sheet, 'la hoja de reserva no se midió').not.toBeNull();
        expect(confirm, 'el botón de confirmar no se midió').not.toBeNull();
        expect(cancel, 'el botón de «Ahora no» no se midió').not.toBeNull();

        // 1) Los dos botones caben dentro de la caja del diálogo (con medio píxel de tolerancia por
        // el redondeo subpíxel).
        for (const [nombre, boton] of [
            ['«Sí, lo regalo yo»', confirm!],
            ['«Ahora no»', cancel!],
        ] as const) {
            expect(boton.left, `${nombre} se sale por la izquierda del diálogo`).toBeGreaterThanOrEqual(
                sheet!.left - 0.5,
            );
            expect(boton.right, `${nombre} se sale por la derecha del diálogo`).toBeLessThanOrEqual(
                sheet!.right + 0.5,
            );
            expect(boton.top, `${nombre} se sale por arriba del diálogo`).toBeGreaterThanOrEqual(
                sheet!.top - 0.5,
            );
            expect(boton.bottom, `${nombre} se sale por abajo del diálogo`).toBeLessThanOrEqual(
                sheet!.bottom + 0.5,
            );
        }

        // 2) No se solapan: uno de los dos termina antes de que empiece el otro.
        const separados = cancel!.right <= confirm!.left + 0.5 || confirm!.right <= cancel!.left + 0.5;
        expect(
            separados,
            `«Ahora no» (${cancel!.left}…${cancel!.right}) y «Sí, lo regalo yo» (${confirm!.left}…${confirm!.right}) se solapan`,
        ).toBe(true);

        // 3) Y ninguno pide el ancho entero de la fila: los dos se ajustan a su texto.
        expect(confirm!.width, 'el botón de confirmar ocupa toda la fila').toBeLessThan(sheet!.width / 2);
        expect(cancel!.width, '«Ahora no» ocupa toda la fila').toBeLessThan(sheet!.width / 2);

        // Cerrar sin reservar deja la lista como estaba (no hay nada que limpiar en la base).
        await page.getByTestId('reserve-sheet-cancel').click();
        await expect(page.getByTestId('reserve-sheet')).toHaveCount(0);
    });

    test('la ficha de otra persona ofrece «Editar alias» y la hoja se abre y se cierra sin escribir (T6c)', async ({ page }) => {
        // El alias de persona se edita desde su ficha (S17). Aquí sólo se abre la hoja y se cierra:
        // escribir un alias en la base sembrada cambiaría el nombre que enseñan las demás capturas
        // de la suite (la pestaña «Personas» y esta misma ficha), y esta prueba no necesita medirlo.
        const friendUserId = await getUserIdByEmail(E2E_CONFIG.secondaryUser.email);
        await page.goto(`/wishlist/${friendUserId}`);

        const editar = page.getByTestId('alias-edit-button');
        await expect(editar).toBeVisible({ timeout: 15000 });
        await editar.click();

        const hoja = page.getByTestId('alias-sheet');
        await expect(hoja).toBeVisible({ timeout: 10000 });
        await expect(hoja.getByTestId('alias-sheet-title')).toHaveText(
            `Alias de ${E2E_CONFIG.secondaryUser.displayName}`,
        );
        await expect(hoja.getByText('¿Cómo la llamas tú?')).toBeVisible();
        await expect(hoja.getByLabel('Guardar el alias')).toBeVisible();
        await expect(hoja.getByLabel('Quitar el alias')).toBeVisible();

        // Se cierra con su ✕ (en escritorio el velo también se llama «Cerrar»: se busca dentro).
        await hoja.getByLabel('Cerrar').click();
        await expect(hoja).toHaveCount(0);
        await expect(page).toHaveURL(new RegExp(`/wishlist/${friendUserId}`));
    });

    test('debe mostrar el FAB y el Bottom Sheet en móvil', async ({ page }) => {
        // Forzar viewport móvil
        await page.setViewportSize({ width: 375, height: 667 });
        await page.reload();

        // Original intent of the removed `aside` assertion: the desktop branch
        // of the layout must not render on mobile. It was vacuous — there is no
        // `<aside>` anywhere in app/ or components/ (the desktop sidebar is a
        // `w-80` div inside an `isDesktop &&` gate in app/wishlist/[id]/index.tsx),
        // so `not.toBeVisible()` on a locator with zero matches can never fail.
        // The intent is asserted for real, without test-only hooks, in two parts:
        // 1) the mobile-only info button (rendered only when `!isDesktop`) is
        // present, proving the mobile branch is the one rendered;
        // 2) the desktop sidebar's content ('Detalles y Tallas', only rendered
        // by the desktop `w-80` sidebar while the mobile bottom sheet is still
        // closed here) does not appear at all — falsifiable because if that
        // branch ever leaked into mobile, this exact line turns the test red.
        // 3) plus the shared mobile-first check: the route must not scroll
        // horizontally at this viewport.
        const infoButton = page.getByTestId('wishlist-profile-info-button');
        await expect(infoButton).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Detalles y Tallas', { exact: true })).toHaveCount(0);
        await expectNoHorizontalOverflow(page, '/wishlist/[id] (rama móvil)');

        // Abrir el Bottom Sheet
        await infoButton.click({ force: true });

        // Verificar que el panel de información se muestra
        const sheetTitle = page.getByText('Información', { exact: true });
        await expect(sheetTitle.first()).toBeVisible({ timeout: 10000 });
        await expect(page.getByText('Tallas')).toBeVisible({ timeout: 10000 });

        // Cerrar el bottom sheet. Antes se localizaba por el glifo de texto «✕»
        // y se pulsaba con un `click()` a nivel de DOM (`evaluate`), que era la
        // única forma de esquivar la animación de entrada de la hoja: la
        // aserción de visibilidad de arriba pasa en cuanto el texto existe, con
        // la hoja todavía deslizándose. Desde la Unidad U6 el glifo es un icono
        // Feather, así que el botón lleva un testID estable («info-sheet-close»)
        // y se pulsa con un click NORMAL: Playwright espera a que el elemento
        // esté quieto y clickeable, con lo que además se comprueba de verdad
        // que un usuario puede pulsarlo. Con `force: true` la corrida fallaba
        // con «Element is outside of the viewport», porque `force` salta la
        // espera de estabilidad y calcula el punto con la caja a mitad de
        // animación (medida real: 44x44 en y=207 una vez asentada).
        const closeButton = page.getByTestId('info-sheet-close');
        await closeButton.click();

        // El contenido debería desaparecer
        await expect(sheetTitle).not.toBeVisible({ timeout: 10000 });
    });

    test('debe abrir el detalle al hacer clic en un deseo', async ({ page }) => {
        const card = page.getByTestId(`wishlist-card-${createdFriendWish!.id}`);
        await card.getByText(createdFriendWish!.title, { exact: true }).click();

        await expect(page.getByTestId('wish-detail-modal')).toBeVisible({ timeout: 10000 });
        await expect(page.getByTestId('wish-detail-title')).toHaveText(createdFriendWish!.title);

        // El detalle rediseñado (T5a) dice de qué lista viene y, en escritorio, para quién es: son
        // las dos anclas de contenido que el artboard 08 pone alrededor de la ficha. Se acotan al
        // modal porque la propia lista ya repite el nombre en su cabecera.
        const modal = page.getByTestId('wish-detail-modal');
        await expect(
            modal.getByText(`De la lista de ${E2E_CONFIG.secondaryUser.displayName}`),
        ).toBeVisible();
        await expect(modal.getByText('Para quién es', { exact: true })).toBeVisible();
        await expect(modal.getByTestId(`wish-detail-price-${createdFriendWish!.id}`)).toBeVisible();
    });

    test('el atrás CIERRA el detalle en vez de sacar de la aplicación', async ({ page }) => {
        // El fallo que esto vigila, medido en Android con la PWA instalada: abrir el
        // detalle es un **modal**, no una ruta, así que NO añade entrada de
        // historial. Sin el arreglo, el gesto de atrás se comía la entrada
        // anterior —que está fuera de la app— y el usuario acababa fuera de la
        // aplicación, o con una ventana negra sin barra de direcciones de la que
        // sólo se salía reiniciando.
        const card = page.getByTestId(`wishlist-card-${createdFriendWish!.id}`);
        await card.getByText(createdFriendWish!.title, { exact: true }).click();
        await expect(page.getByTestId('wish-detail-modal')).toBeVisible({ timeout: 10000 });

        const urlAntes = page.url();

        // `history.back()` en lugar de `page.goBack()`: lo que hace el gesto es un
        // `popstate` **en el mismo documento**, y `page.goBack` espera una
        // navegación de documento que aquí no ocurre.
        await page.evaluate(() => window.history.back());

        // Se cierra el detalle…
        await expect(page.getByTestId('wish-detail-modal')).not.toBeVisible({ timeout: 10000 });
        // …y seguimos DENTRO de la app, en la misma lista y con la misma URL.
        await expect(page).toHaveURL(urlAntes);
        await expect(page.getByText(`Lista de ${E2E_CONFIG.secondaryUser.displayName}`)).toBeVisible({
            timeout: 10000,
        });
    });

    test('debe permitir reservar un artículo en la vista de amigo', async ({ page }) => {
        const card = page.getByTestId(`wishlist-card-${createdFriendWish!.id}`);
        await expect(card.getByText(createdFriendWish!.title, { exact: true })).toBeVisible();
        const reserveBtn = card.getByTestId('wish-reserve-button');
        await expect(reserveBtn).toBeVisible();
        await reserveBtn.click();

        // La tarjeta ya no reserva de un toque: la hoja «¿Lo regalas tú?» pide confirmación
        // (08 · P2, S16). Cancelarla no debe reservar nada.
        const sheet = page.getByTestId('reserve-sheet');
        await expect(sheet).toBeVisible({ timeout: 10000 });
        await sheet.getByTestId('reserve-sheet-cancel').click();
        await expect(sheet).not.toBeVisible({ timeout: 10000 });
        await expect(card.getByTestId('wish-reserve-button')).toBeVisible();

        await reserveBtn.click();
        await expect(sheet).toBeVisible({ timeout: 10000 });
        await sheet.getByTestId('reserve-sheet-confirm').click();

        await expect(card.getByText(/Reservado por ti/i)).toBeVisible({ timeout: 15000 });
        await expect(card.getByTestId('wish-cancel-reserve-button')).toBeVisible();
    });

    test('el detalle dice el estado de la reserva con palabras y la deshace sin confirmar', async ({ page }) => {
        // 08 · P1, P3, T5b: la barra fija del detalle ofrece «Lo regalo yo», la hoja confirma, y
        // después el aviso verde dice «Lo regalas tú» con «Dejar de reservarlo» — que se deshace de
        // un toque, sin hoja (decisión del propietario en S16).
        const card = page.getByTestId(`wishlist-card-${createdFriendWish!.id}`);
        await card.getByText(createdFriendWish!.title, { exact: true }).click();
        await expect(page.getByTestId('wish-detail-modal')).toBeVisible({ timeout: 10000 });

        const modal = page.getByTestId('wish-detail-modal');
        await expect(modal.getByText('Lo regalo yo')).toBeVisible();
        await expect(
            modal.getByText('Solo tú verás «Lo regalas tú». El grupo solo verá que está reservado.'),
        ).toBeVisible();

        await modal.getByTestId('wish-detail-reserve-button').click();
        await expect(page.getByTestId('reserve-sheet')).toBeVisible({ timeout: 10000 });
        await page.getByTestId('reserve-sheet-confirm').click();

        await expect(modal.getByTestId('wish-detail-reserved-by-me')).toHaveText(/Lo regalas tú/, {
            timeout: 15000,
        });
        // Sin fecha de reserva: el propietario descartó «Reservado el <fecha>» (S16).
        await expect(modal.getByText(/Reservado el/)).toHaveCount(0);

        await modal.getByTestId('wish-detail-cancel-reserve-button').click();
        await expect(page.getByTestId('reserve-sheet')).toHaveCount(0);
        await expect(modal.getByTestId('wish-detail-reserve-button')).toBeVisible({ timeout: 15000 });
    });
});

/**
 * Mi lista en el marco de escritorio (T4a · S4, S13).
 *
 * Qué vigila: el bloque de contenido que pinta `components/ResponsiveLayout.tsx` para **todas** las
 * pestañas. Llevaba `self-stretch`, que gana a la alineación del `ScrollView` (`alignItems: center`),
 * así que en cualquier pantalla de más de 1 024 px el contenido quedaba pegado al borde izquierdo
 * con la mitad derecha vacía —lo que reportó el propietario en su monitor de 27"— y su tope de
 * `max-w-5xl` (1 024 px) era además más estrecho que el marco de escritorio del artboard
 * (`design/rediseno-muro/05-mi-lista.html`: `.ml-dt-main{width:1200px}`).
 *
 * Los números que se miden son los del artboard: 1 280 px de caja con 40 px de aire a cada lado
 * (1 200 px de contenido), centrada. A 1 280 el bloque ocupa todo el ancho disponible y Mi lista
 * sigue con su rejilla de **dos columnas** y la barra lateral de **320 px** a la derecha.
 *
 * Se siembran tres deseos propios en el test y se borran al terminar: la lista de la cuenta E2E la
 * tocan otros specs (borrar deseos, «Ya lo tengo») y la rejilla necesita al menos dos tarjetas para
 * decir algo.
 */
const ANCHO_MAXIMO_DEL_MARCO = 1280;
/** Hueco entre la caja del contenido y el borde de la ventana, que el artboard fija en 40 px. */
const AIRE_DEL_MARCO = 40;

async function contentFrameState(page: Page) {
    return page.evaluate(() => {
        const el = document.querySelector('[data-testid="app-content"]');
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return {
            innerWidth: window.innerWidth,
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            maxWidth: style.maxWidth,
            paddingLeft: parseFloat(style.paddingLeft),
            paddingRight: parseFloat(style.paddingRight),
        };
    });
}

/** Caja de cada tarjeta de la lista propia, para ver en qué fila cayó (dos columnas = dos por fila). */
async function wishCardBoxes(page: Page) {
    return page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-testid^="wishlist-card-"]')).map((el) => {
            const rect = el.getBoundingClientRect();
            return {
                testID: el.getAttribute('data-testid') ?? '',
                top: Math.round(rect.top),
                left: Math.round(rect.left),
                right: Math.round(rect.right),
                width: Math.round(rect.width),
            };
        }),
    );
}

test.describe('Mi lista · marco de escritorio (T4a)', () => {
    let sembrados: string[] = [];

    async function sembrarDeseosPropios() {
        const userId = await getUserIdByEmail(E2E_CONFIG.user.email);
        const marca = Date.now();
        const { data, error } = await supabaseAdmin
            .from('wishlist_items')
            .insert(
                [1, 2, 3].map((n) => ({
                    user_id: userId,
                    title: `T4a marco ${n} ${marca}`,
                    price_numeric: n * 10,
                    currency: 'EUR',
                    image_url: null,
                    links: [],
                    notes: '',
                    priority: 'medium',
                })),
            )
            .select('id');
        if (error || !data || data.length !== 3) {
            throw new Error(
                `No se pudieron sembrar los deseos del marco (user_id=${userId}): ${error?.message ?? 'sin id devuelto'}`,
            );
        }
        sembrados = data.map((row: { id: string }) => row.id);
    }

    test.beforeEach(async () => {
        await sembrarDeseosPropios();
    });

    test.afterEach(async () => {
        if (sembrados.length) {
            await supabaseAdmin.from('wishlist_items').delete().in('id', sembrados);
            sembrados = [];
        }
    });

    /** Abre Mi lista con la lista ya cargada: la barra lateral sólo existe con los datos en pantalla. */
    async function abrirMiLista(page: Page) {
        await page.goto('/?tab=wishlist');
        // La cabecera de la pestaña, por su papel de encabezado: desde T8 la etiqueta «Mi lista»
        // también está en la tablist de escritorio (S20, L77), así que buscar sólo por texto daría
        // dos nodos y esperaría al que ya estaba.
        await expect(page.getByRole('heading', { name: 'Mi lista', exact: true })).toBeVisible({ timeout: 20000 });
        await expect(page.getByTestId('wishlist-sidebar')).toBeVisible({ timeout: 20000 });
        await expect(page.getByTestId(`wishlist-card-${sembrados[0]}`)).toBeVisible({ timeout: 20000 });
    }

    test('a 2 560 px el contenido va centrado y no pasa de 1 280 px', async ({ page }) => {
        await page.setViewportSize({ width: 2560, height: 1440 });
        await abrirMiLista(page);

        const frame = await contentFrameState(page);
        expect(frame, 'el marco del contenido ([data-testid="app-content"]) no existe (drift del layout).').not.toBeNull();

        // No vacuo: la ventana es de verdad la que se pide.
        expect(frame!.innerWidth, 'el viewport no es de 2 560 px: la medida no diría nada.').toBe(2560);
        expect(frame!.width, 'el bloque de contenido no se pintó (ancho 0).').toBeGreaterThan(0);

        const huecoIzquierda = frame!.left;
        const huecoDerecha = frame!.innerWidth - frame!.right;
        expect(
            Math.abs(huecoIzquierda - huecoDerecha),
            `el contenido no está centrado: ${huecoIzquierda} px a la izquierda y ${huecoDerecha} px a la derecha.`,
        ).toBeLessThanOrEqual(4);
        expect(
            frame!.width,
            `el bloque de contenido mide ${frame!.width} px y no debería pasar de ${ANCHO_MAXIMO_DEL_MARCO} px.`,
        ).toBeLessThanOrEqual(ANCHO_MAXIMO_DEL_MARCO);
        expect(
            frame!.width,
            'el bloque de contenido ocupa todo el ancho de la ventana (de borde a borde).',
        ).toBeLessThan(frame!.innerWidth);
        // El aire del artboard sigue ahí dentro de la caja: 1 200 px útiles de los 1 280 de caja.
        expect(frame!.paddingLeft).toBe(AIRE_DEL_MARCO);
        expect(frame!.paddingRight).toBe(AIRE_DEL_MARCO);
    });

    test('a 1 280 px Mi lista sigue en dos columnas con su barra lateral de 320 px', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await abrirMiLista(page);

        const cartas = await wishCardBoxes(page);
        expect(cartas.length, 'no hay tarjetas en Mi lista: el test no mediría la rejilla.').toBeGreaterThanOrEqual(2);

        // Dos columnas: la primera fila la forman exactamente dos tarjetas, a la misma altura.
        const primeraFila = cartas.filter((carta) => Math.abs(carta.top - cartas[0].top) <= 2);
        expect(
            primeraFila.length,
            `la primera fila tiene ${primeraFila.length} tarjetas (${primeraFila.map((c) => c.testID).join(', ')}); ` +
                'en escritorio deben ser dos columnas.',
        ).toBe(2);

        // Y la barra lateral, a la derecha de la lista y con los 320 px del artboard.
        const barra = await page.getByTestId('wishlist-sidebar').boundingBox();
        expect(barra, 'la barra lateral de escritorio no tiene caja.').not.toBeNull();
        expect(Math.round(barra!.width), 'la barra lateral no mide los 320 px del artboard.').toBe(320);
        expect(
            Math.round(barra!.x),
            'la barra lateral no está a la derecha de la lista.',
        ).toBeGreaterThan(primeraFila[0].left + primeraFila[0].width);

        // El marco tampoco se sale a lo ancho en el ancho de referencia del artboard.
        await expectNoHorizontalOverflow(page, '/?tab=wishlist (1 280)');
    });
});

import { test, expect, type Page, type Locator } from '@playwright/test';
import { E2E_CONFIG } from './config';
import { CAMPO_TITULO_DEL_DESEO, abrirFormularioDeDeseo } from './helpers/nuevo-deseo';

/**
 * Mobile verification harness (`feat/mobile-first`, Unit F).
 *
 * This app is a mobile-first PWA served from GitHub Pages (`expo export
 * --platform web`): phones are the primary target, desktop must not break.
 * These specs hold the mobile-first line at a 360×640 viewport (narrow phone)
 * so nobody can regress it again:
 *
 *   1. no horizontal overflow on the stable routes, including content clipped
 *      by the RNW ScrollView (`#muro-main-content` has `overflow-x: hidden`
 *      and `app/+html.tsx` resets `body` to `overflow: hidden`, so a document
 *      scrollWidth check alone is vacuous here);
 *   2. interactive elements ≥ 24×24 CSS px, form controls with `font-size`
 *      ≥ 16px (the iOS Safari focus-zoom trigger) and the primary actions
 *      ≥ 44×44 (dock tabs, wish FAB, wish form save);
 *   3. on touch-enabled projects, no interactive element left invisible at
 *      rest (opacity product of the ancestor chain is 0 — the hover-only
 *      affordance pattern).
 *
 * Anti-vacuity guards: every scanner asserts it actually saw elements
 * (`expect…toBeGreaterThan(0)`), so selector/route drift fails loudly instead
 * of silently turning the check green — exactly the trap the audit caught in
 * `responsive-wishlist.spec.ts` (there is no `<aside>` anywhere).
 *
 * The `setup` project supplies the authenticated storage state, the same way
 * `wishlist.spec.ts` and `responsive-wishlist.spec.ts` consume it. Everything
 * here is read-only: no database writes, no form submissions.
 */

// 360×640: narrow phone width, the width the audit used when the identified
// narrow-screen risks were measured.
test.use({ viewport: { width: 360, height: 640 } });

const INTERACTIVE_SELECTOR =
    'button, [role="button"], [role="link"], a[href], ' +
    'input:not([type="hidden"]), select, textarea, ' +
    // react-native-web Pressable emits no role unless accessibilityRole is
    // set, but it always renders tabIndex="0" on web: this catches the
    // unlabeled/descriptive-less Pressables (member cards, back buttons,
    // sort chips) the role/a/href hooks miss.
    '[tabindex]:not([tabindex="-1"]), [aria-label]';

/** Half-pixel tolerance to absorb sub-pixel rounding in getBoundingClientRect. */
const RECT_EPSILON = 0.5;

interface InteractiveReport {
    name: string;
    width: number;
    height: number;
    fontSize: string;
    // For <input> elements, the resolved `type` ('' for every other tag). The
    // text-size check only cares about controls a user types into: a checkbox or
    // a radio carries no text to zoom, so it must not turn that check red.
    inputType: string;
    // Product of the computed opacity of the element and all its ancestors up
    // to body: a wrapper with `opacity: 0` hides the subtree just as surely as
    // opacity on the element itself, so the scan uses the chain product.
    opacityProduct: number;
}

/**
 * Horizontal overflow state of the page. Because RNW's ScrollView clips
 * (`overflow-x: hidden`) and `app/+html.tsx` sets `body { overflow: hidden }`,
 * overflowed content does NOT extend the document scrollable width, so the
 * document/body scrollWidth comparisons are only a first, weak signal; the
 * real signal is (a) #muro-main-content scrollWidth vs clientWidth and
 * (b) the offender scan below.
 *
 * Offender rule (explicit, kept next to the code that enforces it):
 *   - an offender is a *contentful* element — a leaf element (no child
 *     elements) carrying text, or any form control / link / button / image;
 *   - whose measured box crosses either viewport edge
 *     (`right > innerWidth + 1` or `left < -1`);
 *   - EXCEPT elements inside an ancestor that scrolls horizontally by itself
 *     (`overflow-x: auto|scroll`) — their overflow is intentional inner
 *     scrolling, not page breakage;
 *   - backdrops/clippers/empty wrappers are exempt because they carry no
 *     readable content; whenever real content overflows, its leaf element
 *     crosses the same edge and is reported (bounding rects are not clipped
 *     by ancestors, so overflow-hidden wrappers cannot hide offenders from
 *     this measurement).
 */
function getOverflowState(page: Page) {
    return page.evaluate(() => {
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

        function scrollsHorizontally(el: Element): boolean {
            const style = getComputedStyle(el);
            return style.overflowX === 'auto' || style.overflowX === 'scroll';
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
                if (scrollsHorizontally(ancestor)) {
                    insideScrollContainer = true;
                    break;
                }
            }
            if (insideScrollContainer) continue;
            offenders.push(
                `${describeElement(el)} (box ${Math.round(rect.left)}…${Math.round(rect.right)}px, width=${Math.round(rect.width)}px, viewport=${vw}px)`,
            );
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
}

type OverflowState = Awaited<ReturnType<typeof getOverflowState>>;

/**
 * Assert the page does not overflow horizontally at the mobile viewport, on
 * all four signals: html/body scrollWidth, the main RNW ScrollView container
 * (where RNW's overflow-x: hidden clips instead of scrolling), and the
 * contentful-element offender scan. Retries briefly with `toPass` so
 * enter/animation transitions cannot produce transient measurements; on final
 * failure the last error, with the full offender report, is what fails the
 * test.
 */
async function expectNoHorizontalOverflow(page: Page, route: string) {
    await expect(async () => {
        const state: OverflowState = await getOverflowState(page);
        expect(
            state.scanned,
            `${route}: el escáner de overflow no vio ningún elemento renderizado (drift de ruta o selector).`,
        ).toBeGreaterThan(0);
        expect(
            state.mainFound,
            `${route}: el contenedor principal #muro-main-content no existe (drift del layout).`,
        ).toBe(true);
        const offenderHeader = state.offenders.length
            ? `\nElementos con contenido fuera del viewport (o el contenedor principal se desborda): ${state.offenders.join('; ')}`
            : '';
        expect(
            state.offenders,
            `${route}: hay contenido que se sale del viewport a 360px.${offenderHeader}`,
        ).toEqual([]);
        expect(
            state.mainScrollWidth,
            `${route}: #muro-main-content.scrollWidth (${state.mainScrollWidth}) > clientWidth + 1 (${state.mainClientWidth + 1}) a 360px (contenido recortado por el ScrollView).${offenderHeader}`,
        ).toBeLessThanOrEqual(state.mainClientWidth + 1);
        expect(
            state.documentScrollWidth,
            `${route}: document.documentElement.scrollWidth (${state.documentScrollWidth}) > window.innerWidth + 1 (${state.innerWidth + 1}) a 360px.${offenderHeader}`,
        ).toBeLessThanOrEqual(state.innerWidth + 1);
        expect(
            state.bodyScrollWidth,
            `${route}: document.body.scrollWidth (${state.bodyScrollWidth}) > window.innerWidth + 1 (${state.innerWidth + 1}) a 360px.${offenderHeader}`,
        ).toBeLessThanOrEqual(state.innerWidth + 1);
    }).toPass({ timeout: 10_000, intervals: [250] });
}

/**
 * Collect every interactive element box that is actually rendered and
 * hit-testable: skipping display:none / visibility:hidden / zero-size boxes
 * (they are not touchable) and elements under `pointer-events: none` (their
 * container swallows no taps). Only "innermost" matches are reported (elements
 * that contain no further matched element), so a button and its icon span are
 * not double-counted and containers like a labelled tablist are not treated
 * as tap targets themselves.
 */
function getInteractiveBoxes(page: Page): Promise<InteractiveReport[]> {
    return page.evaluate((sel) => {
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

        function opacityChainProduct(el: Element): number {
            let product = 1;
            for (let node: Element | null = el; node; node = node.parentElement) {
                product *= parseFloat(getComputedStyle(node).opacity) || 0;
                if (product === 0) break;
            }
            return product;
        }

        const all = Array.from(document.querySelectorAll<HTMLElement>(sel));
        const innermost = all.filter((el) => !el.querySelector(sel));
        const results: InteractiveReport[] = [];
        for (const el of innermost) {
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') continue;
            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            results.push({
                name: describeElement(el),
                width: rect.width,
                height: rect.height,
                fontSize: style.fontSize,
                inputType: el instanceof HTMLInputElement ? el.type || 'text' : '',
                opacityProduct: opacityChainProduct(el),
            });
        }
        return results;
    }, INTERACTIVE_SELECTOR);
}

/** Fail naming every interactive element below 24×24 CSS px on this route. */
async function expectTapTargetsAtLeast24(page: Page, route: string) {
    await expect(async () => {
        const boxes = await getInteractiveBoxes(page);
        expect(
            boxes.length,
            `${route}: el escáner de objetivos táctiles no vio ningún elemento interactivo (drift de ruta o selector).`,
        ).toBeGreaterThan(0);
        const tooSmall = boxes
            .filter((box) => box.width < 24 - RECT_EPSILON || box.height < 24 - RECT_EPSILON)
            .map((box) => `${box.name} (${box.width.toFixed(1)}×${box.height.toFixed(1)}px)`);
        expect(
            tooSmall,
            `${route}: elementos interactivos por debajo de 24×24 CSS px (tap targets demasiado pequeños; las unidades C/D deben corregirlos):\n - ${tooSmall.join('\n - ')}`,
        ).toEqual([]);
    }).toPass({ timeout: 10_000, intervals: [250] });
}

/** Visible form controls must render at ≥ 16px or iOS Safari zooms on focus. */
async function expectFormFontSizeAtLeast16(page: Page, route: string) {
    // Only controls a user types into can trigger the iOS focus zoom: a
    // checkbox, radio, range, colour or file input has no text to zoom, so
    // measuring its font-size would fail for a reason that does not exist on a
    // phone. `select` stays in scope: it renders text the user reads and picks.
    const NON_TEXT_INPUT_TYPES = new Set([
        'checkbox',
        'radio',
        'range',
        'color',
        'file',
        'button',
        'submit',
        'reset',
        'image',
    ]);
    await expect(async () => {
        const boxes = await getInteractiveBoxes(page);
        const formControls = boxes.filter(
            (box) =>
                /^(input|select|textarea)([.#[]|$)/.test(box.name) &&
                !NON_TEXT_INPUT_TYPES.has(box.inputType),
        );
        // Anti-vacuity guard: with no form open this route holds zero form
        // controls and the check would be a green no-op — the blocker the
        // independent verifier caught. Every caller must have opened its
        // input surfaces first; a guard failure names the drift.
        expect(
            formControls.length,
            `${route}: el escáner de tipografía no vio ningún input/select/textarea (¿la superficie con inputs se abrió de verdad?, ¿el selector de elementos interactivos cambió?).`,
        ).toBeGreaterThan(0);
        const offenders = formControls
            .filter((box) => parseFloat(box.fontSize) < 16)
            .map((box) => `${box.name} (fontSize=${box.fontSize})`);
        expect(
            offenders,
            `${route}: hay form controls con font-size < 16px (iOS Safari hace zoom de página al enfocar):\n - ${offenders.join('\n - ')}`,
        ).toEqual([]);
    }).toPass({ timeout: 10_000, intervals: [250] });
}

/**
 * One primary action by accessible name must be ≥ 44×44. The labels are the
 * real Spanish accessibilityLabels verified in the code: the mobile dock tabs
 * (`ResponsiveLayout.tsx`: 'Mi lista' / 'Personas' / 'Avisos' / 'Perfil'),
 * the wish primary action and the wish form save (`WishListTab.tsx`: 'Añadir
 * un deseo' / 'Guardar deseo').
 */
async function expectPrimaryActionAtLeast44(route: string, label: string, locator: Locator) {
    const count = await locator.count();
    expect(
        count,
        `${route}: acción primaria «${label}» (role=button, name=${label}) no encontrada (drift de ruta o de etiqueta).`,
    ).toBeGreaterThan(0);
    const box = await locator.first().boundingBox();
    expect(
        box,
        `${route}: acción primaria «${label}» no visible/encontrada (role=button, name=${label}).`,
    ).not.toBeNull();
    // The numeric comparison, explicit so the failure names the measured axis.
    expect(
        box!.width,
        `${route}: la acción primaria «${label}» mide ${box!.width.toFixed(1)}px de ancho; debe ser ≥ 44.`,
    ).toBeGreaterThanOrEqual(44 - RECT_EPSILON);
    expect(
        box!.height,
        `${route}: la acción primaria «${label}» mide ${box!.height.toFixed(1)}px de alto; debe ser ≥ 44.`,
    ).toBeGreaterThanOrEqual(44 - RECT_EPSILON);
}

/**
 * Caja medible del elemento que realmente pinta el nombre del grupo fixture
 * (`GroupCard.tsx`, Text con clamp de líneas — 1 línea en escritorio, 2 en
 * móvil desde la decisión del propietario).
 *
 * Historia: la primera versión de este detector buscaba un estilo de clamp
 * concreto (`white-space: nowrap` / `text-overflow: ellipsis`) y medía el
 * `scrollWidth` de esa caja. Con el clamp de 2 líneas de RNW (`display:
 * -webkit-box`, `overflow: clip`, `-webkit-line-clamp`) ese lookup se
 * desactiva — y su propio comentario prohibía confiarse como pase —, así que
 * esta versión NO depende de ningún estilo concreto: localiza el elemento
 * con el nombre y mide ambos ejes contra su propia caja.
 *
 * Verificado empíricamente en Chromium Edge (mismo motor Blink que el
 * proyecto `chromium` de CI) con una página de prueba: una caja con
 * `-webkit-line-clamp: 2` y `overflow: clip` cuyo texto necesita 3+ líneas
 * reporta `scrollHeight` (168) > `clientHeight` (48); una caja con ellipsis
 * de 1 línea reporta `scrollWidth` (222) > `clientWidth` (100); y cuando el
 * texto cabe, ambos ejes empatan. `scrollWidth`/`scrollHeight` exponen el
 * overflow de layout aunque el navegador recorte el pintado.
 */
interface GroupNameBoxState {
    found: number;
    hint: string;
    text: string;
    scrollWidth: number;
    clientWidth: number;
    scrollHeight: number;
    clientHeight: number;
    rectWidth: number;
    rectHeight: number;
}

function groupNameBoxState(page: Page, name: string): Promise<GroupNameBoxState> {
    return page.evaluate((name) => {
        const describeElement = (el: Element) =>
            `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '')
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 3)
                .join('.')}`;
        // El elemento que pinta el nombre: RNW renderiza Text como un div
        // con el texto directamente dentro, así que la hoja con el nombre
        // exacto es la propia caja del clamp.
        const leaves = Array.from(document.querySelectorAll('*')).filter(
            (el) => el.children.length === 0 && (el.textContent ?? '').trim() === name,
        );
        if (leaves.length === 0) {
            return {
                found: 0,
                hint: '',
                text: '',
                scrollWidth: -1,
                clientWidth: -1,
                scrollHeight: -1,
                clientHeight: -1,
                rectWidth: 0,
                rectHeight: 0,
            } satisfies GroupNameBoxState;
        }
        const el = leaves[0] as HTMLElement;
        const rect = el.getBoundingClientRect();
        return {
            found: leaves.length,
            hint: describeElement(el),
            text: (el.textContent ?? '').trim(),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            rectWidth: rect.width,
            rectHeight: rect.height,
        } satisfies GroupNameBoxState;
    }, name);
}

/**
 * Deja delante la vista «Grupos» de la pestaña «Personas» (T6a · 07).
 *
 * En móvil la pestaña abre en «Personas» (o en la última vista guardada) y los grupos están a un
 * toque; en escritorio (a partir de 769 px) las dos columnas se ven a la vez y no hay selector
 * (D1). La misma disciplina que en `groups-navigation.spec.ts`: se esperan las dos formas y se
 * decide después, nunca se decide con el HTML del servidor todavía en pantalla.
 */
async function abrirVistaGrupos(page: Page) {
    const selectorGrupos = page.getByRole('tab', { name: 'Grupos' });
    const columnaEscritorio = page.getByRole('heading', { name: 'Tus grupos' });

    await expect(selectorGrupos.or(columnaEscritorio).first()).toBeVisible({ timeout: 15000 });

    if ((await selectorGrupos.count()) > 0) {
        await selectorGrupos.first().click();
    }
}

/**
 * Anchor waits: the same stability observables the existing specs use.
 */
async function waitAppShellLoaded(
    page: Page,
    route: '/' | '/?tab=inicio' | '/?tab=wishlist' | '/?tab=groups' | '/?tab=profile',
) {
    await page.goto(route);

    if (route === '/?tab=groups') {
        // La pestaña se llama «Personas» desde T6a: primero se espera a que la pantalla esté
        // cargada (su recuento) y después se deja delante la vista «Grupos».
        await expect(page.getByTestId('personas-count')).toBeVisible({ timeout: 15000 });
        await abrirVistaGrupos(page);
        await expect(page.getByLabel(/^Opciones del grupo /).first()).toBeVisible({ timeout: 15000 });
        await expect(page.getByText(/Cargando/i)).not.toBeVisible();
        return;
    }

    // T10a: la portada aterriza en Inicio; «Mi lista» se pide con su `?tab=wishlist` de siempre.
    const anchor =
        route === '/?tab=profile'
            ? page.getByText('Elige qué quieres cambiar.') // el índice del perfil es visible directamente
            : route === '/?tab=wishlist'
              ? page.getByLabel('Añadir un deseo')
              : page.getByRole('heading', { name: 'Tu lista de deseos' });
    await expect(anchor).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Cargando/i)).not.toBeVisible();
}

async function gotoGroupDetail(page: Page): Promise<string> {
    const groupId = E2E_CONFIG.group.id;
    await page.goto(`/groups/${groupId}`);
    await expect(page).toHaveURL(new RegExp(`/groups/${groupId}`));
    await expect(page.getByText(E2E_CONFIG.group.name).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Cargando/i)).not.toBeVisible();
    return `/groups/${E2E_CONFIG.group.id}`;
}

/**
 * Abre la pestaña «Avisos» desde donde esté la app y espera a la pantalla (T8c · 09 · S20, S21).
 *
 * El nombre accesible de la pestaña lleva el número de sin leer en palabras («Avisos, 2 sin leer»)
 * cuando lo hay y es «Avisos» cuando no (09 · nota 4), así que se busca por el prefijo y nunca por
 * el número: el fixture puede tener avisos pendientes o no, y la prueba no depende de ello.
 *
 * En el móvil la pestaña es un `button` del dock; en escritorio, un `tab` de la tablist. La pestaña
 * es **estado**, como las otras tres: tocarla pinta su pantalla y no cambia el pathname (el `?tab=`
 * sólo se lee al cargar la portada, ver `app/index.tsx`), así que lo que se espera es la pantalla.
 * El `?tab=avisos` de S21 se comprueba en la prueba de la pestaña, abriendo la dirección.
 */
async function abrirPestanaAvisos(page: Page): Promise<void> {
    const pestana = page
        .getByRole('button', { name: /^Avisos(,|$)/ })
        .or(page.getByRole('tab', { name: /^Avisos(,|$)/ }))
        .filter({ visible: true })
        .first();

    await pestana.click();
    await expect(page.getByRole('heading', { name: 'Avisos', exact: true })).toBeVisible({ timeout: 15000 });
}

test.describe('Diseño móvil a 360px', () => {
    test('no horizontal overflow on the main in-app routes at 360px', async ({ page }) => {
        await waitAppShellLoaded(page, '/');
        await expectNoHorizontalOverflow(page, '/ (Inicio)');

        await waitAppShellLoaded(page, '/?tab=wishlist');
        await expectNoHorizontalOverflow(page, '/?tab=wishlist');

        await waitAppShellLoaded(page, '/?tab=groups');
        await expectNoHorizontalOverflow(page, '/?tab=groups');

        await waitAppShellLoaded(page, '/?tab=profile');
        await expectNoHorizontalOverflow(page, '/?tab=profile');

        // T8c: la cuarta pestaña (09, S20) es una ruta más del armazón y también se mide a 360 px,
        // con cuatro botones en el dock.
        await abrirPestanaAvisos(page);
        await expectNoHorizontalOverflow(page, '/?tab=avisos');

        await gotoGroupDetail(page);
        await expectNoHorizontalOverflow(page, `/groups/${E2E_CONFIG.group.id}`);

        // T7f: los avisos del grupo son una pantalla (04 · P3), no un modal; desde T7d se llega por
        // la hoja «Opciones» del ⋮ de la ficha. La hoja y la pantalla también se miden a 360 px.
        await page.getByLabel(/^Opciones del grupo /).click();
        await expectNoHorizontalOverflow(page, `/groups/${E2E_CONFIG.group.id} (opciones abiertas)`);
        await page.getByLabel('Avisos de este grupo').click();
        await expect(page).toHaveURL(new RegExp(`/groups/${E2E_CONFIG.group.id}/avisos`));
        await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible({ timeout: 15000 });
        await expectNoHorizontalOverflow(page, `/groups/${E2E_CONFIG.group.id}/avisos`);
    });

    test('interactive tap targets are at least 24px on the main in-app routes', async ({ page }) => {
        await waitAppShellLoaded(page, '/');
        await expectTapTargetsAtLeast24(page, '/ (Inicio)');

        await waitAppShellLoaded(page, '/?tab=wishlist');
        await expectTapTargetsAtLeast24(page, '/?tab=wishlist');

        await waitAppShellLoaded(page, '/?tab=groups');
        await expectTapTargetsAtLeast24(page, '/?tab=groups');

        await waitAppShellLoaded(page, '/?tab=profile');
        await expectTapTargetsAtLeast24(page, '/?tab=profile');

        const groupRoute = await gotoGroupDetail(page);
        await expectTapTargetsAtLeast24(page, groupRoute);

        // La pantalla de avisos del grupo (T7f) es toda controles táctiles: interruptores de 48 px y
        // el selector de antelación. Se llega por la hoja «Opciones» (T7d).
        await page.getByLabel(/^Opciones del grupo /).click();
        await page.getByLabel('Avisos de este grupo').click();
        await expect(page).toHaveURL(new RegExp(`/groups/${E2E_CONFIG.group.id}/avisos`));
        await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible({ timeout: 15000 });
        await expectTapTargetsAtLeast24(page, `/groups/${E2E_CONFIG.group.id}/avisos`);
    });

    test('primary actions are at least 44px, including the wish form save', async ({ page }) => {
        const dockTabs = [
            'Inicio',
            'Mi lista',
            'Personas',
            // T8c: la cuarta pestaña. El nombre accesible lleva el número de sin leer cuando lo hay
            // («Avisos, 2 sin leer»), así que `getByRole` casa por subcadena.
            'Avisos',
        ];

        // Home: dock tabs + wish FAB + wish form save button.
        await waitAppShellLoaded(page, '/?tab=wishlist');
        for (const label of dockTabs) {
            await expectPrimaryActionAtLeast44('/?tab=wishlist', label, page.getByRole('button', { name: label }));
        }
        await expectPrimaryActionAtLeast44('/?tab=wishlist', 'Añadir un deseo', page.getByRole('button', { name: 'Añadir un deseo' }));

        // The wish form save button only exists while the form is open
        // (client state, nothing is written to the database); each test gets
        // its own fresh page context, so no teardown is needed afterwards.
        // El «+» pasa antes por la pantalla del enlace y el helper elige «No tengo enlace».
        await abrirFormularioDeDeseo(page);
        const saveButton = page.getByRole('button', { name: 'Guardar deseo' });
        await expect(saveButton).toBeVisible({ timeout: 10000 });
        await expectPrimaryActionAtLeast44('/?tab=wishlist', 'Guardar deseo', saveButton);

        // The dock is the primary action surface of the remaining routes.
        await gotoGroupDetail(page);
        for (const label of dockTabs) {
            await expectPrimaryActionAtLeast44(`/groups/${E2E_CONFIG.group.id}`, label, page.getByRole('button', { name: label }));
        }
    });

    test('form controls render at least 16px on every input surface', async ({ page }) => {
        // 1) /?tab=wishlist: open the wish form via the FAB (same flow
        //    wishlist.spec.ts uses) and scan the form's inputs. El helper recorre el paso nuevo
        //    por `/wishlist/add` («No tengo enlace») y deja el formulario abierto.
        await waitAppShellLoaded(page, '/?tab=wishlist');
        await abrirFormularioDeDeseo(page);
        await expect(page.getByPlaceholder(CAMPO_TITULO_DEL_DESEO)).toBeVisible({ timeout: 10000 });
        await expectFormFontSizeAtLeast16(page, '/?tab=wishlist (formulario abierto)');

        // 2) /profile/datos: el índice del perfil no tiene campos de texto (el dibujo es un botón y
        //    las filas navegan), así que la superficie con inputs es el apartado «Tus datos y
        //    fechas» (T3b): nombre, días, meses y año.
        await page.goto('/profile/datos');
        await expect(page.getByLabel('Tu nombre')).toBeVisible({ timeout: 10000 });
        await expectFormFontSizeAtLeast16(page, '/profile/datos');

        // 3) /?tab=groups: open the rename sheet through the ⋮ of the group row, the
        //    same path a user follows (admin fixture user has every row).
        //    Each hop is self-diagnosing — this exact flow is how CI run
        //    36934213771 ended on another member's wishlist silently (tap on
        //    the ⋮ and on the row item bubbled to the card / landed on the
        //    member row underneath): if any hop misbehaves the failure names
        //    it instead of looking like a missing input.
        // T6a: las opciones del grupo viven en la vista «Grupos» de la pestaña «Personas» (07);
        // `waitAppShellLoaded` ya la deja delante. T7d: el ⋮ abre la hoja «Opciones» de la ficha (ya
        // no hay menú propio) y «Cambiar el nombre del grupo» está dentro.
        await waitAppShellLoaded(page, '/?tab=groups');

        // La PRIMERA y la ÚLTIMA fila, no sólo la primera: en T6a el desplegable de la última fila se
        // pintaba por debajo del bloque de acciones y el toque aterrizaba en «Crear un grupo». La
        // hoja es un modal, pero la medición sigue cubriendo el último caso. Con una sola fila se
        // comprueba una vez.
        const botonesDeOpciones = page.getByLabel(/^Opciones del grupo /);
        await expect(
            botonesDeOpciones.first(),
            `/?tab=groups: la vista «Grupos» no ofrece el ⋮ de opciones (drift del selector).`,
        ).toBeVisible({ timeout: 10000 });
        const filasAMedir = (await botonesDeOpciones.count()) > 1 ? [0, (await botonesDeOpciones.count()) - 1] : [0];

        for (const [indice, fila] of filasAMedir.entries()) {
            const esLaUltima = indice === filasAMedir.length - 1;
            await botonesDeOpciones.nth(fila).click();
            // Hop 1: the tap must open the OPTIONS SHEET, never navigate.
            const renameItem = page.getByLabel('Cambiar el nombre del grupo').first();
            await expect(
                renameItem,
                `/?tab=groups (fila ${fila}): tras tocar el ⋮ la hoja «Opciones» no abrió («Cambiar el nombre del grupo» no visible) — el tap navegó a la ficha o la hoja no se renderizó (fallo de propagación de taps en GroupRow).`,
            ).toBeVisible({ timeout: 10000 });
            await renameItem.click();
            // Hop 2: the sheet-item tap must open the RENAME SHEET, never navigate (CI
            // run 36934213771 ended on the public wishlist of the other member
            // here). Assert the route first: if the app navigated, the failure
            // says so plainly instead of looking like a missing input.
            await expect(
                page,
                `/?tab=groups (fila ${fila}): tocar «Cambiar el nombre del grupo» navegó fuera de la pestaña de grupos (mis-tap: el toque aterriza en la fila de debajo) en vez de abrir la hoja de renombrado.`,
            ).toHaveURL(/tab=groups/);
            await expect(
                page.getByLabel('Nuevo nombre'),
                `/?tab=groups (fila ${fila}): la hoja de renombrado no abrió tras tocar «Cambiar el nombre del grupo» (siguiendo en la pestaña de grupos).`,
            ).toBeVisible({ timeout: 10000 });

            // Se deja abierto el de la última medición: es el que escanea el paso del tamaño de
            // letra de los campos; el de la primera fila se cierra para poder medir la siguiente.
            if (!esLaUltima) {
                await page.getByRole('button', { name: 'Cancelar' }).click();
                await expect(page.getByLabel('Nuevo nombre')).toBeHidden({ timeout: 10000 });
            }
        }

        await expectFormFontSizeAtLeast16(page, '/?tab=groups (renombrar abierto)');

        // 4) /groups/create: el único formulario de la app que se escribe con el teclado y que no
        //    es el de un deseo. Desde T7f los avisos del grupo son una pantalla con la lista corta
        //    de antelación (04 · P3), sin ningún campo que se escriba: su superficie ya no es un
        //    formulario y su control de antelación es un botón que abre tres opciones, así que no
        //    entra en este escaneo (mira el paso de objetivos táctiles, donde sí se mide).
        await page.goto('/groups/create');
        await expect(page.getByPlaceholder(/Ej: Amigos/)).toBeVisible({ timeout: 10000 });
        await expectFormFontSizeAtLeast16(page, '/groups/create');

        // 5) /login and /signup: reachable by direct navigation while logged in
        //    (no auth redirect on mount), so the audit's auth-form inputs are
        //    covered without breaking the logged-in storage state.
        await page.goto('/login');
        await expect(page.getByLabel('Correo electrónico')).toBeVisible({ timeout: 10000 });
        await expectFormFontSizeAtLeast16(page, '/login');
        await page.goto('/signup');
        await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible({ timeout: 10000 });
        await expectFormFontSizeAtLeast16(page, '/signup');

        // 6) /reset-password: with the authenticated storage state
        //    `supabase.auth.getSession()` resolves a session, so this page renders
        //    its change-password form branch, and the scan covers its only input
        //    (new-password). Nothing is submitted: the scan is read-only.
        await page.goto('/reset-password');
        // exact: true — la etiqueta visible es «Contraseña nueva» y el subtítulo de
        // la pantalla también la nombra: se busca el campo, no la prosa.
        await expect(page.getByLabel('Contraseña nueva', { exact: true })).toBeVisible({ timeout: 10000 });
        await expect(page.getByTestId('confirm-password-input')).toHaveCount(0);
        await expectFormFontSizeAtLeast16(page, '/reset-password');
    });

    test('group list names render unclipped at 360px (C3 detector)', async ({ page }) => {
        await waitAppShellLoaded(page, '/?tab=groups');

        // GroupCard.tsx clamps the name with numberOfLines (1 line on desktop,
        // 2 on mobile — owner decision after CI measured ~56–60px of column
        // against ~145px of fixture text: not even a zero-width action column
        // fits it in one line). The defect can take two shapes, both red:
        //   - one-line clamp that ellipsises (old C3 state, scrollWidth >
        //     clientWidth); or a line clamp that clips (scrollHeight >
        //     clientHeight — e.g. the fixture name needs three lines and the
        //     two-line clamp cuts it off, or any future clamp change that is
        //     too tight for the text it holds).
        // The detector does not look for a particular clamp style and has no
        // early-return: a missing element or a missing measurement fails
        // loudly (paragraph below). This repo has already shipped two
        // checks that could not fail and removed them.
        const state = await groupNameBoxState(page, E2E_CONFIG.group.name);
        expect(
            state.found,
            `/?tab=groups: el nombre de grupo «${E2E_CONFIG.group.name}» no está en la lista (drift del fixture o del selector).`,
        ).toBeGreaterThan(0);
        // The located element must really carry the fixture name as its text:
        // guards against a future locator drifting into substring/fuzzy
        // matching and measuring a different element than the one claimed.
        expect(
            state.text,
            `/?tab=groups: el elemento localizado pinta «${state.text}» y no «${E2E_CONFIG.group.name}» (drift de la medición del nombre en ${state.hint}).`,
        ).toBe(E2E_CONFIG.group.name);
        // Measurement presence: if the element is not rendered (display:none,
        // detached) there is no box to compare and a missing measurement must
        // fail loudly — never be trusted as a pass signal.
        expect(
            state.rectWidth,
            `/?tab=groups: el elemento que pinta «${E2E_CONFIG.group.name}» (${state.hint}) tiene caja de anchura ${state.rectWidth}px — no renderizado o medición ausente (drift de la estructura del Text).`,
        ).toBeGreaterThan(0);
        expect(
            state.rectHeight,
            `/?tab=groups: el elemento que pinta «${E2E_CONFIG.group.name}» (${state.hint}) tiene caja de altura ${state.rectHeight}px — no renderizado o medición ausente (drift de la estructura del Text).`,
        ).toBeGreaterThan(0);
        // Horizontal axis: catches the one-line clamp that ellipsises (the
        // layout-native signal of the ORIGINAL C3 defect: fixed
        // w-[7.25rem]-class column leaving ~56–60px for a 145px text).
        expect(
            state.scrollWidth,
            `/?tab=groups: el texto del nombre NO cabe en su caja en horizontal (${state.hint}): scrollWidth=${state.scrollWidth} > clientWidth+1=${state.clientWidth + 1} — un clamp de 1 línea está ellipsando el nombre (estado roto C3: el nombre del fixture, ~145px a text-xl, no cabe en la columna).`,
        ).toBeLessThanOrEqual(state.clientWidth + 1);
        // Vertical axis: catches a line clamp too tight for the text it
        // holds (the layout-native signal of the state CI measured: the
        // name needs ~145px/line-hint and would be clipped to fewer lines
        // than it needs — scrollHeight exposes layout overflow even when
        // the browser only paints the clamped lines, verified in Chromium).
        expect(
            state.scrollHeight,
            `/?tab=groups: el texto del nombre NO cabe en su caja en vertical (${state.hint}): scrollHeight=${state.scrollHeight} > clientHeight+1=${state.clientHeight + 1} — el clamp de líneas del nombre está cortando texto (estado roto C3: un nombre que necesita más líneas de las que el clamp permite queda recortado sin elipsis visible: nunca debe pasar).`,
        ).toBeLessThanOrEqual(state.clientHeight + 1);
    });

    test('share dialog actions stay within the viewport at 360px (C2 detector)', async ({ page }) => {
        // El Chromium sin cabeza de los e2e no trae Web Share API, así que la hoja escondería su
        // tercer botón —«Compartir…», T7e · L64— y el detector mediría una hoja que en un móvil de
        // verdad tiene tres acciones. Se simula `navigator.share` con `addInitScript`, que corre
        // antes de los scripts de la app (por eso va antes de la primera navegación), para que
        // `canShareNatively()` (lib/groups/group-invite.ts) lo vea y el botón se pinte. Nunca se
        // pulsa: abrirlo abriría el compartir del sistema; aquí sólo se mide su caja (R3-001).
        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'share', { value: async () => {}, configurable: true });
        });

        await waitAppShellLoaded(page, '/?tab=groups');

        // Open the invitation sheet the way a user does: the ↗ button of a group
        // row (`Compartir grupo`, components/people/GroupRow.tsx) opens the
        // shared «Invita a alguien» sheet (components/groups/invite/InviteSheet.tsx,
        // T7e) — the same one the ficha opens.
        await page.getByLabel('Compartir grupo').first().click();
        await expect(page.getByTestId('group-invite-sheet')).toBeVisible({ timeout: 10000 });

        // La hoja entra deslizándose (`SheetFrame` → `Modal animationType="slide"`, T7d/T7e), y
        // React Native Web la implementa con keyframes CSS en el contenedor del modal: mientras
        // dura la entrada (0,25 s) la hoja va desplazada hacia abajo y sus botones están fuera del
        // viewport. Medir ahí mide la animación, no la hoja, así que se espera a que la entrada
        // termine —el mismo mecanismo que `e2e/mobile-screens.spec.ts:29` documenta para las
        // capturas—. No hay tope silencioso: si la animación no termina, esto se agota y el caso
        // falla en vez de medir a ciegas.
        await page.evaluate(async () => {
            const hoja = document.querySelector('[data-testid="group-invite-sheet"]');
            if (!hoja) return true;
            const entradas = document.getAnimations().filter((animacion) => {
                // `AnimationEffect` no declara `target`; los keyframes de RN Web sí lo tienen.
                const objetivo = (animacion.effect as KeyframeEffect | null)?.target ?? null;
                return Boolean(objetivo && (objetivo === hoja || objetivo.contains(hoja)));
            });
            await Promise.all(entradas.map((animacion) => animacion.finished.catch(() => undefined)));
            return true;
        });

        // The failure mode is vertical: TALL sheet content pushes its action
        // buttons below the fold — no horizontal offender can ever report that.
        // The sheet's code field is a readable 17 px box (`group-invite-code`),
        // so the old C2 concern (a UUID at `text-4xl tracking-widest`) is gone
        // with the retired «Invita a tus amigos» dialog; the detector stays as
        // the guard that the sheet's three actions remain reachable on a 360 px
        // phone. The buttons' boxes are measured against the real viewport.
        const vh = await page.evaluate(() => window.innerHeight);
        // El tercer botón —«Compartir…», T7e · L64— entra en la medida desde R3-001: con el Web
        // Share simulado de arriba (`addInitScript`) la hoja lo pinta, y en un móvil de verdad es
        // la acción más alta de las tres, así que es la que primero se sale por abajo. Se mide su
        // caja, no se pulsa.
        const actions: [string, Locator][] = [
            ['Copiar enlace', page.getByLabel('Copiar enlace')], // components/groups/invite/InviteSheet.tsx
            ['Copiar código', page.getByLabel('Copiar código')],
            ['Compartir…', page.getByLabel('Compartir…')], // el tercero, sólo con Web Share (L64)
            ['Cerrar', page.getByLabel('Cerrar')], // la ✕ de SheetFrame (T7d)
        ];
        for (const [label, locator] of actions) {
            const count = await locator.count();
            expect(
                count,
                `/?tab=groups (share): botón «${label}» no encontrado en el diálogo (drift del diálogo o de etiqueta).`,
            ).toBeGreaterThan(0);
            const box = await locator.first().boundingBox();
            expect(
                box,
                `/?tab=groups (share): botón «${label}» no visible (diálogo roto).`,
            ).not.toBeNull();
            expect(
                box!.y,
                `/?tab=groups (share): el botón «${label}» empieza en y=${box!.y.toFixed(1)} por encima del viewport (0..${vh}); fuera de pantalla no se puede tocar.`,
            ).toBeGreaterThanOrEqual(0);
            expect(
                box!.y + box!.height,
                `/?tab=groups (share): el botón «${label}» termina en y=${(box!.y + box!.height).toFixed(1)} por debajo del viewport (${vh}); su caja debe caber completa a 360×${vh} (defecto C2: un código de invitación largo a text-4xl tracking-widest empuja la interfaz del diálogo fuera del viewport; con el código corto del fixture —'E2E001', una sola línea— hoy cabe y este detector pasa en verde).`,
            ).toBeLessThanOrEqual(vh);
        }
    });

    test('no interactive element is invisible at rest on touch projects', async ({ page }) => {
        // Hover-only affordances (opacity 0 until hover) are legitimate on
        // desktop but trap touch users, whose only "hover" is a tap: this check
        // only applies where `hasTouch` is enabled (Mobile Chrome / Mobile
        // Safari). Skipped — not deleted — for chromium/firefox/webkit.
        test.skip(!test.info().project.use?.hasTouch, 'Solo tiene sentido en proyectos táctiles (hasTouch).');

        const offenders: string[] = [];
        for (const route of ['/', '/?tab=groups'] as const) {
            await waitAppShellLoaded(page, route);
            const boxes = await getInteractiveBoxes(page);
            // Anti-vacuity guard: if the scanner found nothing the route is
            // wrong and the check would silently pass.
            expect(
                boxes.length,
                `${route}: el escáner de opacidad no vio ningún elemento interactivo (drift de ruta o selector).`,
            ).toBeGreaterThan(0);
            offenders.push(...boxes
                .filter((box) => box.opacityProduct === 0)
                .map((box) => `${box.name} (opacityProduct=${box.opacityProduct})`));
        }

        const groupRoute = await gotoGroupDetail(page);
        const groupBoxes = await getInteractiveBoxes(page);
        expect(
            groupBoxes.length,
            `${groupRoute}: el escáner de opacidad no vio ningún elemento interactivo (drift de ruta o selector).`,
        ).toBeGreaterThan(0);
        offenders.push(...groupBoxes
            .filter((box) => box.opacityProduct === 0)
            .map((box) => `${box.name} (opacityProduct=${box.opacityProduct})`));

        expect(
            offenders,
            `Elementos interactivos invisibles en reposo (opacity 0 en el elemento o en la cadena de ancestros): en táctil el usuario no tiene hover, solo toques:\n - ${offenders.join('\n - ')}`,
        ).toEqual([]);
    });
});

/**
 * La cuarta pestaña, a 360 px (09 · T8c · S4, S7, S20, S21).
 *
 * La campana de la cabecera se retiró: los avisos son ahora la cuarta pestaña del dock («Mi lista ·
 * Personas · Avisos · Perfil», S20) y su nombre accesible dice el número de sin leer **en palabras**
 * («Avisos, 2 sin leer»), nunca sólo la píldora de color (09 · nota 4). Aquí se comprueba lo que la
 * unidad no puede: que a 360 px caben las cuatro pestañas, que la de Avisos **abre la pantalla** y
 * que la pantalla es la de 09 (su entrada a «Avisos por grupo», que es la ruta de T8b), sin
 * desbordamiento horizontal.
 */
test.describe('Pestaña Avisos a 360px (T8c)', () => {
    test('el dock tiene las cuatro pestañas y la de Avisos abre la pantalla', async ({ page }) => {
        // T10a: la portada aterriza en Inicio; las cuatro pestañas del dock son las de S26.
        await page.goto('/?tab=inicio');
        await expect(page.getByRole('heading', { name: 'Tu lista de deseos' })).toBeVisible({ timeout: 15000 });

        // Las cuatro, a la vez, con su etiqueta: la etiqueta visible es corta y la accesible lleva el
        // número cuando lo hay.
        for (const nombre of [/^Inicio$/, /^Mi lista$/, /^Personas$/, /^Avisos(,|$)/]) {
            await expect(
                page.getByRole('button', { name: nombre }).filter({ visible: true }).first(),
                `falta la pestaña ${String(nombre)} en el dock`,
            ).toBeVisible();
        }

        const etiqueta = (await page
            .getByRole('button', { name: /^Avisos(,|$)/ })
            .filter({ visible: true })
            .first()
            .getAttribute('aria-label')) ?? '';
        expect(
            etiqueta,
            `el nombre accesible de la pestaña es «${etiqueta}»: debe ser «Avisos» o «Avisos, N sin leer» (el número en palabras, 09 · nota 4).`,
        ).toMatch(/^Avisos(, \d+ sin leer)?$/);

        await abrirPestanaAvisos(page);

        // La pantalla de 09, con su entrada a los avisos por grupo (la ruta nueva de T8b).
        await expect(page.getByText('Avisos por grupo').first()).toBeVisible({ timeout: 15000 });
        await expectNoHorizontalOverflow(page, '/?tab=avisos');

        // S21: `?tab=avisos` abre la pestaña desde una dirección (el `?tab=` de siempre, S7). Aquí se
        // abre la dirección de verdad: la pestaña es estado y tocarla no cambia el pathname.
        await page.goto('/?tab=avisos');
        await expect(
            page.getByRole('heading', { name: 'Avisos', exact: true }),
            '/?tab=avisos no pinta la pantalla de Avisos.',
        ).toBeVisible({ timeout: 15000 });
        await expectNoHorizontalOverflow(page, '/?tab=avisos (dirección)');
    });
});

/**
 * Inicio y la navegación de la portada (02 · T10a · S26).
 *
 * La portada aterriza en Inicio, con sus bloques; «Mi lista» sigue a un toque en el dock y en la
 * tablist, y `/?tab=wishlist` sigue abriendo la lista (S7). Un caso: aterrizaje y una navegación.
 */
test.describe('Inicio (T10a)', () => {
    test('aterriza en Inicio y «Mi lista» lleva a la lista', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByRole('heading', { name: 'Tu lista de deseos' })).toBeVisible({ timeout: 15000 });
        await expect(page.getByRole('heading', { name: 'Tus grupos' })).toBeVisible();

        await page.getByRole('button', { name: 'Mi lista', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Mi lista', exact: true })).toBeVisible({ timeout: 15000 });
    });
});

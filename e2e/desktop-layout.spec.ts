import { test, expect, type Page } from '@playwright/test';
import { E2E_CONFIG } from './config';

/**
 * Guardián de escritorio para el **nombre del grupo** (`fix/group-name-visible`), actualizado en
 * T6a porque la lista de grupos cambió de forma.
 *
 * Defecto original (odd/tasks/group-name-visible.md): el grid de la pestaña de grupos daba 3
 * columnas desde 769px, así que cada tarjeta medía ~240px de contenido a 1280px — MÁS ESTRECHA que
 * la tarjeta de un teléfono a 360px. El chrome fijo de la tarjeta (columna de acciones de 116px,
 * emoji de 56px + margen) consumía todo: la caja del nombre medía **0px** a 1280 y 900.
 *
 * Desde T6a (07 · P2, P3, D1) los grupos viven en la vista «Grupos» de la pestaña «Personas» y en
 * la columna «Tus grupos» del escritorio, como filas: icono, nombre y «N personas · administras
 * tú». Lo que este fichero vigila es exactamente lo mismo que antes —que el nombre no quede
 * invisible ni recortado en ningún ancho de la banda—, medido sobre la pieza nueva. Se añade lo
 * único que el defecto original no podía comprobar: que el escritorio enseña **las dos columnas**
 * (D1), porque el nombre ahora compite por el ancho con la columna de personas.
 *
 * El fichero fuerza SU PROPIO viewport con `test.use` (igual que `mobile-layout.spec.ts`): la
 * configuración define varios proyectos y la medida no debe depender del navegador. El proyecto
 * `setup` aporta el storageState autenticado; credenciales y fixture en `e2e/config.ts`. Todo es de
 * solo lectura.
 */

test.use({ viewport: { width: 1280, height: 720 } });

interface TextBoxState {
    found: number;
    hint: string;
    text: string;
    scrollWidth: number;
    clientWidth: number;
    rectWidth: number;
    rectHeight: number;
}

/**
 * Misma disciplina de medición de siempre: localiza el elemento hoja cuyo texto es exactamente el
 * buscado y mide su caja. RNW renderiza `Text` como un div con el texto dentro, así que la hoja con
 * el texto exacto es la propia caja del clamp. Sin dependencia de estilos concretos y sin
 * early-return: si no hay elemento, `found: 0` y la aserción de no-vacuidad falla en voz alta.
 */
async function leafTextBoxState(page: Page, text: string): Promise<TextBoxState> {
    return page.evaluate((name) => {
        const describeElement = (el: Element) =>
            `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '')
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 3)
                .join('.')}`;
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
                rectWidth: 0,
                rectHeight: 0,
            } satisfies TextBoxState;
        }

        const el = leaves[0] as HTMLElement;
        const rect = el.getBoundingClientRect();

        return {
            found: leaves.length,
            hint: describeElement(el),
            text: (el.textContent ?? '').trim(),
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            rectWidth: rect.width,
            rectHeight: rect.height,
        } satisfies TextBoxState;
    }, text);
}

/**
 * Los metadatos de las filas de grupo —«6 personas · administras tú» o «4 personas»— y si alguno
 * queda recortado en horizontal. No se ancla a un número concreto de personas: el fixture puede
 * cambiar; lo que se vigila es que ninguno se corte.
 */
async function groupMetaStates(page: Page): Promise<TextBoxState[]> {
    return page.evaluate(() => {
        const pattern = /^\d+ personas?( · administras tú)?$/;
        const leaves = Array.from(document.querySelectorAll('*')).filter(
            (el) => el.children.length === 0 && pattern.test((el.textContent ?? '').trim()),
        );

        return leaves.map((node) => {
            const el = node as HTMLElement;
            const rect = el.getBoundingClientRect();

            return {
                found: leaves.length,
                hint: `span.${(el.getAttribute('class') ?? '').trim().split(/\s+/).slice(0, 3).join('.')}`,
                text: (el.textContent ?? '').trim(),
                scrollWidth: el.scrollWidth,
                clientWidth: el.clientWidth,
                rectWidth: rect.width,
                rectHeight: rect.height,
            } satisfies TextBoxState;
        });
    });
}

/**
 * Abre la pestaña por la URL de siempre (`?tab=groups`, S7) y se pone en la vista «Grupos».
 *
 * Por debajo de 769 px la pestaña abre en «Personas» (o en la última vista recordada) y los grupos
 * están tras el selector; desde 769 px el escritorio enseña las dos columnas y no hay selector. Se
 * pulsa el tab sólo si existe, y se espera a la fila del grupo fixture: el ancla de «ya cargó» ya no
 * es el menú de la tarjeta vieja, es la fila con su nombre.
 */
async function waitGroupsViewLoaded(page: Page) {
    await page.goto('/?tab=groups');

    const selectorGrupos = page.getByRole('tab', { name: 'Grupos' });
    const columnaEscritorio = page.getByRole('heading', { name: 'Tus grupos' });

    // Las dos formas de la pestaña se esperan juntas: en móvil el selector puede aparecer después
    // del primer pintado, y decidir antes de tiempo dejaba al test esperando un selector que no
    // existía en el HTML del servidor.
    await expect(selectorGrupos.or(columnaEscritorio).first()).toBeVisible({ timeout: 15000 });

    if ((await selectorGrupos.count()) > 0) {
        await selectorGrupos.first().click();
    }

    await expect(
        page.getByRole('button', { name: new RegExp(`^${E2E_CONFIG.group.name}, \\d+ participantes$`) }).first(),
        'la fila del grupo fixture no apareció en la vista «Grupos» (drift del fixture o del selector)',
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Cargando/i)).toHaveCount(0);
}

/** El nombre del grupo fixture no puede quedar invisible ni recortado: la comprobación de siempre. */
async function expectGroupNameFits(page: Page, where: string) {
    const name = await leafTextBoxState(page, E2E_CONFIG.group.name);

    expect(
        name.found,
        `${where}: el nombre de grupo «${E2E_CONFIG.group.name}» no está en la lista (drift del fixture o del selector).`,
    ).toBeGreaterThan(0);
    expect(
        name.text,
        `${where}: el elemento localizado pinta «${name.text}» y no «${E2E_CONFIG.group.name}» (drift de la medición en ${name.hint}).`,
    ).toBe(E2E_CONFIG.group.name);
    expect(
        name.rectWidth,
        `${where}: la caja del nombre «${E2E_CONFIG.group.name}» (${name.hint}) mide ${name.rectWidth}px de ancho — colapsada a 0 el nombre es invisible (defecto fix/group-name-visible).`,
    ).toBeGreaterThan(0);
    expect(
        name.rectHeight,
        `${where}: la caja del nombre (${name.hint}) mide ${name.rectHeight}px de alto — no renderizada o medición ausente.`,
    ).toBeGreaterThan(0);
    expect(
        name.scrollWidth,
        `${where}: el nombre «${E2E_CONFIG.group.name}» NO cabe en su caja (${name.hint}): scrollWidth=${name.scrollWidth} > clientWidth+1=${name.clientWidth + 1} — texto truncado.`,
    ).toBeLessThanOrEqual(name.clientWidth + 1);

    const metas = await groupMetaStates(page);

    expect(
        metas.length,
        `${where}: no se vio ningún «N personas» en las filas de grupo (drift de GroupRow o del fixture).`,
    ).toBeGreaterThan(0);

    const truncated = metas
        .filter((meta) => meta.scrollWidth > meta.clientWidth + 1)
        .map((meta) => `«${meta.text}» (${meta.hint}): scrollWidth=${meta.scrollWidth} > clientWidth+1=${meta.clientWidth + 1}`);

    expect(
        truncated,
        `${where}: metadatos de grupo recortados en horizontal (mismo cuello de botella que el nombre):\n - ${truncated.join('\n - ')}`,
    ).toEqual([]);
}

test.describe('Banda de dos columnas (769–1009px)', () => {
    test('el nombre y la meta del grupo caben en cada ancho de la banda', async ({ page }) => {
        for (const width of [769, 900, 1009]) {
            await page.setViewportSize({ width, height: 720 });
            await waitGroupsViewLoaded(page);
            await expectGroupNameFits(page, `/?tab=groups a ${width}px`);
        }
    });
});

test.describe('El borde de 768px', () => {
    // 768 es el único ancho donde la aplicación está bajo dos reglas a la vez: Tailwind `md` es
    // `min-width: 768px` y `lib/use-is-desktop.ts` usa `width > 768`, así que a 768 la pantalla es
    // móvil (una columna, con selector) y aun así las clases `md:` ya se aplican. Es el ancho donde
    // el selector de vistas tiene que seguir funcionando con el layout del escritorio encima.
    test.use({ viewport: { width: 768, height: 720 } });

    test('el selector de vistas y el nombre del grupo funcionan a exactamente 768px', async ({ page }) => {
        await waitGroupsViewLoaded(page);

        // A 768 el umbral sigue siendo móvil: hay selector y las dos vistas se cambian a mano.
        await expect(page.getByRole('tablist', { name: 'Ver personas o ver grupos' })).toBeVisible();
        await expectGroupNameFits(page, '/?tab=groups a 768px');
    });
});

test.describe('Diseño de escritorio a 1280px (D1)', () => {
    test('el nombre del grupo no se colapsa ni se trunca en «Tus grupos»', async ({ page }) => {
        await waitGroupsViewLoaded(page);
        await expectGroupNameFits(page, '/?tab=groups a 1280px');
    });

    test('el escritorio enseña las dos columnas a la vez, sin selector (D1)', async ({ page }) => {
        await page.goto('/?tab=groups');

        const personas = page.getByRole('heading', { name: 'Tus personas' });
        const grupos = page.getByRole('heading', { name: 'Tus grupos' });
        const acciones = page.getByRole('heading', { name: 'Crear o unirme' });

        await expect(personas).toBeVisible({ timeout: 15000 });
        await expect(grupos).toBeVisible();
        await expect(acciones).toBeVisible();

        // Sin selector: las dos listas se ven a la vez (07 · D1).
        await expect(page.getByRole('tablist', { name: 'Ver personas o ver grupos' })).toHaveCount(0);

        // Y de verdad están en dos columnas: «Tus personas» a la izquierda de «Tus grupos».
        const cajaPersonas = await personas.boundingBox();
        const cajaGrupos = await grupos.boundingBox();

        expect(cajaPersonas).not.toBeNull();
        expect(cajaGrupos).not.toBeNull();
        expect(
            cajaGrupos!.x,
            `en escritorio «Tus grupos» (x=${cajaGrupos!.x}) debería estar a la derecha de «Tus personas» (x=${cajaPersonas!.x}): D1 son dos columnas, no una lista debajo de otra.`,
        ).toBeGreaterThan(cajaPersonas!.x + cajaPersonas!.width - 40);
    });

    test('«Crear o unirme» trae el campo de código de D1 y su botón abre la hoja (T6b)', async ({ page }) => {
        await page.goto('/?tab=groups');

        // D1 (07, líneas 1745-1756): «¿Tienes un código?», el campo, «Unirme con el código» y su pista.
        await expect(page.getByText('¿Tienes un código?')).toBeVisible({ timeout: 15000 });
        await expect(page.getByTestId('join-inline-input')).toHaveAttribute('placeholder', 'Ej.: K7P2QX');
        await expect(page.getByLabel('Unirme con el código')).toBeVisible();
        await expect(
            page.getByText('6 letras y números. El código te lo pasa quien te invita.'),
        ).toBeVisible();

        // El campo vacío no manda nada (ni navega): lo dice en la tarjeta.
        await page.getByLabel('Unirme con el código').click();
        await expect(page.getByTestId('join-inline-notice')).toContainText('Escribe el código de 6 caracteres');
        await expect(page.getByTestId('join-sheet')).toHaveCount(0);

        // Con un código escrito, el botón abre la hoja y el código viaja ya en el campo.
        await page.getByTestId('join-inline-input').fill('INV999');
        await page.getByLabel('Unirme con el código').click();

        await expect(page.getByTestId('join-sheet')).toBeVisible();
        await expect(page.getByTestId('join-code-input')).toHaveValue('INV999');
        // Y el resultado se enseña en la hoja: el código no existe (07 · P5).
        await expect(page.getByTestId('join-sheet-error')).toContainText('Ese código no existe', {
            timeout: 15000,
        });
        await expect(page).toHaveURL(/.*\?tab=groups/);
    });
});

/**
 * La cuarta pestaña en la tablist de escritorio (09 · D1 · T8c · S7, S20, S21).
 *
 * En escritorio el dock es una tablist con cuatro `role="tab"` y el nombre accesible de «Avisos»
 * lleva el número de sin leer en palabras (09 · nota 4). Al pulsarla, la portada pinta la pantalla de
 * 09 en su forma de dos columnas: el hilo a la izquierda y los ajustes por grupo a la derecha.
 */
test.describe('La pestaña Avisos a 1280px (T8c)', () => {
    test('la tablist la ofrece con su número y abre la pantalla en dos columnas', async ({ page }) => {
        await page.goto('/?tab=wishlist');

        const tablist = page.getByRole('tablist', { name: 'Secciones principales' });
        await expect(tablist).toBeVisible({ timeout: 15000 });

        const pestana = tablist.getByRole('tab', { name: /^Avisos(,|$)/ });
        await expect(pestana).toBeVisible();

        const etiqueta = (await pestana.getAttribute('aria-label')) ?? '';
        expect(
            etiqueta,
            `el nombre accesible de la pestaña es «${etiqueta}»: debe ser «Avisos» o «Avisos, N sin leer» (09 · nota 4).`,
        ).toMatch(/^Avisos(, \d+ sin leer)?$/);

        await pestana.click();
        // La pestaña es **estado** como las otras tres: tocarla pinta su pantalla, pero no cambia el
        // pathname (el `?tab=` sólo se lee al cargar la portada, ver `app/index.tsx` y
        // `components/tour/TourState.tsx`). Lo que se comprueba aquí es la pantalla y que la pestaña
        // quede elegida; el `?tab=avisos` de S21 se comprueba justo después, abriendo la dirección.
        await expect(pestana).toHaveAttribute('aria-selected', 'true');
        // `exact` a propósito: la columna derecha de la pantalla lleva la tarjeta «Avisos por grupo»
        // con su propio encabezado, y por subcadena casarían los dos.
        const cabecera = page.getByRole('heading', { name: 'Avisos', exact: true });
        await expect(cabecera).toBeVisible({ timeout: 15000 });

        // D1: la tarjeta del hilo lleva la entrada a los ajustes por grupo (la ruta de T8b) y la
        // nota de la columna derecha, que es lo que distingue la forma de escritorio de la del móvil.
        await expect(page.getByText('Avisos por grupo').first()).toBeVisible({ timeout: 15000 });
        await expect(page.getByText('Lo que cambies aquí solo te afecta a ti.')).toBeVisible();

        // S21: `?tab=avisos` abre la pestaña desde una dirección (y los `?tab=` viejos siguen, S7).
        await page.goto('/?tab=avisos');
        const pestanaPorUrl = page
            .getByRole('tablist', { name: 'Secciones principales' })
            .getByRole('tab', { name: /^Avisos(,|$)/ });
        await expect(pestanaPorUrl).toHaveAttribute('aria-selected', 'true', { timeout: 15000 });
        await expect(cabecera).toBeVisible({ timeout: 15000 });
    });
});

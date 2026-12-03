import { test, expect, type Page } from '@playwright/test'

/**
 * La pestaña de grupos (07 · T6a · S7, S17).
 *
 * Hasta T6a esta pestaña era una rejilla de grupos. Ahora es **una pestaña con dos vistas** y un
 * selector «Personas | Grupos»: en móvil se abre en «Personas» (o en la última vista que dejaste) y
 * los grupos están a un toque; en escritorio las dos listas se ven a la vez, sin selector (D1). Por
 * eso las acciones de grupo —«Crear un grupo», «Unirme con un código», compartir— se buscan
 * **después** de asegurar que la vista «Grupos» está delante, y `?tab=groups` sigue siendo la URL
 * de siempre (S7).
 */

/**
 * Deja delante la vista «Grupos».
 *
 * Las dos formas de la pestaña se esperan juntas y el clic se decide después: en móvil hay selector
 * y la vista «Grupos» está detrás; en escritorio las dos columnas se ven a la vez y no hay selector
 * (D1). Decidir antes de que la pantalla esté pintada confundía el HTML del servidor con el del
 * cliente y el clic se quedaba esperando un selector que ya no existía.
 */
async function abrirVistaGrupos(page: Page) {
    const selectorGrupos = page.getByRole('tab', { name: 'Grupos' });
    const columnaEscritorio = page.getByRole('heading', { name: 'Tus grupos' });

    await expect(selectorGrupos.or(columnaEscritorio).first()).toBeVisible({ timeout: 20000 });

    if ((await selectorGrupos.count()) > 0) {
        await selectorGrupos.first().click();
    }
}

/**
 * La regresión del verificador de T6a: «Cambiar nombre» de la ÚLTIMA fila de grupos.
 *
 * El menú de la fila se abría **por debajo** del bloque de acciones que viene después en el DOM
 * (en React Native Web cada `View` es su propio contexto de apilado, así que el `zIndex` de la fila
 * se queda dentro de la lista), y el toque aterrizaba en «Crear un grupo» y se iba a
 * `/groups/create`. Se comprueba en la última fila, que es la única que pisa ese bloque, y en las
 * dos formas de la pestaña.
 */
async function cambiarNombreDeLaUltimaFila(page: Page) {
    await abrirVistaGrupos(page);

    const filas = page.locator('[data-testid^="group-item-"]');
    await expect(
        filas.first(),
        '/?tab=groups: la vista «Grupos» no ha pintado ninguna fila (drift del selector o de la vista).',
    ).toBeVisible({ timeout: 20000 });

    const ultima = filas.last();
    const menu = ultima.getByLabel('Opciones de grupo');
    await expect(
        menu,
        '/?tab=groups: la última fila no ofrece «Opciones de grupo» (el usuario del fixture administra su grupo; si dejó de administrarlo, esta regresión ya no se puede medir aquí).',
    ).toBeVisible({ timeout: 10000 });
    await menu.click();

    const cambiarNombre = ultima.getByText('Cambiar nombre', { exact: true });
    await expect(
        cambiarNombre,
        '/?tab=groups: el menú de la última fila no abrió («Cambiar nombre» no visible) — el toque navegó o el menú quedó debajo de la lista.',
    ).toBeVisible({ timeout: 10000 });
    await cambiarNombre.click();

    // Si el bloque de acciones pinta por encima del desplegable, este toque cae en «Crear un
    // grupo» y acaba en `/groups/create`; si el menú no se cerró, no hay diálogo.
    await expect(
        page,
        '/?tab=groups: tocar «Cambiar nombre» en la ÚLTIMA fila navegó fuera de la pestaña (el desplegable se pinta por debajo del bloque de acciones: el toque aterriza en «Crear un grupo»).',
    ).toHaveURL(/tab=groups/);
    await expect(
        page.getByLabel('Nuevo nombre del grupo'),
        '/?tab=groups: el diálogo de renombrado no abrió tras tocar «Cambiar nombre» (el toque se perdió en el bloque de acciones).',
    ).toBeVisible({ timeout: 10000 });
}

test.describe('El menú de la última fila abre por encima de todo (S7, S17) · móvil', () => {
    // 390 px: el ancho del artboard 07, donde el verificador de T6a reprodujo el defecto (también
    // a 360 y a 768: es el móvil, no un ancho concreto).
    test.use({ viewport: { width: 390, height: 844 } });

    test('«Cambiar nombre» de la ÚLTIMA fila abre el diálogo y no navega', async ({ page }) => {
        await page.goto('/?tab=groups');
        await cambiarNombreDeLaUltimaFila(page);
    });
});

test.describe('El menú de la última fila abre por encima de todo (S7, S17) · escritorio', () => {
    // D1: las dos columnas a la vez, sin selector. La lista de grupos es una tarjeta y el bloque
    // «Crear o unirme» es la tarjeta de debajo, otro hermano posterior.
    test.use({ viewport: { width: 1280, height: 900 } });

    test('«Cambiar nombre» de la ÚLTIMA fila abre el diálogo y no navega', async ({ page }) => {
        await page.goto('/?tab=groups');
        await cambiarNombreDeLaUltimaFila(page);
    });
});

test.describe('Navegación de Grupos', () => {
    test.beforeEach(async ({ page }) => {
        // Como ya tienes cookies, el servidor te dejará entrar.
        await page.goto('/');

        // Verificar que estamos logueados
        await expect(page).toHaveURL(/\/$/)
    })

    test('Carga la pestaña de grupos directamente usando el parámetro URL', async ({ page }) => {
        await page.goto('/?tab=groups')

        // `?tab=groups` es la URL de siempre (S7) y desde T6a abre la pestaña «Personas» (07).
        await abrirVistaGrupos(page)

        // Verificar que el botón de crear grupo es visible
        await expect(page.getByRole('button', { name: 'Crear un grupo' }).first()).toBeVisible()
    })

    test('El botón "Unirme con un código" está visible y navega correctamente', async ({ page }) => {
        // Ir a la pestaña de grupos
        await page.goto('/?tab=groups')
        await abrirVistaGrupos(page)

        // La acción de unirse es un enlace a `/groups/join` en las dos formas de la pestaña.
        const joinButton = page.locator('a[href*="/groups/join"]').first()
        await expect(joinButton).toBeVisible()
        await joinButton.click()

        // Verificar URL de destino
        await expect(page).toHaveURL(/.*\/groups\/join/)
    })

    test('El botón "Volver" desde la página de Unirse regresa a la pestaña de grupos', async ({ page }) => {
        // Navegar primero a la pestaña de grupos desde la home
        await page.goto('/?tab=groups')
        await abrirVistaGrupos(page)

        // Hacer clic en el botón de unirse
        await page.locator('a[href*="/groups/join"]').first().click()
        await expect(page).toHaveURL(/.*\/groups\/join/)

        // Clic en volver
        await page.getByText(/Volver/i).first().click()

        // Verificar que volvemos a la home con el tab de grupos
        await expect(page).toHaveURL(/.*\/\?tab=groups/)

        // Verificar que visualmente estamos en la pestaña de grupos
        await expect(page.getByText(/Personas/i).first()).toBeVisible()
    })

    test('El botón "Volver" desde la página de Crear regresa a la pestaña de grupos', async ({ page }) => {
        // Navegar primero a la pestaña de grupos desde la home
        await page.goto('/?tab=groups')
        await abrirVistaGrupos(page)

        // Hacer clic en el botón de crear
        await page.getByRole('button', { name: 'Crear un grupo' }).first().click()
        await expect(page).toHaveURL(/.*\/groups\/create/)

        // Clic en volver
        await page.getByText(/Volver/i).first().click()

        // Verificar que volvemos a la home con el tab de grupos
        await expect(page).toHaveURL(/.*\/\?tab=groups/)

        // Verificar que visualmente estamos en la pestaña de grupos
        await expect(page.getByText(/Personas/i).first()).toBeVisible()
    })
})

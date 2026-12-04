import { test, expect } from '@playwright/test'
import { supabaseAdmin } from './supabase-admin'

//Almacena pares de { ID_del_Test : ID_del_Dato_Creado }
const createdIds = new Map<string, string>();

test.describe('Flujo de Creación de Grupo', () => {
    test.setTimeout(60000)
    test.beforeEach(async ({ page }) => {
        // Como ya tienes cookies, el servidor te dejará entrar.
        await page.goto('/');

        // Verificar que estamos logueados
        await expect(page).toHaveURL(/\/$/)
    })

    test.afterEach(async () => {
        const { testId, title } = test.info();

        // RECUPERAR: Buscamos si ESTE test específico guardó algo
        const idToDelete = createdIds.get(testId);

        if (idToDelete) {
            console.log(`🧹 [Limpieza] Test "${title}" borrando ID: ${idToDelete}`);

            // Se borra con la clave de servicio, no por HTTP: `/api/groups/<id>` no existe
            // y cada corrida dejaba los grupos de prueba en la base.
            const { error } = await supabaseAdmin.from('groups').delete().eq('id', idToDelete);

            if (error) {
                // La limpieza no falla la prueba —un fallo de red no debe volver frágil la
                // suite—, pero queda constancia en el informe además del registro.
                test.info().annotations.push({
                    type: 'limpieza-fallida',
                    description: `No se pudo borrar el grupo ${idToDelete}: ${error.message}`,
                });
                console.error(`🔴 Error al borrar grupo ${idToDelete}: ${error.message}`);
            } else {
                console.log(`✅ [Limpieza] Grupo ${idToDelete} borrado vía Supabase`);
            }

            // LIMPIAR EL MAPA: Borramos la entrada para no ocupar memoria
            createdIds.delete(testId);
        }
    });

    test('Un usuario puede crear un grupo exitosamente y volver al inicio', async ({ page }, testInfo) => {
        // 1. Verificar que estamos en la Home y navegar a la pestaña de grupos
        await expect(page).toHaveURL(/\/$/)
        await page.goto('/?tab=groups')

        // Esperar a que la pestaña esté cargada: T6a la llamó «Personas» y la vista «Grupos» es
        // donde viven «Crear un grupo» y «Unirme con un código» (07). En escritorio las dos
        // columnas se ven a la vez y no hay selector (D1); y en móvil, con dos grupos, el selector
        // puede aparecer después del primer pintado, así que se espera la acción de crear —que
        // está en las dos formas— y sólo después se decide si hay selector que pulsar.
        const selectorGrupos = page.getByRole('tab', { name: 'Grupos' })
        const crear = page.getByRole('button', { name: 'Crear un grupo' }).first()

        await expect(crear.or(selectorGrupos).first()).toBeVisible({ timeout: 20000 })

        if ((await selectorGrupos.count()) > 0) {
            await selectorGrupos.first().click()
            await expect(crear).toBeVisible({ timeout: 10000 })
        }

        // 2. Hacer clic en el botón «Crear un grupo», que navega a `/groups/create`, y esperar a
        // que la pantalla de alta esté delante antes de rellenar nada.
        await crear.click()

        // 3. Verificar que estamos en la página de creación de grupo
        await expect(page).toHaveURL(/\/groups\/create/)
        await expect(page.getByText(/Crear Grupo/i).first()).toBeVisible()

        // 4. Rellenar el formulario
        const groupName = `Test Grupo ${Date.now()}`
        const groupNameInput = page.getByPlaceholder(/Ej:/).first()
        await expect(groupNameInput).toBeVisible()
        await groupNameInput.fill(groupName)

        // 5. Seleccionar un icono (opcional)
        // En esta versión el selector de icono está deshabilitado/planificado.
        await expect(page.getByText('Icono del grupo').first()).toBeVisible()

        // 6. Enviar el formulario
        // El texto "Crear Grupo" aparece dos veces (header + botón submit).
        // En esta UI el submit es el que está al final.
        await page.getByText(/Crear Grupo/i).last().click()

        // Si el submit funciona, la pantalla navega a la home (router.replace('/')).
        await page.waitForURL(/\/$/, { timeout: 20000 })

        // Validar que el grupo y su membresía existen en Supabase.
        // Esto diferencia "no se creó en DB" vs "la UI no lo renderiza".
        const { data: createdGroup, error: createdGroupError } = await supabaseAdmin
            .from('groups')
            .select('id')
            .eq('name', groupName)
            .maybeSingle()

        if (createdGroupError) {
            throw new Error(`Error consultando grupo creado: ${createdGroupError.message}`)
        }

        if (!createdGroup?.id) {
            // Debug adicional: cuántos grupos existen con "Test Grupo"
            const { data: testGroups } = await supabaseAdmin
                .from('groups')
                .select('id,name')
                .ilike('name', 'Test Grupo%')
                .limit(5)

            throw new Error(
                `El grupo con nombre "${groupName}" no se encontró en Supabase. ` +
                `Grupos de ejemplo: ${(testGroups ?? []).map(g => g.name).join(', ') || 'none'}`
            )
        }

        // Guardar para cleanup
        createdIds.set(testInfo.testId, createdGroup.id)

        const { data: members } = await supabaseAdmin
            .from('group_members')
            .select('user_id')
            .eq('group_id', createdGroup.id)
            .limit(1)

        if (!members || members.length === 0) {
            throw new Error(`El grupo "${groupName}" se creó, pero no tiene miembros en group_members`)
        }

        // Validar que la navegación vuelve a la pestaña «Personas»
        // (La lista puede tardar en refetch por caché/estado SPA, así que no validamos el nombre exacto aquí).
        await page.goto('/?tab=groups')
        await page.reload()
        await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => null)
        await expect(page.getByText(/Personas/i).first()).toBeVisible({ timeout: 20000 })
    })

    test('El formulario de creación valida el nombre mínimo', async ({ page }) => {
        await page.goto('/groups/create')

        const groupNameInput = page.getByPlaceholder(/Ej:/).first()
        await groupNameInput.fill('AB')

        // Intentar crear con un nombre demasiado corto no debería sacar de la pantalla de creación
        // Clic en el submit (no en el header).
        await page.getByText(/Crear Grupo/i).last().click()
        await expect(page).toHaveURL(/\/groups\/create/)
    })

    test('Muestra la sección de icono del grupo', async ({ page }) => {
        await page.goto('/groups/create')

        // El selector de iconos está planificado y NO está implementado en esta versión;
        // solo verificamos que la sección de icono (etiqueta estática) sea visible.
        await expect(page.getByText('Icono del grupo').first()).toBeVisible()
    })
})

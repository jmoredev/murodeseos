import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { E2E_CONFIG } from './config'
import { supabaseAdmin } from './supabase-admin'

// Cliente con la clave anónima para las comprobaciones de este spec; el de
// servicio, que también hace falta aquí, viene del ayudante compartido.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!
const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Mapa para limpieza
const createdGroupIds = new Set<string>()

async function findCreatedGroupByName(name: string, timeoutMs = 15000) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
        const { data } = await supabaseAdmin
            .from('groups')
            .select('id, name')
            .eq('name', name)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (data?.id) return data
        await new Promise(resolve => setTimeout(resolve, 400))
    }
    return null
}

test.describe('Unirse a Grupo', () => {
    // Evitar colisiones en DB/estado del mismo usuario entre tests del mismo spec.
    test.describe.configure({ mode: 'serial' })
    test.beforeEach(async ({ page }) => {
        // Navegar a home y verificar login
        await page.goto('/')
        await expect(page).toHaveURL('/')
    })

    test.afterEach(async () => {
        // Limpieza de grupos creados
        for (const groupId of createdGroupIds) {
            console.log(`🧹 [Limpieza] Borrando grupo ${groupId}...`);
            // Se borra con la clave de servicio, no por HTTP: `/api/groups/<id>` no existe
            // y cada corrida dejaba los grupos de prueba en la base.
            const { error } = await supabaseAdmin.from('groups').delete().eq('id', groupId);
            if (error) {
                // Igual que en `create-group.spec.ts`: la limpieza no falla la prueba, pero
                // queda anotada en el informe.
                test.info().annotations.push({
                    type: 'limpieza-fallida',
                    description: `No se pudo borrar el grupo ${groupId}: ${error.message}`,
                });
                console.error(`🔴 Error al borrar grupo ${groupId}: ${error.message}`);
            } else {
                console.log(`✅ [Limpieza] Grupo ${groupId} borrado vía Supabase`);
            }
        }
        createdGroupIds.clear();
    });

    test('debería unirse a un grupo exitosamente tras haber salido', async ({ page }) => {
        // 1. Crear un grupo primero (para tener un código válido)
        await page.goto('/groups/create')
        const groupName = `Join Test ${Date.now()}`
        const groupNameInput = page.getByPlaceholder(/Ej:/).first()
        await expect(groupNameInput).toBeVisible()

        // Usar type con delay para asegurar que React detecte el cambio en WebKit
        await groupNameInput.click()
        await groupNameInput.pressSequentially(groupName, { delay: 50 })

        // El submit es el último "Crear Grupo" (hay 2 en pantalla: header + botón)
        await page.getByText(/Crear Grupo/i).last().click()

        // El page navega a la home cuando el grupo se crea.
        await page.waitForURL(/\/$/)

        // Autenticar cliente supabase
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: E2E_CONFIG.user.email,
            password: E2E_CONFIG.user.password,
        })
        if (authError || !authData.user) throw new Error('Falló login de test en backdoor')

        const userId = authData.user.id

        // Buscar el grupo por nombre para obtener su ID real (con retry + admin para evitar RLS/timing)
        const groupData = await findCreatedGroupByName(groupName, 20000)

        if (!groupData) throw new Error('No se encontró el grupo creado')
        createdGroupIds.add(groupData.id)
        const groupCode = groupData.id

        console.log(`🧪 Grupo creado: ${groupName} (${groupData.id}). Eliminando membresía...`)

        // 2. BACKDOOR: Eliminar la membresía de este usuario para simular que no está.
        // Con la clave de servicio, como la limpieza de este spec: desde T7d el último
        // administrador de un grupo no puede borrar su propia fila
        // (`supabase/migrations/20261210120000_group_last_admin_leave.sql`, S18 «No se deja salir y
        // se explica») y quien crea el grupo aquí es el usuario de los e2e, así que la sesión real
        // de ese usuario ya no puede hacer este backdoor. Lo que el caso prueba —volver a entrar con
        // el código— no cambia: se sigue uniendo por la UI y se comprueba en la base.
        const { error: deleteError } = await supabaseAdmin
            .from('group_members')
            .delete()
            .eq('group_id', groupData.id)
            .eq('user_id', userId)

        if (deleteError) throw new Error(`Error borrando membresía: ${deleteError.message}`)

        // 3. Ir a la pantalla de unirse
        await page.goto('/groups/join')
        await expect(page.getByText(/Unirse/i).first()).toBeVisible()

        // 4. Ingresar el código
        const codeInput = page.getByPlaceholder(/Ej:/).first()
        await expect(codeInput).toBeVisible()
        await codeInput.click()
        await codeInput.pressSequentially(groupCode!.trim(), { delay: 50 })

        await page.getByText(/Unirse al Grupo/i).first().click()

        // 5. Verificar por navegación/UI estable
        // Evitamos validar el texto exacto del toast porque puede variar entre viewports.

        // T10b2 (S26): al unirse se aterriza en el grupo, no en Inicio.
        await page.waitForURL(new RegExp(`/groups/${groupCode}$`), { timeout: 30000 })

        // Confirmar en DB que la membresía existe para este usuario.
        // En móvil la UI puede tardar en refrescarse, así que validamos primero la fuente de verdad.
        const deadline = Date.now() + 20000
        while (Date.now() < deadline) {
            const { data: membership } = await supabaseAdmin
                .from('group_members')
                .select('id')
                .eq('group_id', groupData.id)
                .eq('user_id', userId)
                .maybeSingle()

            if (membership) break
            await new Promise(resolve => setTimeout(resolve, 500))
        }

        const { data: membershipFinal } = await supabaseAdmin
            .from('group_members')
            .select('id')
            .eq('group_id', groupData.id)
            .eq('user_id', userId)
            .maybeSingle()

        expect(membershipFinal, 'La membresía no apareció en DB tras unir').toBeTruthy()

        // UI: validar que estamos viendo la pestaña «Personas» (T6a), que es la que sirve
        // `?tab=groups` desde el rediseño (07 · S17).
        await page.goto('/?tab=groups')
        await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => null)
        await expect(page.getByText(/Personas/i).first()).toBeVisible({ timeout: 15000 })
    })

    test('debería mostrar mensaje si ya es miembro', async ({ page }) => {
        // 1. Crear grupo
        await page.goto('/groups/create')
        const groupName = `Already Member ${Date.now()}`
        const groupNameInput = page.getByPlaceholder(/Ej:/).first()
        await expect(groupNameInput).toBeVisible()

        await groupNameInput.click()
        await groupNameInput.pressSequentially(groupName, { delay: 50 })

        await page.getByText(/Crear Grupo/i).last().click()
        await page.waitForURL(/\/$/)

        // (Registrar para limpieza)
        const { data: authData } = await supabase.auth.signInWithPassword({
            email: E2E_CONFIG.user.email,
            password: E2E_CONFIG.user.password,
        })
        const userId = authData.user?.id
        if (!userId) throw new Error('No se pudo obtener userId para el test')

        const groupData = await findCreatedGroupByName(groupName, 20000)
        if (groupData) createdGroupIds.add(groupData.id)
        if (!groupData) throw new Error('No se encontró el grupo creado')
        const groupCode = groupData.id

        // 2. Ir a Join e intentar unirse con el mismo código
        await page.goto('/groups/join')
        const codeInput = page.getByPlaceholder(/Ej:/).first()
        await expect(codeInput).toBeVisible()
        await codeInput.click()
        await codeInput.pressSequentially(groupCode!.trim(), { delay: 50 })

        // Esperar e intentar click
        await page.getByText(/Unirse al Grupo/i).first().click()

        // 3. Ya miembro también aterriza en el grupo (T10b2 · S26)
        await page.waitForURL(new RegExp(`/groups/${groupCode}$`), { timeout: 30000 })

        // Confirmar en DB que el usuario es miembro
        const deadline = Date.now() + 20000
        while (Date.now() < deadline) {
            const { data: membership } = await supabaseAdmin
                .from('group_members')
                .select('id')
                .eq('group_id', groupData.id)
                .eq('user_id', userId)
                .maybeSingle()

            if (membership) break
            await new Promise(resolve => setTimeout(resolve, 500))
        }

        const { data: membershipFinal } = await supabaseAdmin
            .from('group_members')
            .select('id')
            .eq('group_id', groupData.id)
            .eq('user_id', userId)
            .maybeSingle()

        expect(membershipFinal, 'No existía membresía en DB para el usuario').toBeTruthy()

        await page.goto('/?tab=groups')
        await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => null)
        await expect(page.getByText(/Personas/i).first()).toBeVisible({ timeout: 15000 })
    })

    test('el enlace de invitación con ?code= entra al grupo (T10b2, T10b3)', async ({ page }) => {
        // El contrato `?code=` sigue siendo el de los enlaces de invitación (S7); con sesión y ya
        // miembro del grupo E2E, la ruta pregunta antes de unir (T10b3 · S26) y aterriza en la
        // ficha al pulsar «Unirme».
        await page.goto('/groups/join?code=E2E001')
        await page.getByLabel('Unirme').click()
        await page.waitForURL(/\/groups\/E2E001$/, { timeout: 30000 })
        await expect(page.getByTestId('grupo-nombre')).toHaveText('E2E Test Group', { timeout: 20000 })
        await expect(page.getByTestId('join-sheet')).toHaveCount(0)
    })

    test('debería mostrar error con código inexistente', async ({ page }) => {
        await page.goto('/groups/join')
        const codeInput = page.getByPlaceholder(/Ej:/).first()
        await expect(codeInput).toBeVisible()
        await codeInput.click()
        await codeInput.pressSequentially('INV999', { delay: 50 })

        await page.getByText(/Unirse al Grupo/i).first().click()

        await expect(page.getByText('Ese código no existe')).toBeVisible()
        await expect(page.getByLabel('Ir a Inicio')).toBeVisible()
    })

    test('desde la pestaña, unirse con un código inexistente dice «Ese código no existe» (T6b, S17)', async ({ page }) => {
        // La hoja es la forma nueva de unirse desde dentro de la app. El texto viejo de la ruta
        // —«Código incorrecto o grupo no encontrado»— ya no se lee por ningún lado (07 · P5, nota 5).
        await page.goto('/?tab=groups')

        const selectorGrupos = page.getByRole('tab', { name: 'Grupos' })
        const columnaEscritorio = page.getByRole('heading', { name: 'Tus grupos' })

        await expect(selectorGrupos.or(columnaEscritorio).first()).toBeVisible({ timeout: 20000 })

        if ((await selectorGrupos.count()) > 0) {
            await selectorGrupos.first().click()
        }

        // Las dos formas de la pestaña: en móvil «Unirme con un código» abre la hoja con el campo
        // vacío; en escritorio (D1) el campo vive en la tarjeta «Crear o unirme» y ese botón abre la
        // hoja ya con el código escrito. Se rellenan los dos caminos.
        const campoEnLinea = page.getByTestId('join-inline-input')

        if (await campoEnLinea.count()) {
            await campoEnLinea.fill('INV999')
            await page.getByLabel('Unirme con el código').click()
        } else {
            await page.getByTestId('join-action').first().click()
        }

        const hoja = page.getByTestId('join-sheet')
        await expect(hoja).toBeVisible()

        const campo = page.getByTestId('join-code-input')

        if (await campoEnLinea.count()) {
            // La hoja hereda el código que ya estaba escrito en la tarjeta de D1.
            await expect(campo).toHaveValue('INV999')
        } else {
            await campo.click()
            await campo.pressSequentially('INV999', { delay: 50 })
        }

        await page.getByLabel('Unirme al grupo').click()

        const aviso = page.getByTestId('join-sheet-error')
        await expect(aviso).toBeVisible({ timeout: 15000 })
        await expect(aviso).toContainText('Ese código no existe')
        await expect(aviso).toContainText('son 6 letras y números')
        // La hoja sigue abierta, con lo escrito y la nota de O/I/L.
        await expect(hoja).toBeVisible()
        await expect(campo).toHaveValue('INV999')
        await expect(hoja).toContainText('nunca hay O, I ni L')
        await expect(page.getByText('Código incorrecto o grupo no encontrado')).toHaveCount(0)
    })

    test('debería volver a mis grupos al hacer click en volver', async ({ page }) => {
        await page.goto('/?tab=groups')

        // Desde T6a la acción de unirse vive en la vista «Grupos» (07 · P1). En móvil se llega por
        // el selector; en escritorio las dos columnas se ven a la vez y no hay selector (D1), así
        // que se esperan las dos formas y se decide después.
        const selectorGrupos = page.getByRole('tab', { name: 'Grupos' })
        const columnaEscritorio = page.getByRole('heading', { name: 'Tus grupos' })

        await expect(selectorGrupos.or(columnaEscritorio).first()).toBeVisible({ timeout: 20000 })

        if ((await selectorGrupos.count()) > 0) {
            await selectorGrupos.first().click()
        }

        // Desde T6b el botón abre una hoja, así que se llega a la ruta por su dirección: es la
        // ruta que abren los enlaces de invitación y sigue funcionando igual (S7).
        await page.goto('/groups/join')

        await page.getByText(/Volver/i).first().click()

        // "Volver" usa router.back(), así que validamos la UI más que la URL exacta: la pestaña se
        // llama «Personas» desde T6a y la última vista recordada es «Grupos».
        await expect(page.getByText(/Personas/i).first()).toBeVisible({ timeout: 15000 })
    })
})

test.describe('Invitación desde enlace sin sesión (T10b2 · S26)', () => {
    // Sin cookies ni almacenamiento: se abre el enlace como lo abriría alguien que aún no
    // tiene cuenta o no ha iniciado sesión.
    test.use({ storageState: { cookies: [], origins: [] } });

    test('abre el enlace, enseña la invitación, inicia sesión y aterriza en el grupo', async ({ page }) => {
        const { data: authData } = await supabase.auth.signInWithPassword({
            email: E2E_CONFIG.user.email,
            password: E2E_CONFIG.user.password,
        })
        const userId = authData.user?.id
        if (!userId) throw new Error('No se pudo obtener el usuario E2E para la invitación')

        const { data: membership, error } = await supabaseAdmin
            .from('group_members')
            .select('invite_tag')
            .eq('group_id', E2E_CONFIG.group.id)
            .eq('user_id', userId)
            .maybeSingle()
        if (error || !membership?.invite_tag) {
            throw new Error(`No se pudo leer la etiqueta de invitación: ${error?.message ?? 'sin fila'}`)
        }

        const inviteUrl = `/groups/join?code=${E2E_CONFIG.group.id}&de=${membership.invite_tag}`
        await page.goto(inviteUrl)

        await expect(
            page.getByText(`${E2E_CONFIG.user.displayName} te ha invitado a «${E2E_CONFIG.group.name}»`),
        ).toBeVisible({ timeout: 20000 })
        await expect(
            page.getByText('Crea tu cuenta o inicia sesión y entrarás directamente al grupo.'),
        ).toBeVisible()

        await page.getByLabel('Ya tengo cuenta · Iniciar sesión').click()

        await expect(
            page.getByText(`Al entrar te unirás a «${E2E_CONFIG.group.name}»`),
        ).toBeVisible({ timeout: 20000 })
        await expect(
            page.getByText(
                `${E2E_CONFIG.user.displayName} te ha invitado. Después podrás ver los deseos del grupo y reservar sin que lo sepa.`,
            ),
        ).toBeVisible()

        await page.getByTestId('email-input').fill(E2E_CONFIG.user.email)
        await page.getByTestId('password-input').fill(E2E_CONFIG.user.password)
        await page.getByTestId('login-button').click()

        // T10b3: este camino viene del acceso de esta misma invitación (marca en
        // sessionStorage), así que entra al grupo sin preguntar.
        await page.waitForURL(new RegExp(`/groups/${E2E_CONFIG.group.id}$`), { timeout: 30000 })
        await expect(page.getByTestId('grupo-nombre')).toHaveText(E2E_CONFIG.group.name, {
            timeout: 20000,
        })
    })
})

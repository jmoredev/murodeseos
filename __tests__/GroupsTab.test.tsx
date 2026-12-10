import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GroupsTab } from '@/components/GroupsTab'
import { supabase } from '@/lib/supabase'
import { getUserAliases } from '@/lib/aliases'
import { updateGroupName, deleteGroup } from '@/lib/group-utils'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { setLastView } from '@/lib/people/last-view'

/**
 * La administración del grupo (renombrar, eliminar, salir) se sustituye —escribe en Supabase—,
 * pero **compartir es el de verdad**: desde T7e · L64 la hoja «Invita a alguien» ofrece
 * «Compartir…» con el compartir del sistema, y lo que se mide aquí es que llega el mensaje de
 * siempre, con el enlace del grupo. `joinGroup` se sustituye también: unirse escribe.
 */
vi.mock('@/lib/group-utils', async (importOriginal) => {
    const real = await importOriginal<typeof import('@/lib/group-utils')>()

    return {
        ...real,
        updateGroupName: vi.fn(),
        deleteGroup: vi.fn(),
        leaveGroup: vi.fn(),
        joinGroup: vi.fn(),
    }
})

/**
 * La pestaña «Personas» con la **carga de verdad** (T6a · S17).
 *
 * Esta prueba existía cuando la pestaña era una rejilla de grupos. Desde T6a la pestaña tiene dos
 * vistas, y lo que se ancla aquí es la mitad que no se puede probar con el doble del cargador: que
 * las consultas se hacen en el orden y con la forma que la app necesita (perfil aparte, sin alias de
 * grupo, sin preguntar por tus propios deseos), que los errores se cuentan y no se esconden, y que
 * compartir, cambiar el nombre público y eliminar siguen funcionando desde la vista «Grupos»,
 * porque la ficha del grupo es T7.
 *
 * Las reglas de presentación —el selector, la fecha que se acerca, la búsqueda, el escritorio— se
 * prueban aparte, con el cargador sustituido (`__tests__/people/`), que es donde se pueden fijar
 * los datos sin montar media base de datos.
 */

// El enlace de invitación debe salir de `getSiteBaseUrl()` para conservar la ruta
// base de GitHub Pages; fijamos el valor en lugar de depender del jsdom real.
vi.mock('@/lib/site-url', () => ({
    getGithubPagesBasePath: vi.fn(() => '/murodeseos'),
    getSiteBaseUrl: vi.fn(() => 'https://jmoredev.github.io/murodeseos'),
}))

/** Un doble de PostgREST que filtra de verdad y apunta cómo se preguntó cada tabla. */
function mockTablas(filas: Record<string, Record<string, unknown>[]>) {
    const llamadas: { table: string; select?: string; eq?: [string, unknown]; in?: [string, unknown[]] }[] = []

    ;(supabase.from as any).mockImplementation((table: string) => {
        const llamada: { table: string; select?: string; eq?: [string, unknown]; in?: [string, unknown[]] } = { table }
        llamadas.push(llamada)

        const deTabla = (): Record<string, unknown>[] => filas[table] ?? []
        const chain: Record<string, unknown> = {}

        chain.select = vi.fn((columns: string) => {
            llamada.select = columns
            return chain
        })
        chain.eq = vi.fn((column: string, value: unknown) => {
            llamada.eq = [column, value]
            return Promise.resolve({ data: deTabla().filter((fila) => fila[column] === value), error: null })
        })
        chain.in = vi.fn((column: string, values: unknown[]) => {
            llamada.in = [column, values]
            return Promise.resolve({
                data: deTabla().filter((fila) => (values as unknown[]).includes(fila[column])),
                error: null,
            })
        })
        chain.then = (resolve: (value: unknown) => unknown) =>
            Promise.resolve({ data: deTabla(), error: null }).then(resolve)

        return chain
    })

    return llamadas
}

/** Los datos de la cuenta de prueba: un grupo, administrado, con otra persona dentro. */
const FIXTURE = {
    group_members: [
        { group_id: 'group-1', role: 'admin', user_id: 'user-123' },
        { group_id: 'group-1', role: 'member', user_id: 'user-456' },
    ],
    groups: [{ id: 'group-1', name: 'Grupo Test', icon: '🎁' }],
    profiles: [
        { id: 'user-456', display_name: 'Usuario Test', avatar_url: null, birth_date: null, name_day: null },
    ],
    wishlist_items: [{ user_id: 'user-456' }],
}

describe('GroupsTab (con la carga de verdad)', () => {
    const mockUserId = 'user-123'

    beforeEach(() => {
        vi.clearAllMocks()
        sessionStorage.clear()
        // La vista recordada vive fuera del componente (y, sin `localStorage` en este entorno, en
        // memoria del módulo): cada prueba empieza en «Personas», como una primera visita.
        setLastView('people')
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
        ;(getUserAliases as any).mockResolvedValue({})
    })

    // ============================================
    // Carga
    // ============================================
    describe('Carga', () => {
        it('enseña el esqueleto mientras carga y no una rueda', () => {
            ;(supabase.from as any).mockReturnValue({
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
            })

            render(<GroupsTab userId={mockUserId} />)

            expect(screen.getByTestId('personas-loading')).toBeInTheDocument()
            expect(screen.queryByText(/Cargando grupos/)).toBeNull()
        })

        it('vuelve a mostrar la carga cuando cambia el usuario', async () => {
            mockTablas(FIXTURE)

            const { rerender } = render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            // Con el segundo usuario la consulta no resuelve: si el estado de carga no se volviera
            // a encender, se seguirían viendo los grupos del usuario anterior.
            ;(supabase.from as any).mockReturnValue({
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                in: vi.fn().mockReturnThis(),
            })

            rerender(<GroupsTab userId="user-456" />)

            expect(screen.getByTestId('personas-loading')).toBeInTheDocument()
        })

        it('pinta a las personas de tus grupos con el nombre público y sus deseos', async () => {
            mockTablas(FIXTURE)

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toHaveTextContent('Usuario Test')
            })

            expect(screen.getByTestId('person-wishes-user-456')).toHaveTextContent('1 deseo')
            // Tú no sales en la lista (S17).
            expect(screen.queryByTestId('person-user-123')).toBeNull()
        })

        it('pide tu papel y el grupo sin leer el alias del grupo', async () => {
            const llamadas = mockTablas(FIXTURE)

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            const pertenencias = llamadas.find(
                (llamada) => llamada.table === 'group_members' && llamada.eq?.[0] === 'user_id',
            )

            expect(pertenencias?.select).toBe('group_id, role')
            expect(pertenencias?.select).not.toContain('group_alias')
        })

        it('pregunta por los perfiles aparte, sin embed', async () => {
            const llamadas = mockTablas(FIXTURE)

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            const perfiles = llamadas.find((llamada) => llamada.table === 'profiles')

            expect(perfiles?.select).toBe('id, display_name, avatar_url, birth_date, name_day')
        })

        it('aplica tus alias de persona al nombre que ves', async () => {
            ;(getUserAliases as any).mockResolvedValue({ 'user-456': 'Alias Test' })
            mockTablas(FIXTURE)

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(getUserAliases).toHaveBeenCalled()
                expect(screen.getByTestId('person-name-user-456')).toHaveTextContent('Alias Test')
            })

            expect(screen.getByText('Usuario Test · solo la llamas así tú')).toBeInTheDocument()
        })

        it('maneja error en fetch de memberships y lo dice en pantalla', async () => {
            const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

            ;(supabase.from as any).mockReturnValue({
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockResolvedValue({ data: null, error: { message: 'Database error' } }),
            })

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(consoleErrorSpy).toHaveBeenCalledWith(
                    'Error fetching memberships:',
                    expect.any(Object)
                )
            })

            expect(screen.getByTestId('personas-error')).toHaveTextContent(
                'No se han podido cargar tus grupos. Vuelve a entrar en la pestaña.'
            )

            consoleErrorSpy.mockRestore()
        })

        it('sin grupos enseña el vacío con sus dos acciones', async () => {
            mockTablas({ group_members: [] })

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('personas-empty')).toBeInTheDocument()
            })

            expect(screen.getByText('Aquí verás a las personas de tus grupos')).toBeInTheDocument()
        })
    })

    // ============================================
    // Compartir grupo
    // ============================================
    describe('Compartir grupo (T7e: la hoja común con la ficha)', () => {
        async function abrirGruposYCompartir() {
            mockTablas(FIXTURE)
            const user = userEvent.setup()

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            await user.click(screen.getByRole('tab', { name: 'Grupos' }))
            await user.click(within(screen.getByTestId('group-item-group-1')).getByLabelText('Compartir grupo'))

            return user
        }

        it('la fila abre la hoja «Invita a alguien» de su grupo, no el diálogo viejo', async () => {
            await abrirGruposYCompartir()

            expect(await screen.findByTestId('group-invite-sheet')).toBeInTheDocument()
            expect(screen.getByText('Invita a alguien')).toBeInTheDocument()
            expect(screen.getByLabelText('Código de «Grupo Test»')).toHaveValue('group-1')
            expect(screen.getByLabelText('Copiar enlace')).toBeInTheDocument()
            expect(screen.getByLabelText('Copiar código')).toBeInTheDocument()

            // El diálogo viejo —«Invita a tus amigos», «Toca para copiar», «Compartir enlace»— se
            // retiró: una sola hoja para la ficha y la pestaña (S18).
            expect(screen.queryByText('Invita a tus amigos')).toBeNull()
            expect(screen.queryByText('Toca para copiar')).toBeNull()
            expect(screen.queryByLabelText('Compartir enlace')).toBeNull()
        })

        it('«Copiar enlace» copia la URL de invitación con la ruta base del sitio', async () => {
            const user = await abrirGruposYCompartir()
            // `userEvent.setup()` instala su propio portapapeles: el doble se pone después, como
            // hacía el caso viejo de este mismo fichero.
            const escribir = vi.fn().mockResolvedValue(undefined)
            Object.defineProperty(navigator, 'clipboard', {
                value: { writeText: escribir },
                writable: true,
                configurable: true,
            })

            await user.click(screen.getByLabelText('Copiar enlace'))

            await waitFor(() => {
                expect(escribir).toHaveBeenCalledWith(
                    'https://jmoredev.github.io/murodeseos/groups/join?code=group-1',
                )
            })
            expect(await screen.findByText('Enlace copiado al portapapeles')).toBeInTheDocument()
        })

        it('copia el código al portapapeles', async () => {
            const user = await abrirGruposYCompartir()
            const escribir = vi.fn().mockResolvedValue(undefined)
            Object.defineProperty(navigator, 'clipboard', {
                value: { writeText: escribir },
                writable: true,
                configurable: true,
            })

            await user.click(screen.getByLabelText('Copiar código'))

            await waitFor(() => {
                expect(escribir).toHaveBeenCalledWith('group-1')
            })
            expect(await screen.findByText('Código copiado al portapapeles')).toBeInTheDocument()
        })

        it('«Compartir…» abre el compartir del sistema con la invitación del grupo (L64)', async () => {
            // Lo que la pestaña hacía con su diálogo viejo —compartir el enlace por el sistema— se
            // sigue pudiendo, ahora desde la hoja común: mismo mensaje, mismo enlace, mismo título
            // (`shareGroup`/`generateShareMessage`, T7e).
            const user = await abrirGruposYCompartir()
            const compartir = vi.mocked(navigator.share)
            compartir.mockResolvedValue(undefined)

            await user.click(screen.getByLabelText('Compartir…'))

            await waitFor(() => {
                expect(compartir).toHaveBeenCalledWith({
                    title: 'Únete a Grupo Test',
                    text: expect.stringContaining(
                        'https://jmoredev.github.io/murodeseos/groups/join?code=group-1',
                    ),
                })
            })
            // La hoja se queda abierta, como al copiar.
            expect(screen.getByTestId('group-invite-sheet')).toBeInTheDocument()
        })

        it('cierra la hoja correctamente', async () => {
            const user = await abrirGruposYCompartir()

            await user.click(screen.getByLabelText('Cerrar'))

            await waitFor(() => {
                expect(screen.queryByTestId('group-invite-sheet')).not.toBeInTheDocument()
            })
        })
    })

    // ============================================
    // Renombrar grupo (nombre público)
    // ============================================
    describe('Renombrar grupo', () => {
        async function abrirRenombrar() {
            mockTablas(FIXTURE)
            const user = userEvent.setup()

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            // Las opciones del grupo viven en la vista «Grupos» (07): primero se cambia de vista y
            // se abre la hoja «Opciones» del ⋮ de la fila (T7d: la misma que la de la ficha), que
            // es donde vive «Cambiar el nombre del grupo».
            await user.click(screen.getByRole('tab', { name: 'Grupos' }))
            await user.click(screen.getByLabelText('Opciones del grupo Grupo Test'))
            await user.click(screen.getByLabelText('Cambiar el nombre del grupo'))

            return user
        }

        it('abre el diálogo del nombre público (solo admin)', async () => {
            await abrirRenombrar()

            expect(await screen.findByText('Cambiar nombre del grupo')).toBeInTheDocument()
        })

        it('actualiza el nombre en Supabase', async () => {
            const user = await abrirRenombrar()
            ;(updateGroupName as any).mockResolvedValue(true)

            const input = await screen.findByPlaceholderText('Nuevo nombre')
            await user.clear(input)
            await user.type(input, 'Grupo Renombrado')
            await user.click(screen.getByText('Guardar'))

            await waitFor(() => {
                expect(updateGroupName).toHaveBeenCalledWith('group-1', 'Grupo Renombrado')
            })
        })

        it('actualiza la fila tras renombrar', async () => {
            const user = await abrirRenombrar()
            ;(updateGroupName as any).mockResolvedValue(true)

            const input = await screen.findByPlaceholderText('Nuevo nombre')
            await user.clear(input)
            await user.type(input, 'Grupo Renombrado')
            await user.click(screen.getByText('Guardar'))

            await waitFor(() => {
                expect(screen.getByTestId('group-row-group-1')).toHaveAccessibleName(
                    'Grupo Renombrado, 2 participantes'
                )
            })
        })

        it.todo('invalida cache de sessionStorage (pendiente de implementar)')
    })

    // ============================================
    // Eliminar grupo
    // ============================================
    describe('Eliminar grupo', () => {
        async function abrirEliminar() {
            mockTablas(FIXTURE)
            const user = userEvent.setup()

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            // Las opciones del grupo viven en la vista «Grupos» (07): primero se cambia de vista y
            // se abre la hoja «Opciones» del ⋮ de la fila (T7d: la misma que la de la ficha), que
            // es donde vive «Eliminar el grupo».
            await user.click(screen.getByRole('tab', { name: 'Grupos' }))
            await user.click(screen.getByLabelText('Opciones del grupo Grupo Test'))
            await user.click(screen.getByLabelText('Eliminar el grupo'))

            return user
        }

        it('pide confirmación (solo admin)', async () => {
            await abrirEliminar()

            await waitFor(() => {
                expect(screen.getByText('¿Eliminar grupo?')).toBeInTheDocument()
            })
        })

        it('elimina el grupo en Supabase', async () => {
            const user = await abrirEliminar()
            ;(deleteGroup as any).mockResolvedValue(true)

            await user.click(await screen.findByRole('button', { name: 'Eliminar' }))

            await waitFor(() => {
                expect(deleteGroup).toHaveBeenCalledWith('group-1')
            })
        })

        it('deja el vacío cuando ya no queda ninguno', async () => {
            const user = await abrirEliminar()
            ;(deleteGroup as any).mockResolvedValue(true)

            await user.click(await screen.findByRole('button', { name: 'Eliminar' }))

            await waitFor(() => {
                expect(screen.getByTestId('personas-empty')).toBeInTheDocument()
            })
        })
    })

    // ============================================
    // Alias de persona: ya no se edita en la lista (T6c lo lleva a la ficha)
    // ============================================
    describe('Alias', () => {
        it('la lista ya no ofrece editar el alias de nadie', async () => {
            mockTablas(FIXTURE)

            render(<GroupsTab userId={mockUserId} />)

            await waitFor(() => {
                expect(screen.getByTestId('person-name-user-456')).toBeInTheDocument()
            })

            expect(screen.queryByLabelText('Editar alias de Usuario Test')).toBeNull()
            expect(screen.queryByLabelText('Editar alias del grupo')).toBeNull()
        })
    })
})

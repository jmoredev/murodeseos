import React from 'react'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import ProfileSetupPage from '@/app/profile/setup/index'
import { supabase } from '@/lib/supabase'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'

// El mock global de expo-router crea un router nuevo en cada llamada, así que
// aquí se sustituye por uno cuyo `replace` se puede observar.
const routerMocks = vi.hoisted(() => ({ replace: vi.fn() }))
const searchParams = vi.hoisted(() => ({ current: {} as Record<string, string> }))

vi.mock('expo-router', () => ({
    Link: ({ children }: any) => children,
    useRouter: () => ({ replace: routerMocks.replace, push: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
    useFocusEffect: vi.fn(),
    useSegments: () => [],
    usePathname: () => '/',
    useLocalSearchParams: () => searchParams.current,
    useGlobalSearchParams: () => searchParams.current,
}))

const upsert = vi.fn()
/** Deseos que ya tiene el usuario (T10c2): con alguno, el alta no pasa por «Tu primer deseo». */
let deseos: number | 'error' = 1
const consultaDeseos = vi.fn()
let profileAvatar: string | null = null
/** Resolución manual de la lectura del perfil cuando la prueba la deja pendiente. */
let resolverPerfil: ((resultado: { data: { avatar_url: string | null }; error: null }) => void) | null = null

/** Abre el alta con sesión iniciada y el upsert observable. */
function renderSetup(
    user: { id: string } | null = { id: 'user-1' },
    opciones: { cargaPendiente?: boolean } = {},
) {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({ data: { user }, error: null } as any)
    vi.mocked(supabase.from).mockImplementation((tabla: any) => {
        if (tabla === 'profiles') {
            return {
                select: () => ({
                    eq: () => ({
                        maybeSingle: () =>
                            opciones.cargaPendiente
                                ? new Promise((resolve) => {
                                      resolverPerfil = resolve
                                  })
                                : Promise.resolve({ data: { avatar_url: profileAvatar }, error: null }),
                    }),
                }),
                upsert,
            } as any
        }
        if (tabla === 'wishlist_items') {
            const respuesta = deseos === 'error'
                ? Promise.resolve({ count: null, error: { message: 'boom' } })
                : Promise.resolve({ count: deseos, error: null })
            return { select: (...args: any[]) => { consultaDeseos(...args); return { eq: () => respuesta } } } as any
        }
        return { upsert } as any
    })
    return render(<ProfileSetupPage />)
}

/** Completa el paso 1 con un nombre válido y avanza al paso 2. */
function fillStepOneAndContinue(name = 'Ana López') {
    fireEvent.change(screen.getByTestId('setup-name-input'), { target: { value: name } })
    fireEvent.click(screen.getByTestId('setup-continue-button'))
}

/** Elige una opción de un `ProfileSelect` (abre y pulsa la opción). */
function elegir(testID: string, option: string) {
    fireEvent.click(screen.getByTestId(testID))
    fireEvent.click(screen.getByTestId(`${testID}-option-${option}`))
}

beforeEach(() => {
    vi.clearAllMocks()
    searchParams.current = {}
    profileAvatar = null
    resolverPerfil = null
    upsert.mockResolvedValue({ error: null })
    deseos = 1
})

afterEach(() => {
    vi.restoreAllMocks()
})

describe('Alta de usuario nuevo — paso 1 (02 · 1b: identidad)', () => {
    it('pinta la copy del artboard y deja las fechas para el paso 2', () => {
        renderSetup()

        expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument()
        expect(screen.getByText('¿Cómo te van a ver los demás?')).toBeInTheDocument()
        expect(screen.getByText('Así te verán')).toBeInTheDocument()
        expect(screen.getByText('Elige tu dibujo')).toBeInTheDocument()
        expect(screen.getByText('Tu nombre o apodo')).toBeInTheDocument()
        expect(screen.getByText('Mínimo 3 caracteres.')).toBeInTheDocument()
        expect(screen.getByTestId('setup-name-input')).toBeInTheDocument()
        expect(screen.getByTestId('setup-continue-button')).toHaveTextContent('Continuar')
        expect(screen.queryByText('Tu cumpleaños')).not.toBeInTheDocument()
        expect(screen.queryByTestId('setup-shirt-input')).not.toBeInTheDocument()
        expect(screen.queryByTestId('setup-save-button')).not.toBeInTheDocument()
    })

    it('sortea el dibujo por defecto entre los 8 primeros (mock de Math.random)', () => {
        const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
        renderSetup()

        // 0.5 × 8 = 4 → el quinto de la lista es «Libros» (📚).
        expect(random).toHaveBeenCalled()
        expect(screen.getByTestId('setup-preview-avatar')).toHaveTextContent('📚')
        expect(screen.getByLabelText('Libros · Elegido')).toHaveAttribute('aria-checked', 'true')
        expect(screen.getAllByRole('radio')).toHaveLength(8)
        for (const nombre of ['Girasol', 'Guitarra', 'Abuela', 'Bicicleta', 'Libros', 'Balón', 'Gato', 'Luna']) {
            expect(screen.getByLabelText(nombre === 'Libros' ? 'Libros · Elegido' : nombre)).toBeInTheDocument()
        }
        expect(screen.queryByLabelText('Paleta de pintor')).not.toBeInTheDocument()
    })

    it('si el perfil ya tiene dibujo, lo usa en vez de sortearlo', async () => {
        const random = vi.spyOn(Math, 'random').mockReturnValue(0)
        profileAvatar = '🎸'
        renderSetup()

        await waitFor(() => expect(screen.getByTestId('setup-preview-avatar')).toHaveTextContent('🎸'))
        expect(screen.getByLabelText('Guitarra · Elegido')).toBeInTheDocument()
        // El valor aleatorio inicial no gana al guardado que llega de la base.
        expect(random).toHaveBeenCalled()
    })

    it('el dibujo elegido mientras carga el perfil no lo pisa el guardado', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        renderSetup({ id: 'user-1' }, { cargaPendiente: true })

        // La persona elige «Gato» antes de que llegue la lectura del perfil (que trae 🎸).
        fireEvent.click(screen.getByLabelText('Gato'))
        await waitFor(() => expect(resolverPerfil).not.toBeNull())
        await act(async () => {
            resolverPerfil!({ data: { avatar_url: '🎸' }, error: null })
        })

        expect(screen.getByTestId('setup-preview-avatar')).toHaveTextContent('🐱')
        expect(screen.getByLabelText('Gato · Elegido')).toBeInTheDocument()

        fillStepOneAndContinue('Ana López')
        fireEvent.click(screen.getByTestId('setup-save-button'))

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
        expect(upsert.mock.calls[0][0]).toEqual(expect.objectContaining({ avatar_url: '🐱' }))
    })

    it('la vista previa cambia con el nombre y el dibujo elegido', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        renderSetup()

        expect(screen.getByLabelText('Girasol · Elegido')).toBeInTheDocument()
        fireEvent.change(screen.getByTestId('setup-name-input'), { target: { value: 'Ana' } })
        expect(screen.getByTestId('setup-preview-name')).toHaveTextContent('Ana')

        fireEvent.click(screen.getByLabelText('Gato'))
        expect(screen.getByLabelText('Gato · Elegido')).toBeInTheDocument()
        expect(screen.getByLabelText('Girasol')).toBeInTheDocument()
        expect(screen.getByTestId('setup-preview-avatar')).toHaveTextContent('🐱')
        expect(screen.getByTestId('setup-preview-name')).toHaveTextContent('Ana')
    })

    it('no avanza sin un nombre de tres caracteres y no guarda nada', () => {
        renderSetup()

        fireEvent.click(screen.getByTestId('setup-continue-button'))
        expect(screen.getByText('El nombre debe tener al menos 3 caracteres')).toBeInTheDocument()
        expect(screen.getByText('Paso 1 de 2')).toBeInTheDocument()

        fireEvent.change(screen.getByTestId('setup-name-input'), { target: { value: 'ab' } })
        fireEvent.click(screen.getByTestId('setup-continue-button'))
        expect(screen.getByText('El nombre debe tener al menos 3 caracteres')).toBeInTheDocument()
        expect(screen.queryByText('Paso 2 de 2')).not.toBeInTheDocument()

        expect(upsert).not.toHaveBeenCalled()
        expect(routerMocks.replace).not.toHaveBeenCalled()
    })

    it('con el nombre avanza al paso 2 de fechas, sin tallas ni estilo', () => {
        renderSetup()

        fillStepOneAndContinue()

        expect(screen.getByText('Paso 2 de 2')).toBeInTheDocument()
        expect(screen.getByText('¿Cuándo lo celebras?')).toBeInTheDocument()
        expect(screen.getByText('Tu cumpleaños')).toBeInTheDocument()
        expect(screen.getByText('Tu santo (opcional)')).toBeInTheDocument()
        expect(screen.getByTestId('setup-save-button')).toHaveTextContent('Guardar y continuar')
        expect(screen.getByTestId('setup-skip-button')).toHaveTextContent('Ahora no')
        expect(
            screen.getByText('Podrás añadirlas cuando quieras desde tu perfil.'),
        ).toBeInTheDocument()
        expect(screen.queryByTestId('setup-shirt-input')).not.toBeInTheDocument()
        expect(screen.queryByTestId('setup-brands-input')).not.toBeInTheDocument()
        expect(upsert).not.toHaveBeenCalled()
    })

    it('sigue mandando a /login cuando no hay sesión', async () => {
        renderSetup(null)

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/login'))
    })

    it('vuelve al paso 1 sin perder el nombre', () => {
        renderSetup()

        fillStepOneAndContinue('Ana López')
        fireEvent.click(screen.getByTestId('setup-back-button'))

        expect(screen.getByTestId('setup-name-input')).toHaveValue('Ana López')
        expect(screen.queryByText('Paso 2 de 2')).not.toBeInTheDocument()
    })
})

describe('Alta de usuario nuevo — paso 2 (02 · 1c: fechas y santo)', () => {
    it('guarda nombre, dibujo y fechas en un solo upsert, con el santo en el año 2000', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        renderSetup()

        fireEvent.change(screen.getByTestId('setup-name-input'), { target: { value: 'Nerea López' } })
        fireEvent.click(screen.getByLabelText('Gato'))
        fireEvent.click(screen.getByTestId('setup-continue-button'))
        elegir('setup-birth-day', '14')
        elegir('setup-birth-month', '3')
        elegir('setup-birth-year', '1990')
        elegir('setup-santo-day', '13')
        elegir('setup-santo-month', '12')
        fireEvent.click(screen.getByTestId('setup-save-button'))

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
        expect(upsert).toHaveBeenCalledTimes(1)
        const fila = upsert.mock.calls[0][0]
        expect(fila).toEqual(
            expect.objectContaining({
                id: 'user-1',
                display_name: 'Nerea López',
                avatar_url: '🐱',
                birth_date: '1990-03-14',
                name_day: '2000-12-13',
            }),
        )
        for (const columna of ['shirt_size', 'pants_size', 'shoe_size', 'favorite_brands', 'favorite_color']) {
            expect(fila).not.toHaveProperty(columna)
        }
    })

    it('sin año guarda el cumpleaños con el año marcador 1904 (bisiesto)', async () => {
        renderSetup()

        fillStepOneAndContinue('Ana López')
        elegir('setup-birth-day', '29')
        elegir('setup-birth-month', '2')
        fireEvent.click(screen.getByTestId('setup-save-button'))

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
        expect(upsert).toHaveBeenCalledTimes(1)
        expect(upsert.mock.calls[0][0]).toEqual(
            expect.objectContaining({ birth_date: '1904-02-29', name_day: null }),
        )
    })

    it('«Ahora no» guarda nombre y dibujo con las fechas vacías', async () => {
        renderSetup()

        fillStepOneAndContinue("O'Neil")
        elegir('setup-birth-day', '14')
        elegir('setup-birth-month', '3')
        elegir('setup-birth-year', '1990')
        elegir('setup-santo-day', '13')
        elegir('setup-santo-month', '12')
        fireEvent.click(screen.getByTestId('setup-skip-button'))

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
        expect(upsert).toHaveBeenCalledTimes(1)
        const fila = upsert.mock.calls[0][0]
        expect(fila).toEqual(
            expect.objectContaining({
                display_name: "O'Neil",
                birth_date: null,
                name_day: null,
            }),
        )
        for (const columna of ['shirt_size', 'pants_size', 'shoe_size', 'favorite_brands', 'favorite_color']) {
            expect(fila).not.toHaveProperty(columna)
        }
    })
})

describe('Alta de usuario nuevo — sugerencia de santo por nombre (02 · 1c, S27)', () => {
    it('con Lucía sugiere el 13 de diciembre, sin paréntesis, y «Sí, es ese» rellena el santo', async () => {
        renderSetup()

        fillStepOneAndContinue('Lucía')

        expect(
            screen.getByText(
                'Sugerencia: el santo de Lucía es el 13 de diciembre. ¿Es el tuyo?',
            ),
        ).toBeInTheDocument()
        expect(screen.queryByTestId('setup-santo-day')).not.toBeInTheDocument()

        fireEvent.click(screen.getByText('Sí, es ese'))
        expect(screen.queryByText(/Sugerencia:/)).not.toBeInTheDocument()
        expect(screen.getByTestId('setup-santo-day')).toHaveTextContent('13')
        expect(screen.getByTestId('setup-santo-month')).toHaveTextContent('diciembre')

        fireEvent.click(screen.getByTestId('setup-save-button'))
        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
        expect(upsert.mock.calls[0][0]).toEqual(
            expect.objectContaining({ name_day: '2000-12-13' }),
        )
    })

    it('con varias fechas sugiere la primera del año (Laura → 1 de junio)', () => {
        renderSetup()

        fillStepOneAndContinue('Laura')

        expect(
            screen.getByText('Sugerencia: el santo de Laura es el 1 de junio. ¿Es el tuyo?'),
        ).toBeInTheDocument()
    })

    it('«No, otra fecha» descarta la sugerencia, enseña los selectores y enfoca el día', async () => {
        renderSetup()

        fillStepOneAndContinue('lucia')

        expect(
            screen.getByText('Sugerencia: el santo de lucia es el 13 de diciembre. ¿Es el tuyo?'),
        ).toBeInTheDocument()
        fireEvent.click(screen.getByText('No, otra fecha'))

        expect(screen.queryByText(/Sugerencia:/)).not.toBeInTheDocument()
        const dia = screen.getByTestId('setup-santo-day')
        expect(dia).toBeInTheDocument()
        await waitFor(() => expect(document.activeElement).toBe(dia))
    })

    it('un nombre como «Constructor» no rompe el paso 2 ni sugiere nada', () => {
        renderSetup()

        fillStepOneAndContinue('Constructor')

        expect(screen.getByText('Paso 2 de 2')).toBeInTheDocument()
        expect(screen.queryByText(/Sugerencia:/)).not.toBeInTheDocument()
        expect(screen.getByTestId('setup-santo-day')).toBeInTheDocument()
        expect(screen.getByTestId('setup-santo-month')).toBeInTheDocument()
    })

    it('«No, otra fecha» sólo descarta ese nombre: con otro nombre vuelve a sugerir', () => {
        renderSetup()

        fillStepOneAndContinue('Lucía')
        fireEvent.click(screen.getByText('No, otra fecha'))
        expect(screen.queryByText(/Sugerencia:/)).not.toBeInTheDocument()

        fireEvent.click(screen.getByTestId('setup-back-button'))
        fireEvent.change(screen.getByTestId('setup-name-input'), { target: { value: 'José' } })
        fireEvent.click(screen.getByTestId('setup-continue-button'))

        expect(
            screen.getByText('Sugerencia: el santo de José es el 19 de marzo. ¿Es el tuyo?'),
        ).toBeInTheDocument()

        // El mismo nombre (aunque se escriba en minúsculas) sigue descartado.
        fireEvent.click(screen.getByText('No, otra fecha'))
        fireEvent.click(screen.getByTestId('setup-back-button'))
        fireEvent.change(screen.getByTestId('setup-name-input'), { target: { value: 'JOSÉ' } })
        fireEvent.click(screen.getByTestId('setup-continue-button'))

        expect(screen.queryByText(/Sugerencia:/)).not.toBeInTheDocument()
        expect(screen.getByTestId('setup-santo-day')).toBeInTheDocument()
    })

    it('sin coincidencia en el santoral sólo enseña los selectores', () => {
        renderSetup()

        fillStepOneAndContinue('Zzz')

        expect(screen.queryByText(/Sugerencia:/)).not.toBeInTheDocument()
        expect(screen.getByTestId('setup-santo-day')).toBeInTheDocument()
        expect(screen.getByTestId('setup-santo-month')).toBeInTheDocument()
    })
})

describe('Alta de usuario nuevo — next de invitación (T10b2)', () => {
    it('al terminar continúa al next interno en vez de a la portada', async () => {
        searchParams.current = { next: '/groups/join?code=K7P2QX&de=etiqueta123' }
        renderSetup()

        fillStepOneAndContinue('Ana López')
        fireEvent.click(screen.getByTestId('setup-save-button'))

        await waitFor(() =>
            expect(routerMocks.replace).toHaveBeenCalledWith(
                '/groups/join?code=K7P2QX&de=etiqueta123',
            ),
        )
        expect(routerMocks.replace).not.toHaveBeenCalledWith('/')
    })

    it('«Ahora no» también continúa al next interno', async () => {
        searchParams.current = { next: '/groups/join?code=K7P2QX&de=etiqueta123' }
        renderSetup()

        fillStepOneAndContinue('Ana López')
        fireEvent.click(screen.getByTestId('setup-skip-button'))

        await waitFor(() =>
            expect(routerMocks.replace).toHaveBeenCalledWith(
                '/groups/join?code=K7P2QX&de=etiqueta123',
            ),
        )
    })

    it('ignora un next externo y vuelve a la portada', async () => {
        searchParams.current = { next: '//evil.com' }
        renderSetup()

        fillStepOneAndContinue('Ana López')
        fireEvent.click(screen.getByTestId('setup-save-button'))

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
    })
})

describe('después del alta: «Tu primer deseo» (T10c2, S27)', () => {
    async function guardarSinFechas() {
        fillStepOneAndContinue('Lucía Pérez')
        fireEvent.click(await screen.findByRole('button', { name: 'Ahora no' }))
    }

    it('sin deseos y sin `next`, «Ahora no» lleva a «Tu primer deseo» con el nombre y el dibujo', async () => {
        deseos = 0
        renderSetup()
        await guardarSinFechas()

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledTimes(1))
        const destino = routerMocks.replace.mock.calls[0][0]
        expect(destino).toEqual({
            pathname: '/onboarding/primer-deseo',
            params: { nombre: 'Lucía', dibujo: upsert.mock.calls[0][0].avatar_url },
        })
        expect(consultaDeseos).toHaveBeenCalledWith('id', { count: 'exact', head: true })
    })

    it('sin deseos y sin `next`, «Guardar y continuar» también lleva a «Tu primer deseo»', async () => {
        deseos = 0
        renderSetup()
        fillStepOneAndContinue('Ana')
        fireEvent.click(await screen.findByRole('button', { name: 'Guardar y continuar' }))

        await waitFor(() =>
            expect(routerMocks.replace).toHaveBeenCalledWith(
                expect.objectContaining({ pathname: '/onboarding/primer-deseo' }),
            ),
        )
    })

    it('con algún deseo va a la portada', async () => {
        deseos = 2
        renderSetup()
        await guardarSinFechas()

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
    })

    it('si no se pueden contar los deseos no bloquea: va a la portada', async () => {
        deseos = 'error'
        renderSetup()
        await guardarSinFechas()

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/'))
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('con `next` (invitación) salta «Tu primer deseo» y ni siquiera cuenta los deseos', async () => {
        deseos = 0
        searchParams.current = { next: '/groups/join?code=ABC123' }
        renderSetup()
        await guardarSinFechas()

        await waitFor(() => expect(routerMocks.replace).toHaveBeenCalledWith('/groups/join?code=ABC123'))
        expect(consultaDeseos).not.toHaveBeenCalled()
    })
})

import React from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileTab } from '@/components/ProfileTab';
import { TourStateProvider } from '@/components/tour/TourState';
import { supabase } from '@/lib/supabase';

/**
 * El índice del perfil (10 · P3, T3a): deja de ser un formulario largo y pasa a decir quién eres y
 * a qué apartado entrar. Lo que se ancla aquí es lo que el tramo promete:
 *
 * - las dos filas dicen **lo que hay** y, si está vacío, lo dicen («Sin fechas», «Sin tallas»), y
 *   siguen llevando a su pantalla (que llega en T3b: aquí sólo se comprueba la navegación);
 * - el dibujo **se guarda al elegirlo** (nota 5 del artboard), con aviso honesto si falla, y un
 *   emoji guardado que no está entre los doce se sigue viendo (S11);
 * - cerrar sesión pide confirmación con el correo real de la cuenta y sólo entonces llama a
 *   `lib/sign-out` (S11);
 * - «Novedades» abre el modal a mano y «Ver el tour otra vez» relanza el tour de la sesión.
 */

const routerMocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

/**
 * `useFocusEffect` de expo-router: el índice vuelve a leer la fila al recuperar el foco (al volver
 * de `/profile/datos` o `/profile/tallas`), así que aquí se guardan las llamadas para poder
 * dispararlas a mano, como haría el router al volver de un apartado.
 */
const focusCallbacks = vi.hoisted(() => [] as (() => void)[]);

vi.mock('expo-router', () => ({
    Link: ({ children }: { children: React.ReactNode }) => children,
    useRouter: () => routerMocks,
    useFocusEffect: (callback: () => void) => {
        focusCallbacks.push(callback);
    },
    useSegments: () => [],
    usePathname: () => '/',
    useLocalSearchParams: () => ({}),
    useGlobalSearchParams: () => ({}),
}));

// El modal de novedades se pinta en la portada: aquí sólo se comprueba que la fila pide abrirlo.
const novedades = vi.hoisted(() => ({ openWhatsNew: vi.fn() }));
vi.mock('@/components/WhatsNewModal', () => ({
    default: () => null,
    openWhatsNew: novedades.openWhatsNew,
}));

const cerrarSesion = vi.hoisted(() => vi.fn());
vi.mock('@/lib/sign-out', () => ({ signOut: cerrarSesion }));

// El enlace de recuperación sale de `getSiteBaseUrl()` para conservar la ruta base de GitHub Pages.
vi.mock('@/lib/site-url', () => ({
    getGithubPagesBasePath: vi.fn(() => '/murodeseos'),
    getSiteBaseUrl: vi.fn(() => 'https://jmoredev.github.io/murodeseos'),
}));

const EMAIL = 'lucia.martin@gmail.com';

const PERFIL_GUARDADO = {
    display_name: 'Lucía',
    avatar_url: '🌻',
    birth_date: '1990-03-14',
    name_day: '2000-12-13',
    shirt_size: 'L',
    pants_size: '42',
    shoe_size: '39',
    favorite_brands: '',
    favorite_color: '',
};

/** Lo que devuelve el doble de la base: una fila, un error de lectura y el registro de escrituras. */
const bd = {
    fila: { ...PERFIL_GUARDADO } as Record<string, unknown> | null,
    errorLectura: null as { message: string } | null,
    errorEscritura: null as { message: string } | null,
    /** `true` deja la lectura colgada para poder mirar el estado de carga. */
    colgada: false,
    /** `true` deja cada lectura esperando a que el test la resuelva, para forzar su orden. */
    diferida: false,
    /** Resoluciones pendientes de las lecturas diferidas, en el orden en que se pidieron. */
    pendientes: [] as ((data: Record<string, unknown> | null) => void)[],
    escrituras: [] as Record<string, unknown>[],
    filtros: [] as [string, unknown][],
};

function doblarBase() {
    vi.mocked(supabase.from).mockImplementation((() => ({
        select: () => ({
            eq: (columna: string, valor: unknown) => ({
                single: () => {
                    bd.filtros.push([columna, valor]);

                    if (bd.colgada) return new Promise(() => {});

                    if (bd.diferida) {
                        return new Promise((resolver) => {
                            bd.pendientes.push((data) =>
                                resolver({ data, error: bd.errorLectura }),
                            );
                        });
                    }

                    return Promise.resolve({ data: bd.fila, error: bd.errorLectura });
                },
            }),
        }),
        update: (valores: Record<string, unknown>) => {
            bd.escrituras.push(valores);

            return {
                eq: (columna: string, valor: unknown) => {
                    bd.filtros.push([columna, valor]);

                    return Promise.resolve({ error: bd.errorEscritura });
                },
            };
        },
    })) as never);

    vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: { id: 'user-1', email: EMAIL } },
        error: null,
    } as never);
}

function pintar(restartTour?: () => void) {
    const contenido = <ProfileTab userId="user-1" />;

    if (!restartTour) return render(contenido);

    return render(
        <TourStateProvider value={{ active: false, requestedTab: null, reportTab: vi.fn(), restartTour }}>
            {contenido}
        </TourStateProvider>,
    );
}

const anchoOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');

/**
 * Ancho de la ventana para `useIsDesktop` (umbral `> 768`). Los casos del índice móvil corren a
 * 375 px y el escritorio del panel de T3b, a 1200.
 */
function setAncho(width: number) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

beforeEach(() => {
    vi.clearAllMocks();
    focusCallbacks.length = 0;
    setAncho(375);
    bd.fila = { ...PERFIL_GUARDADO };
    bd.errorLectura = null;
    bd.errorEscritura = null;
    bd.colgada = false;
    bd.diferida = false;
    bd.pendientes.length = 0;
    bd.escrituras.length = 0;
    bd.filtros.length = 0;
    cerrarSesion.mockResolvedValue(undefined);
    vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValue({ data: {}, error: null } as never);
    doblarBase();
});

describe('ProfileTab · el índice dice quién eres', () => {
    it('pinta el título, la tarjeta «Tú» con sus fechas y el correo de la cuenta', async () => {
        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('Lucía')).toBeInTheDocument();
        expect(screen.getByText('Perfil')).toBeInTheDocument();
        expect(screen.getByText('Elige qué quieres cambiar.')).toBeInTheDocument();
        expect(screen.getByText('Cumple el 14 de marzo')).toBeInTheDocument();
        expect(screen.getByText('Santo el 13 de diciembre')).toBeInTheDocument();
        expect(screen.getByText(EMAIL)).toBeInTheDocument();
        expect(screen.getByText('Toca tu dibujo si quieres cambiarlo.')).toBeInTheDocument();
    });

    it('las filas resumen lo guardado y llevan a su apartado', async () => {
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('Lucía · 14 de marzo · santo 13 dic')).toBeInTheDocument();
        expect(screen.getByText('Camiseta L · Pantalón 42 · Calzado 39')).toBeInTheDocument();

        await user.click(screen.getByTestId('profile-row-datos'));
        expect(routerMocks.push).toHaveBeenCalledWith('/profile/datos');

        await user.click(screen.getByTestId('profile-row-tallas'));
        expect(routerMocks.push).toHaveBeenCalledWith('/profile/tallas');
    });

    it('con el perfil vacío las filas lo dicen y siguen llevando a su pantalla', async () => {
        bd.fila = { ...PERFIL_GUARDADO, birth_date: null, name_day: null, shirt_size: '', pants_size: '', shoe_size: '' };
        const user = userEvent.setup();

        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('Sin fechas')).toBeInTheDocument();
        expect(screen.getByText('Sin tallas')).toBeInTheDocument();

        await user.click(screen.getByTestId('profile-row-datos'));
        expect(routerMocks.push).toHaveBeenCalledWith('/profile/datos');
    });

    it('un emoji guardado que no está entre los doce se sigue viendo (S11)', async () => {
        bd.fila = { ...PERFIL_GUARDADO, avatar_url: '🦄' };

        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('🦄')).toBeInTheDocument();
    });
});

describe('ProfileTab · la carga usa el esqueleto de T2a', () => {
    it('anuncia la carga una vez y no pinta la rueda de antes', () => {
        bd.colgada = true;

        render(<ProfileTab userId="user-1" />);

        expect(screen.getByTestId('profile-loading')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Cargando tu perfil');
        expect(screen.queryByRole('progressbar')).toBeNull();
    });
});

describe('ProfileTab · el dibujo se guarda al elegirlo', () => {
    it('abre la hoja con la copy del artboard y guarda sólo el avatar de la propia fila', async () => {
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('profile-avatar-button'));

        expect(screen.getByText('Elige tu dibujo')).toBeInTheDocument();
        expect(
            screen.getByText('Es el dibujo que ven tus grupos. Se guarda al elegir.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Solo emoji: no hay que subir ninguna foto.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Listo, ya está elegido' })).toBeInTheDocument();

        await user.click(screen.getByRole('radio', { name: 'Guitarra' }));

        await waitFor(() => expect(bd.escrituras).toEqual([{ avatar_url: '🎸' }]));
        expect(bd.filtros).toContainEqual(['id', 'user-1']);
        // La marca de elegido es estado, no sólo color: el nombre lleva «· Elegido» y el radio su
        // `aria-checked`.
        await waitFor(() =>
            expect(screen.getByRole('radio', { name: /Guitarra/ })).toHaveAttribute(
                'aria-checked',
                'true',
            ),
        );
    });

    it('si el guardado falla lo dice y no deja el dibujo cambiado a medias', async () => {
        bd.errorEscritura = { message: 'permiso denegado' };
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('profile-avatar-button'));
        await user.click(screen.getByRole('radio', { name: 'Guitarra' }));

        expect(
            await screen.findByText('No hemos podido guardar tu dibujo. Inténtalo otra vez.'),
        ).toBeInTheDocument();

        // La comprobación se hace en la tarjeta del índice, no en la hoja: la hoja pinta siempre el
        // Girasol como una de sus opciones, así que mirar dentro de ella no diría nada del dibujo
        // guardado.
        await user.click(screen.getByRole('button', { name: 'Listo, ya está elegido' }));

        const dibujo = screen.getByTestId('profile-avatar-button');
        expect(dibujo).toHaveTextContent('🌻');
        expect(dibujo).not.toHaveTextContent('🎸');
    });
});

describe('ProfileTab · cerrar sesión', () => {
    it('el correo de la cuenta se guarda aunque falle la lectura del perfil', async () => {
        // La fila puede no llegar; el correo sale de la sesión y sin él la confirmación de cerrar
        // sesión no podría decir con qué correo se vuelve a entrar ni mandar el enlace.
        bd.errorLectura = { message: 'sin permisos' };
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('sign-out-button'));

        expect(
            within(screen.getByRole('dialog')).getByText(
                `Tendrás que volver a entrar con tu correo ${EMAIL} y tu contraseña.`,
            ),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Seguir dentro' }));
        await user.click(screen.getByTestId('profile-row-password'));

        expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(EMAIL, {
            redirectTo: 'https://jmoredev.github.io/murodeseos/reset-password',
        });
    });

    it('pide confirmación con el correo real antes de salir, y «Seguir dentro» no sale', async () => {
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('sign-out-button'));

        const dialogo = screen.getByRole('dialog');
        expect(within(dialogo).getByText('¿Cerrar sesión?')).toBeInTheDocument();
        expect(
            within(dialogo).getByText(
                `Tendrás que volver a entrar con tu correo ${EMAIL} y tu contraseña.`,
            ),
        ).toBeInTheDocument();
        expect(
            within(dialogo).getByText(
                'No se borra nada: tus listas, tus grupos y tus reservas se quedan como están.',
            ),
        ).toBeInTheDocument();

        await user.click(within(dialogo).getByRole('button', { name: 'Seguir dentro' }));
        expect(cerrarSesion).not.toHaveBeenCalled();

        await user.click(screen.getByTestId('sign-out-button'));
        await user.click(screen.getByRole('button', { name: 'Sí, cerrar sesión' }));

        expect(cerrarSesion).toHaveBeenCalledTimes(1);
    });
});

describe('ProfileTab · las filas de la app', () => {
    it('«Novedades» abre el modal a mano', async () => {
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('profile-row-whats-new'));

        expect(novedades.openWhatsNew).toHaveBeenCalledTimes(1);
    });

    it('«Ver el tour otra vez» relanza el tour de la sesión (sin tocar la marca)', async () => {
        const restartTour = vi.fn();
        const user = userEvent.setup();
        pintar(restartTour);

        await user.click(await screen.findByTestId('profile-row-tour'));

        expect(restartTour).toHaveBeenCalledTimes(1);
    });
});

describe('ProfileTab · cambiar contraseña', () => {
    it('manda el enlace al correo de la cuenta al tocarla y lo confirma', async () => {
        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('profile-row-password'));

        expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(EMAIL, {
            redirectTo: 'https://jmoredev.github.io/murodeseos/reset-password',
        });
        // La fila ya dice «Te enviamos un enlace a tu correo.»: lo que se comprueba es el brindis
        // que confirma el envío, que es un `role="status"`.
        expect(await screen.findByRole('status')).toHaveTextContent(
            'Te enviamos un enlace a tu correo.',
        );
    });

    it('si el servidor dice que hay demasiados enlaces seguidos, lo dice y no finge que fue', async () => {
        vi.mocked(supabase.auth.resetPasswordForEmail).mockResolvedValueOnce({
            data: {},
            error: { status: 429, code: 'over_email_send_rate_limit', message: 'rate limit' },
        } as never);

        const user = userEvent.setup();
        render(<ProfileTab userId="user-1" />);

        await user.click(await screen.findByTestId('profile-row-password'));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Se pidieron demasiados enlaces seguidos. Espera unos minutos e inténtalo otra vez.',
        );
        // Y no se anuncia un envío que no ha ocurrido.
        expect(screen.queryByRole('status')).toBeNull();
    });
});

afterAll(() => {
    if (anchoOriginal) Object.defineProperty(window, 'innerWidth', anchoOriginal);
});

describe('ProfileTab · el índice se refresca al volver de un apartado', () => {
    it('vuelve a leer la fila y su resumen dice lo nuevo', async () => {
        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('Lucía · 14 de marzo · santo 13 dic')).toBeInTheDocument();

        // El apartado guardó otro nombre; al recuperar el foco el índice lo vuelve a leer.
        bd.fila = { ...PERFIL_GUARDADO, display_name: 'Marta' };
        const enfocar = focusCallbacks.at(-1);
        expect(typeof enfocar).toBe('function');

        await act(async () => {
            enfocar?.();
        });

        expect(
            await screen.findByText('Marta · 14 de marzo · santo 13 dic'),
        ).toBeInTheDocument();
    });

    it('con dos relecturas a la vez, sólo la última puede dejar su resultado', async () => {
        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('Lucía · 14 de marzo · santo 13 dic')).toBeInTheDocument();

        // Dos relecturas al recuperar el foco (volver de un apartado y volver a entrar) cuyos
        // resultados pueden llegar en cualquier orden: la primera se queda pendiente y contesta
        // la segunda con lo recién guardado.
        bd.diferida = true;
        const enfocar = focusCallbacks.at(-1);

        await act(async () => {
            enfocar?.();
            enfocar?.();
        });

        expect(bd.pendientes).toHaveLength(2);

        await act(async () => {
            bd.pendientes[1]({ ...PERFIL_GUARDADO, display_name: 'Marta' });
        });

        expect(
            await screen.findByText('Marta · 14 de marzo · santo 13 dic'),
        ).toBeInTheDocument();

        // La respuesta vieja llega la última y no puede pisar lo que ya se leyó.
        await act(async () => {
            bd.pendientes[0]({ ...PERFIL_GUARDADO, display_name: 'Lucía' });
        });

        expect(screen.getByText('Marta · 14 de marzo · santo 13 dic')).toBeInTheDocument();
        expect(screen.queryByText('Lucía · 14 de marzo · santo 13 dic')).toBeNull();
    });
});

describe('ProfileTab · escritorio: el raíl elige el apartado', () => {
    it('pinta el apartado 1 en el panel y la fila elegida lo dice con aria-current', async () => {
        setAncho(1200);

        render(<ProfileTab userId="user-1" />);

        expect(await screen.findByText('Edita tu perfil · apartado 1 de 2')).toBeInTheDocument();
        expect(
            screen.getByText('Así te ven tus grupos. Solo se guarda este apartado.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('profile-row-datos')).toHaveAttribute('aria-current', 'page');
        expect(screen.getByTestId('profile-row-tallas')).not.toHaveAttribute('aria-current');
        // El panel ya no es un aviso de que hay que elegir: enseña el apartado.
        expect(screen.queryByText('Elige un apartado')).toBeNull();
    });

    it('la fila del raíl cambia el panel sin navegar y «El otro apartado» vuelve al primero', async () => {
        setAncho(1200);
        const user = userEvent.setup();

        render(<ProfileTab userId="user-1" />);

        await screen.findByText('Edita tu perfil · apartado 1 de 2');
        await user.click(screen.getByTestId('profile-row-tallas'));

        expect(routerMocks.push).not.toHaveBeenCalled();
        expect(await screen.findByText('Edita tu perfil · apartado 2 de 2')).toBeInTheDocument();
        expect(screen.getByTestId('profile-row-tallas')).toHaveAttribute('aria-current', 'page');
        expect(
            screen.getByText('Para que acierten con el regalo.'),
        ).toBeInTheDocument();
        expect(screen.getByText('El otro apartado')).toBeInTheDocument();

        await user.click(screen.getByTestId('profile-other-section'));

        expect(await screen.findByText('Edita tu perfil · apartado 1 de 2')).toBeInTheDocument();
    });

    it('guardar en el panel actualiza la fila del índice sin recargar', async () => {
        setAncho(1200);
        const user = userEvent.setup();

        render(<ProfileTab userId="user-1" />);

        const nombre = await screen.findByTestId('profile-name-input');
        await user.clear(nombre);
        await user.type(nombre, 'Marta');
        await user.click(screen.getByTestId('profile-datos-save'));

        expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
        expect(await screen.findByText('Marta · 14 de marzo · santo 13 dic')).toBeInTheDocument();
        expect(screen.getByTestId('profile-row-datos')).toHaveAttribute(
            'aria-label',
            'Tus datos y fechas. Marta · 14 de marzo · santo 13 dic',
        );
    });
});

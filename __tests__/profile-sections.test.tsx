import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileDatosSection } from '@/components/profile/ProfileDatosSection';
import { ProfileTallasSection } from '@/components/profile/ProfileTallasSection';
import { supabase } from '@/lib/supabase';

/**
 * Los dos apartados del perfil (10 · P1 y P2, T3b): «Tus datos y fechas» y «Tallas y gustos».
 *
 * Lo que se ancla aquí es lo que el tramo promete:
 *
 * - **cada pantalla guarda sólo sus columnas** de la fila propia y no reescribe las que no han
 *   cambiado (S10/S11: el guardado es por apartado);
 * - **el cumpleaños lleva año** y se escribe `AAAA-MM-DD`; **el santo sólo día y mes** y se escribe
 *   con el año fijo `2000` (bisiesto: el 29 de febrero es válido) (S10/S11);
 * - una talla guardada que **no está en la lista** («42 larga») se enseña como «Otra…» con su texto
 *   y no se pierde al guardar otra cosa (S10);
 * - el nombre de menos de 3 letras **no deja guardar** y lo dice donde está el campo y en la barra;
 * - si el guardado falla, **lo escrito sigue ahí**; sin conexión la barra ofrece «Reintentar»;
 * - el verde «Cambios guardados» y «La fila del índice ya lo dice.» sólo aparecen al guardar.
 */

const PERFIL = {
    display_name: 'Lucía',
    avatar_url: '🌻',
    birth_date: '1990-03-14',
    name_day: '2000-12-13',
    shirt_size: 'L',
    pants_size: '42',
    shoe_size: '39',
    favorite_brands: "Levi's, Fender",
    favorite_color: 'azul marino',
};

const bd = {
    fila: { ...PERFIL } as Record<string, unknown> | null,
    errorLectura: null as { message: string } | null,
    errorEscritura: null as { message: string } | null,
    /** `true` deja la lectura colgada para poder mirar el estado de carga. */
    colgada: false,
    escrituras: [] as Record<string, unknown>[],
};

function doblarBase() {
    vi.mocked(supabase.from).mockImplementation((() => ({
        select: () => ({
            eq: () => ({
                single: () => {
                    if (bd.colgada) return new Promise(() => {});

                    return Promise.resolve({ data: bd.fila, error: bd.errorLectura });
                },
            }),
        }),
        update: (valores: Record<string, unknown>) => {
            bd.escrituras.push(valores);

            return {
                eq: () => Promise.resolve({ error: bd.errorEscritura }),
            };
        },
    })) as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    bd.fila = { ...PERFIL };
    bd.errorLectura = null;
    bd.errorEscritura = null;
    bd.colgada = false;
    bd.escrituras.length = 0;
    doblarBase();
});

/** Elige una opción del control de lista (`ProfileSelect`): se abre y se toca la opción. */
async function elegir(
    user: ReturnType<typeof userEvent.setup>,
    testID: string,
    opcion: string,
) {
    await user.click(screen.getByTestId(testID));
    await user.click(screen.getByTestId(`${testID}-option-${opcion}`));
}

describe('Tus datos y fechas · la pantalla (P1)', () => {
    it('pinta la copy del artboard, la tarjeta del nombre y la barra de guardado', async () => {
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByText('Tus datos y fechas')).toBeInTheDocument();
        expect(screen.getByText('Solo cambias lo de esta pantalla.')).toBeInTheDocument();
        expect(screen.getByText('Tu nombre')).toBeInTheDocument();
        expect(
            screen.getByText('Mínimo 3 letras. Es el nombre que verán tus grupos.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Tus fechas')).toBeInTheDocument();
        expect(screen.getByText('Solo el día y el mes')).toBeInTheDocument();
        expect(screen.getByText('Se guarda solo este apartado.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
        expect(screen.getByTestId('profile-name-input')).toHaveValue('Lucía');
    });

    it('un año de nacimiento fuera de la ventana del selector se sigue viendo', async () => {
        bd.fila = { ...PERFIL, birth_date: '1900-03-14' };
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByTestId('profile-birth-year')).toHaveTextContent('1900');
    });

    it('un cumpleaños con año marcador 1904 se muestra como «Sin año»', async () => {
        bd.fila = { ...PERFIL, birth_date: '1904-03-14' };
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByTestId('profile-birth-year')).toHaveTextContent('Sin año');
    });

    it('elegir «Sin año» guarda el año marcador 1904', async () => {
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        await screen.findByTestId('profile-birth-year');
        await elegir(user, 'profile-birth-year', 'none');
        await user.click(screen.getByTestId('profile-datos-save'));

        await waitFor(() => expect(bd.escrituras).toEqual([{ birth_date: '1904-03-14' }]));
    });

    it('guarda sólo su nombre: no reescribe las fechas que no han cambiado', async () => {
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        const nombre = await screen.findByTestId('profile-name-input');
        await user.clear(nombre);
        await user.type(nombre, 'Lucía Mar');
        await user.click(screen.getByTestId('profile-datos-save'));

        await waitFor(() => expect(bd.escrituras).toEqual([{ display_name: 'Lucía Mar' }]));
        expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
        expect(screen.getByText('La fila del índice ya lo dice.')).toBeInTheDocument();
    });

    it('el cumpleaños se guarda con año y el santo con el año fijo 2000', async () => {
        bd.fila = { ...PERFIL, birth_date: null, name_day: null };
        const user = userEvent.setup();
        const onSaved = vi.fn();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} onSaved={onSaved} />);

        await screen.findByTestId('profile-birth-day');
        await elegir(user, 'profile-birth-day', '14');
        await elegir(user, 'profile-birth-month', '3');
        await elegir(user, 'profile-birth-year', '1990');
        await elegir(user, 'profile-santo-day', '29');
        await elegir(user, 'profile-santo-month', '2');

        await user.click(screen.getByTestId('profile-datos-save'));

        await waitFor(() =>
            expect(bd.escrituras).toEqual([
                { birth_date: '1990-03-14', name_day: '2000-02-29' },
            ]),
        );
        // El índice recibe el cambio para que su fila diga lo nuevo sin recargar.
        expect(onSaved).toHaveBeenCalledWith({
            birth_date: '1990-03-14',
            name_day: '2000-02-29',
        });
    });

    it('un nombre de menos de 3 letras no deja guardar y lo dice en el campo y en la barra', async () => {
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        const nombre = await screen.findByTestId('profile-name-input');
        await user.clear(nombre);
        await user.type(nombre, 'Lu');

        expect(
            screen.getByText('Escribe al menos 3 letras: es el nombre que verán tus grupos.'),
        ).toBeInTheDocument();
        expect(screen.getByText('Corrige tu nombre para poder guardar.')).toBeInTheDocument();
        expect(screen.getByTestId('profile-name-input')).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByTestId('profile-datos-save')).toBeDisabled();
        // Deshabilitado de verdad: no hay ninguna escritura pendiente.
        expect(bd.escrituras).toEqual([]);
    });

    it('si el guardado falla por otra causa, lo escrito sigue ahí y se puede reintentar', async () => {
        bd.errorEscritura = { message: 'permiso denegado' };
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        const nombre = await screen.findByTestId('profile-name-input');
        await user.clear(nombre);
        await user.type(nombre, 'Lucía Mar');
        await user.click(screen.getByTestId('profile-datos-save'));

        expect(
            await screen.findByText('No se ha podido guardar. Lo que has escrito sigue aquí.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('profile-name-input')).toHaveValue('Lucía Mar');
        // Un fallo que no es de red no promete «sin conexión» ni cambia el botón.
        expect(screen.getByText('Se guarda solo este apartado.')).toBeInTheDocument();
        expect(screen.getByTestId('profile-datos-save')).toHaveTextContent('Guardar cambios');
        expect(screen.queryByText('Cambios guardados')).toBeNull();

        bd.errorEscritura = null;
        await user.click(screen.getByTestId('profile-datos-save'));

        expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
        expect(bd.escrituras.at(-1)).toEqual({ display_name: 'Lucía Mar' });
    });

    it('sin conexión la barra ofrece «Reintentar» y conserva lo escrito', async () => {
        bd.errorEscritura = { message: 'Failed to fetch' };
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        const nombre = await screen.findByTestId('profile-name-input');
        await user.clear(nombre);
        await user.type(nombre, 'Lucía Mar');
        await user.click(screen.getByTestId('profile-datos-save'));

        expect(
            await screen.findByText('Sin conexión. Puedes reintentarlo sin volver a escribirlo.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('profile-name-input')).toHaveValue('Lucía Mar');
        const reintentar = screen.getByTestId('profile-datos-save');
        expect(reintentar).toHaveTextContent('Reintentar');

        bd.errorEscritura = null;
        await user.click(reintentar);

        expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
        expect(screen.getByText('La fila del índice ya lo dice.')).toBeInTheDocument();
    });

    it('la carga usa el esqueleto con un solo anuncio', () => {
        bd.colgada = true;

        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        expect(screen.getByTestId('profile-datos-loading')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Cargando tus datos');
    });

    it('si la carga falla no deja guardar ni dice que se ha guardado, y «Reintentar» vuelve a leer', async () => {
        bd.errorLectura = { message: 'sin permisos' };
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByTestId('profile-load-banner')).toHaveTextContent(
            'No hemos podido cargar tu perfil. Inténtalo otra vez.',
        );
        // Sin fila leída no hay formulario que guardar ni verde que anunciar.
        expect(screen.queryByTestId('profile-name-input')).toBeNull();
        expect(screen.getByTestId('profile-datos-save-msg')).toHaveTextContent(
            'Reintenta la carga para poder guardar.',
        );
        expect(screen.getByTestId('profile-datos-save')).toBeDisabled();
        expect(bd.escrituras).toEqual([]);
        expect(screen.queryByText('Cambios guardados')).toBeNull();

        // «Reintentar» vuelve a leer la fila propia; sólo entonces se puede guardar.
        bd.errorLectura = null;
        await user.click(screen.getByTestId('profile-load-retry'));

        expect(await screen.findByTestId('profile-name-input')).toHaveValue('Lucía');
        expect(screen.queryByTestId('profile-load-banner')).toBeNull();
        expect(screen.getByTestId('profile-datos-save')).toBeEnabled();
    });

    it('un cumpleaños con día y mes y sin año es válido y se guarda con 1904', async () => {
        bd.fila = { ...PERFIL, birth_date: null, name_day: null };
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        await screen.findByTestId('profile-birth-day');
        await elegir(user, 'profile-birth-day', '14');

        expect(screen.getByTestId('profile-birth-error')).toHaveTextContent(
            'Completa el día y el mes, o déjalo vacío.',
        );
        expect(screen.getByTestId('profile-datos-save-msg')).toHaveTextContent(
            'Completa la fecha para poder guardar.',
        );
        expect(screen.getByTestId('profile-datos-save')).toBeDisabled();
        expect(bd.escrituras).toEqual([]);

        await elegir(user, 'profile-birth-month', '3');
        expect(screen.queryByTestId('profile-birth-error')).toBeNull();
        await user.click(screen.getByTestId('profile-datos-save'));

        await waitFor(() => expect(bd.escrituras).toEqual([{ birth_date: '1904-03-14' }]));
    });

    it('un santo a medias tampoco deja guardar y lo dice junto a la fecha', async () => {
        bd.fila = { ...PERFIL, name_day: null };
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        await screen.findByTestId('profile-santo-day');
        await elegir(user, 'profile-santo-day', '13');

        expect(screen.getByTestId('profile-santo-error')).toHaveTextContent(
            'Completa el día y el mes, o déjalo vacío.',
        );
        expect(screen.getByTestId('profile-datos-save')).toBeDisabled();
        expect(bd.escrituras).toEqual([]);
    });

    it('vaciar la fecha entera se permite y escribe null porque estaba puesta', async () => {
        const user = userEvent.setup();
        render(<ProfileDatosSection userId="user-1" onBack={vi.fn()} />);

        await screen.findByTestId('profile-birth-day');
        await elegir(user, 'profile-birth-day', 'none');
        await elegir(user, 'profile-birth-month', 'none');
        await elegir(user, 'profile-birth-year', 'none');

        expect(screen.queryByTestId('profile-birth-error')).toBeNull();
        await user.click(screen.getByTestId('profile-datos-save'));

        await waitFor(() => expect(bd.escrituras).toEqual([{ birth_date: null }]));
    });
});

describe('Tallas y gustos · la pantalla (P2)', () => {
    it('pinta la copy del artboard y las listas cortas de tallas', async () => {
        render(<ProfileTallasSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByText('Tallas y gustos')).toBeInTheDocument();
        expect(screen.getByText('Para que acierten con el regalo.')).toBeInTheDocument();
        expect(screen.getByText('Camiseta')).toBeInTheDocument();
        expect(screen.getByText('Pantalón')).toBeInTheDocument();
        expect(screen.getByText('Calzado')).toBeInTheDocument();
        expect(screen.getByText('Color favorito')).toBeInTheDocument();
        expect(screen.getByText('Marcas favoritas')).toBeInTheDocument();
        expect(screen.getByText('Elige la talla de la lista, sin escribir:')).toBeInTheDocument();
        expect(
            screen.getByText('Estas tallas también se piden al añadir un deseo de ropa o calzado.'),
        ).toBeInTheDocument();
        expect(screen.getByTestId('profile-pants-select')).toHaveTextContent('42');
    });

    it('guarda sólo sus tallas y gustos, sin tocar el nombre ni las fechas', async () => {
        const user = userEvent.setup();
        render(<ProfileTallasSection userId="user-1" onBack={vi.fn()} />);

        await screen.findByTestId('profile-shirt-select');
        await elegir(user, 'profile-shirt-select', 'XL');
        await user.click(screen.getByTestId('profile-tallas-save'));

        await waitFor(() => expect(bd.escrituras).toEqual([{ shirt_size: 'XL' }]));
        expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
        expect(screen.getByText('La fila del índice ya lo dice.')).toBeInTheDocument();
    });

    it('una talla guardada fuera de la lista se enseña como «Otra…» y no se pierde', async () => {
        bd.fila = { ...PERFIL, pants_size: '42 larga' };
        const user = userEvent.setup();
        render(<ProfileTallasSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByTestId('profile-pants-select')).toHaveTextContent('Otra…');
        expect(screen.getByTestId('profile-pants-other')).toHaveValue('42 larga');

        // Guardar otra talla no reescribe la de pantalón, que sigue fuera de la lista.
        await elegir(user, 'profile-shirt-select', 'XL');
        await user.click(screen.getByTestId('profile-tallas-save'));

        await waitFor(() => expect(bd.escrituras).toEqual([{ shirt_size: 'XL' }]));
        expect(screen.getByTestId('profile-pants-select')).toHaveTextContent('Otra…');
        expect(screen.getByTestId('profile-pants-other')).toHaveValue('42 larga');

        // Y si la corrige, se guarda su texto tal cual.
        await user.clear(screen.getByTestId('profile-pants-other'));
        await user.type(screen.getByTestId('profile-pants-other'), '42 larga extra');
        await user.click(screen.getByTestId('profile-tallas-save'));

        await waitFor(() =>
            expect(bd.escrituras.at(-1)).toEqual({ pants_size: '42 larga extra' }),
        );
    });

    it('sin conexión la barra ofrece «Reintentar» con los valores intactos', async () => {
        bd.errorEscritura = { message: 'NetworkError cuando se llamó a fetch' };
        const user = userEvent.setup();
        render(<ProfileTallasSection userId="user-1" onBack={vi.fn()} />);

        await screen.findByTestId('profile-shirt-select');
        await elegir(user, 'profile-shirt-select', 'XS');
        await user.click(screen.getByTestId('profile-tallas-save'));

        expect(
            await screen.findByText('Sin conexión. Puedes reintentarlo sin volver a escribirlo.'),
        ).toBeInTheDocument();
        expect(screen.getByText('No se ha podido guardar. Lo que has escrito sigue aquí.')).toBeInTheDocument();
        expect(screen.getByTestId('profile-shirt-select')).toHaveTextContent('XS');

        bd.errorEscritura = null;
        await user.click(screen.getByTestId('profile-tallas-save'));

        expect(await screen.findByText('Cambios guardados')).toBeInTheDocument();
        expect(bd.escrituras.at(-1)).toEqual({ shirt_size: 'XS' });
    });

    it('la carga usa el esqueleto con un solo anuncio', () => {
        bd.colgada = true;

        render(<ProfileTallasSection userId="user-1" onBack={vi.fn()} />);

        expect(screen.getByTestId('profile-tallas-loading')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Cargando tus tallas');
    });

    it('si la carga falla no deja guardar ni dice que se ha guardado, y «Reintentar» vuelve a leer', async () => {
        bd.errorLectura = { message: 'sin permisos' };
        const user = userEvent.setup();
        render(<ProfileTallasSection userId="user-1" onBack={vi.fn()} />);

        expect(await screen.findByTestId('profile-load-banner')).toHaveTextContent(
            'No hemos podido cargar tu perfil. Inténtalo otra vez.',
        );
        expect(screen.queryByTestId('profile-shirt-select')).toBeNull();
        expect(screen.getByTestId('profile-tallas-save-msg')).toHaveTextContent(
            'Reintenta la carga para poder guardar.',
        );
        expect(screen.getByTestId('profile-tallas-save')).toBeDisabled();
        expect(bd.escrituras).toEqual([]);
        expect(screen.queryByText('Cambios guardados')).toBeNull();

        bd.errorLectura = null;
        await user.click(screen.getByTestId('profile-load-retry'));

        expect(await screen.findByTestId('profile-shirt-select')).toHaveTextContent('L');
        expect(screen.queryByTestId('profile-load-banner')).toBeNull();
        expect(screen.getByTestId('profile-tallas-save')).toBeEnabled();
    });
});

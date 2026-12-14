import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WishListTab } from '@/components/WishListTab';
import { GroupsTab } from '@/components/GroupsTab';
import GroupDetailsPage from '@/app/groups/[id]/index';
import UserWishlistPage from '@/app/wishlist/[id]/index';
import {
    DEMO_GROUP,
    DEMO_GROUP_MEMBERS,
    DEMO_GROUPS,
    DEMO_MEMBER,
    DEMO_MEMBER_WISHES,
    DEMO_WISHES,
} from '@/lib/tour/demo-data';
import { supabase } from '@/lib/supabase';
import { categoryMeta, guessCategory, isWishCategory } from '@/lib/wishlist/category';

/**
 * Los parámetros de ruta y el `push` del navegador, mutables por prueba: las dos pantallas del tour
 * leen el id de la URL (`/groups/tour-group`, `/wishlist/tour-member-1`) y hay que poder apuntar a
 * una y a otra en el mismo fichero.
 */
const { params, routerPush } = vi.hoisted(() => ({
    params: {} as Record<string, string>,
    routerPush: vi.fn(),
}));

// El mock global de `vitest.setup.ts` devuelve parámetros vacíos; estas pruebas necesitan los del
// tour, así que se sustituye entero y se conserva la forma que ya consumen las listas de la portada.
//
// El objeto del router es **estable** (uno solo para todas las llamadas) a propósito: el mock global
// devuelve uno nuevo en cada render, y las pantallas que resuelven su carga en un efecto con `router`
// en las dependencias —la ficha de grupo, T7b— volverían a cargar en cada render hasta agotar la
// memoria. Un router que cambia de identidad no es lo que pasa en la app.
const routerMock = { push: routerPush, replace: vi.fn(), back: vi.fn(), setParams: vi.fn() };

vi.mock('expo-router', () => ({
    Link: ({ children }: any) => children,
    useRouter: () => routerMock,
    useFocusEffect: (callback: any) => {
        React.useEffect(callback, [callback]);
    },
    useSegments: () => [],
    usePathname: () => '/',
    useLocalSearchParams: () => params,
    useGlobalSearchParams: () => params,
}));

// Las dos pantallas del grupo y del miembro sólo preguntan al tour si está en marcha (D5), y lo
// preguntan al estado del tour, no al host: el host monta el velo y no hace falta aquí.
vi.mock('@/components/tour/TourState', () => ({ useTourActive: () => true }));


// El chrome (pestañas, campana, menú de notificaciones) no es lo que se mide aquí y consulta sus
// propias tablas; con el tour abierto la página queda inerte, así que no aporta nada a la prueba.
vi.mock('@/components/ResponsiveLayout', () => ({
    ResponsiveLayout: ({ children }: any) => children,
}));

/**
 * Los datos de demostración del tour (S4, D1): con la propiedad puesta, las dos listas pintan sus
 * registros y **no** preguntan a Supabase. No se prueban aquí los caminos sin propiedad —con la
 * lista vacía, el cargando y las interacciones de verdad— porque ya los cubren
 * `__tests__/WishListTab.test.tsx` y `__tests__/GroupsTab.test.tsx`, y esa es justo la regresión que
 * hay que dejar intacta.
 *
 * La segunda mitad de cada bloque comprueba lo que no se puede tocar: un deseo de demostración no
 * lleva «Ya lo tengo» ni «Reservar», y un grupo de demostración no lleva menú de administración, ni
 * lápices de apodo, ni reparte un código de invitación de un grupo que no existe.
 */

const userId = 'user-123';

describe('Deseos de demostración', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
    });

    it('pinta los tres deseos del tour y no pregunta a Supabase', () => {
        render(<WishListTab userId={userId} demoData={{ wishes: DEMO_WISHES }} />);

        for (const deseo of DEMO_WISHES) {
            expect(screen.getByText(deseo.title)).toBeInTheDocument();
        }

        // El subtítulo cuenta los deseos de ejemplo: la cabecera no puede decir «Aún no tienes
        // deseos» encima de tres tarjetas.
        expect(screen.getByTestId('wishlist-subtitle')).toHaveTextContent(
            `${DEMO_WISHES.length} deseos · aún no estás en ningún grupo`,
        );

        // Ni estado de carga ni lista vacía: la pantalla ya tiene lo que iba a pedir.
        expect(screen.queryByTestId('wishlist-loading')).toBeNull();
        expect(screen.queryByText('Tu lista está vacía')).toBeNull();
        expect(supabase.from).not.toHaveBeenCalled();
    });

    it('no deja al alcance ningún control que escriba', () => {
        render(<WishListTab userId={userId} demoData={{ wishes: DEMO_WISHES }} />);

        // «Editar» abre el formulario y «Ya lo tengo» borra: ninguno de los dos existe.
        expect(screen.queryByTestId('wish-edit')).toBeNull();
        expect(screen.queryByTestId('wish-already-have')).toBeNull();
        // La barra lateral pregunta por el perfil de una cuenta que no existe (D1).
        expect(screen.queryByTestId('wishlist-sidebar')).toBeNull();
        expect(screen.queryByTestId('wish-reserve-button')).toBeNull();
        expect(screen.queryByTestId('wish-cancel-reserve-button')).toBeNull();

        // Tocar una tarjeta no abre el formulario de edición: sin manejadores no hay nada que guardar.
        fireEvent.click(screen.getByText(DEMO_WISHES[0].title));

        expect(screen.queryByText('Editar deseo')).toBeNull();
        expect(screen.queryByText('Nuevo deseo')).toBeNull();
        expect(supabase.from).not.toHaveBeenCalled();
    });

    it('siguen todos pendientes: sin segmentado de Recibidos (T9a2 · S24)', () => {
        render(<WishListTab userId={userId} demoData={{ wishes: DEMO_WISHES }} />);

        // Los deseos del tour no existen en la base: no hay nada que mover a Recibidos, así que el
        // segmentado no se ofrece y las tarjetas se pintan todas como pendientes.
        expect(
            screen.queryByRole('tablist', { name: 'Deseos pendientes o recibidos' }),
        ).toBeNull();
        expect(screen.queryByText(/^Recibidos · /)).toBeNull();
        expect(screen.queryByLabelText(/mover a Recibidos/)).toBeNull();
        expect(screen.getAllByTestId(/^wishlist-card-/)).toHaveLength(DEMO_WISHES.length);
        expect(screen.getByTestId('wishlist-subtitle')).toHaveTextContent(
            `${DEMO_WISHES.length} deseos · aún no estás en ningún grupo`,
        );
        expect(supabase.from).not.toHaveBeenCalled();
    });
});

describe('Datos de categoría del tour (T9b2 · S23, S24)', () => {
    it('cada deseo de ejemplo trae una categoría de las doce que encaja con su título', () => {
        // La misma regla que la app: el título la adivina. Si un dato de ejemplo se queda atrás,
        // la tarjeta del tour enseñaría «Otro regalo» sobre un título que dice otra cosa.
        for (const deseo of [...DEMO_WISHES, ...DEMO_MEMBER_WISHES]) {
            expect(isWishCategory(deseo.category), `${deseo.title}: categoría no válida`).toBe(true);
            expect(deseo.category, `${deseo.title} no casa con su título`).toBe(guessCategory(deseo.title));
        }
    });

    it('la tarjeta del tour pinta la categoría de cada deseo', () => {
        render(<WishListTab userId={userId} demoData={{ wishes: DEMO_WISHES }} />);

        for (const deseo of DEMO_WISHES) {
            expect(screen.getByTestId(`wish-card-category-${deseo.id}`)).toHaveTextContent(
                categoryMeta(deseo.category).name,
            );
        }
    });
});

describe('Grupo de demostración', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
    });

    it('pinta el grupo del tour con sus tres miembros y no pregunta a Supabase', () => {
        render(<GroupsTab userId={userId} demoData={{ groups: DEMO_GROUPS }} />);

        expect(screen.getByText(DEMO_GROUP.name)).toBeInTheDocument();
        expect(screen.getByText('4 participantes')).toBeInTheDocument();

        for (const miembro of DEMO_GROUP.members) {
            expect(screen.getByText(miembro.name)).toBeInTheDocument();
            expect(screen.getByText(miembro.avatar as string)).toBeInTheDocument();
        }

        expect(screen.queryByText('Cargando grupos...')).toBeNull();
        expect(screen.queryByText('No tienes grupos aún')).toBeNull();
        expect(supabase.from).not.toHaveBeenCalled();
    });

    it('no deja al alcance ningún control que escriba', () => {
        render(<GroupsTab userId={userId} demoData={{ groups: DEMO_GROUPS }} />);

        // Renombrar, salir y eliminar viven en la hoja «Opciones» del ⋮ (T7d); los apodos, en los lápices.
        expect(screen.queryByLabelText('Opciones del grupo Bienvenida')).toBeNull();
        expect(screen.queryByLabelText('Editar alias del grupo')).toBeNull();
        expect(screen.queryByLabelText(`Editar alias de ${DEMO_GROUP.members[0].name}`)).toBeNull();
        expect(screen.queryByText('Cambiar nombre')).toBeNull();
        expect(screen.queryByText('Eliminar grupo')).toBeNull();

        // Tampoco puede repartir el código de un grupo inventado: desde T7g3 la tarjeta del tour ya no
        // tiene «Compartir grupo» (S19) y la hoja común de invitar no se abre.
        expect(screen.queryByLabelText('Compartir grupo')).toBeNull();
        expect(screen.queryByTestId('group-invite-sheet')).toBeNull();
        expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
        expect(supabase.from).not.toHaveBeenCalled();
    });
});

describe('Detalle del grupo de demostración', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        params.id = DEMO_GROUP.id;
        delete params.name;
    });

    it('pinta el grupo del tour con sus miembros y no pregunta a Supabase', () => {
        render(<GroupDetailsPage />);

        // El nombre sale una vez en la cabecera de la ficha.
        expect(screen.getAllByText(DEMO_GROUP.name).length).toBeGreaterThan(0);
        for (const miembro of DEMO_GROUP_MEMBERS) {
            expect(screen.getByText(miembro.profiles.display_name)).toBeInTheDocument();
        }

        // Desde T7b la ficha del tour se pinta con **el modelo de verdad** (`buildDemoGroupPage`):
        // la meta es la del artboard, y lo que los datos de ejemplo no traen se dice con las
        // palabras de T6a («Sin fechas todavía»), no se deja en blanco.
        expect(screen.getByTestId('grupo-meta')).toHaveTextContent('4 participantes');
        expect(screen.getAllByText('Sin fechas todavía').length).toBeGreaterThan(0);
        // Y el bloque que la parada `detalle-grupo` señala sigue existiendo.
        expect(screen.getByTestId('grupo-participantes')).toBeInTheDocument();

        // Ni el grupo ni sus miembros existen en la base de datos (D1): pedirlos daría una pantalla
        // de error, así que no se pide nada, ni siquiera la sesión.
        expect(screen.queryByText('No se pudo cargar el grupo')).toBeNull();
        expect(supabase.from).not.toHaveBeenCalled();
        expect(supabase.auth.getUser).not.toHaveBeenCalled();
    });

    it('«Opciones» no abre nada en el grupo del tour: no hay nada que escribir (T7d)', () => {
        render(<GroupDetailsPage />);

        // El nombre accesible es el mismo que el del ⋮ de la fila (T7d), y con el tour no hay hoja:
        // el grupo de ejemplo no existe en la base y sus opciones escribirían donde no se debe.
        fireEvent.click(screen.getByLabelText(`Opciones del grupo ${DEMO_GROUP.name}`));

        expect(screen.queryByText(`Opciones de ${DEMO_GROUP.name}`)).toBeNull();
        expect(screen.queryByLabelText('Salir del grupo')).toBeNull();
        expect(supabase.from).not.toHaveBeenCalled();
    });

    it('«Invitar a alguien» no abre la hoja en el grupo del tour (T7e)', () => {
        render(<GroupDetailsPage />);

        // La tarjeta de escritorio está y no copia nada (T7b); en el móvil el botón de la cabecera
        // tampoco abre la hoja común: el código de un grupo que no existe no sirve para entrar.
        fireEvent.click(screen.getByTestId('grupo-invitar'));

        expect(screen.queryByTestId('group-invite-sheet')).toBeNull();
        expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
        expect(supabase.from).not.toHaveBeenCalled();
    });

    it('cada miembro lleva a su lista de deseos', () => {
        render(<GroupDetailsPage />);

        fireEvent.click(screen.getByText(DEMO_MEMBER.profiles.display_name));

        expect(routerPush).toHaveBeenCalledWith({
            pathname: '/wishlist/[id]',
            params: {
                id: DEMO_MEMBER.user_id,
                name: DEMO_MEMBER.profiles.display_name,
            },
        });
    });
});

describe('Lista del miembro de demostración', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        params.id = DEMO_MEMBER.user_id;
        delete params.name;
    });

    it('pinta los deseos de Marta, incluido el reservado, y no pregunta a Supabase', () => {
        render(<UserWishlistPage />);

        expect(screen.getByText(`Lista de ${DEMO_MEMBER.profiles.display_name}`)).toBeInTheDocument();
        for (const deseo of DEMO_MEMBER_WISHES) {
            expect(screen.getByText(deseo.title)).toBeInTheDocument();
        }

        // El estado de reserva llega a la tarjeta tal cual: el deseo reservado se anuncia y se tapa
        // como el de una persona de verdad, para que nadie regale dos veces lo mismo.
        const reservado = DEMO_MEMBER_WISHES.find((deseo) => deseo.reservationState === 'reserved_by_other');

        expect(reservado).toBeDefined();
        expect(screen.getByText('🔒 Reservado')).toBeInTheDocument();
        expect(screen.getByLabelText(new RegExp(`^${reservado!.title}.*\\. Reservado\\.$`))).toBeInTheDocument();

        expect(screen.queryByText('Lista vacía')).toBeNull();
        expect(supabase.from).not.toHaveBeenCalled();
        expect(supabase.auth.getUser).not.toHaveBeenCalled();
    });

    it('no deja al alcance ningún control que escriba', () => {
        render(<UserWishlistPage />);

        // Reservar y cancelar escriben en la base de datos: en un miembro de ejemplo no existen.
        expect(screen.queryByTestId('wish-reserve-button')).toBeNull();
        expect(screen.queryByTestId('wish-cancel-reserve-button')).toBeNull();
        // El alias también escribe (`user_aliases`) y la persona de ejemplo no existe allí: T6c no
        // ofrece «Editar alias» sobre los datos del tour.
        expect(screen.queryByLabelText('Editar alias')).toBeNull();

        fireEvent.click(screen.getByText(DEMO_MEMBER_WISHES[0].title));

        expect(supabase.from).not.toHaveBeenCalled();
    });
});

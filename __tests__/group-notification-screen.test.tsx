import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupNotificationSettingsScreen } from '@/components/groups/notifications/GroupNotificationSettingsScreen';
import AvisosPage from '@/app/groups/[id]/avisos';

/**
 * «Avisos de «Familia Martín»» como pantalla propia, `/groups/[id]/avisos` (04 · P3, T7f · S4,
 * S7, S18) desde su interfaz.
 *
 * Lo que se ancla aquí:
 *
 * - Las palabras del artboard: la vuelta «‹ Familia Martín», «Avisos», la leyenda, los **cinco**
 *   interruptores con su título y su subtítulo exactos, «Avísame con antelación», «Guardar
 *   cambios» y la nota de que sólo cambian tus avisos.
 * - Los interruptores enseñan lo **guardado** (`group_notification_preferences`, ausencia = activado)
 *   y su estado se lee con `Sí` / `No` y con `aria-checked`.
 * - La antelación es una lista corta (3/7/14) y un valor guardado fuera de la lista —el 15 por
 *   defecto— se enseña **tal cual** hasta que se elija otro.
 * - Guardar es **una escritura** con los cinco tipos mapeados, sin tocar `draw_performed` (el
 *   sorteo no se dibuja aquí) y escribiendo la antelación sólo si se cambió.
 * - Un fallo se cuenta sin perder lo elegido: los interruptores siguen como los dejó el usuario.
 * - La vuelta lleva a la ficha del grupo, también cuando se entra por la dirección (sin historial).
 *
 * La base se simula en el borde de `lib/supabase` (patrón de `group-notification-preferences.test`):
 * así se comprueba el efecto real de guardar —qué filas se escriben y con qué valores— y no una
 * llamada a un helper.
 */

const db = vi.hoisted(() => ({
    preferences: [] as { notification_type: string; enabled: boolean }[],
    leadDays: 15 as number | null,
    user: { id: 'user-1' } as { id: string } | null,
    userError: null as Error | null,
    groupName: 'Familia Martín' as string | null,
    failReads: [] as string[],
    failWrites: [] as string[],
    holdWrites: false,
    releaseWrite: () => {},
    upserts: [] as { table: string; payload: any }[],
}));

const router = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => false),
}));

const params = vi.hoisted(() => ({ actual: { id: 'group-1' } as Record<string, string> }));

vi.mock('expo-router', () => ({
    useRouter: () => router,
    useLocalSearchParams: () => params.actual,
}));

vi.mock('@/lib/supabase', () => {
    function read(table: string) {
        if (db.failReads.includes(table)) {
            return { data: null, error: new Error(`fallo leyendo ${table}`) };
        }
        if (table === 'group_notification_preferences') return { data: db.preferences, error: null };
        if (table === 'group_reminder_settings') {
            return { data: db.leadDays === null ? null : { lead_days: db.leadDays }, error: null };
        }
        if (table === 'groups') {
            return { data: db.groupName === null ? null : { name: db.groupName }, error: null };
        }
        return { data: null, error: null };
    }

    return {
        supabase: {
            auth: { getUser: async () => ({ data: { user: db.user }, error: db.userError }) },
            from: (table: string) => {
                const query: any = {
                    select: () => query,
                    eq: () => query,
                    order: () => query,
                    maybeSingle: async () => read(table),
                    upsert: (payload: unknown) => {
                        db.upserts.push({ table, payload });
                        if (db.failWrites.includes(table)) {
                            return Promise.resolve({ error: new Error('sin conexión') });
                        }
                        if (db.holdWrites) {
                            return new Promise((resolve) => (db.releaseWrite = () => resolve({ error: null })));
                        }
                        return Promise.resolve({ error: null });
                    },
                    then: (resolve: (value: unknown) => unknown) => Promise.resolve(read(table)).then(resolve),
                };
                return query;
            },
        },
    };
});

/** Las cinco filas del artboard, en su orden, con su clave guardada. */
const FILAS = [
    ['Alguien reserva un regalo', 'Para saber qué ya está cogido.'],
    ['Alguien añade un deseo', 'Para descubrir ideas nuevas a tiempo.'],
    ['Se quita un deseo que reservaste', 'Para que no compres algo que ya no hace falta.'],
    ['Cumpleaños', 'El día en que cumplen años.'],
    ['Santos', 'El día de su santo.'],
] as const;

beforeEach(() => {
    vi.clearAllMocks();
    db.preferences = [];
    db.leadDays = 15;
    db.user = { id: 'user-1' };
    db.userError = null;
    db.holdWrites = false;
    db.releaseWrite = () => {};
    db.groupName = 'Familia Martín';
    db.failReads = [];
    db.failWrites = [];
    db.upserts = [];
    router.canGoBack.mockReturnValue(false);
    params.actual = { id: 'group-1' };
});

function montarPantalla(onBack = vi.fn()) {
    render(
        <GroupNotificationSettingsScreen
            userId="user-1"
            groupId="group-1"
            groupName="Familia Martín"
            onBack={onBack}
        />,
    );
    return { onBack };
}

async function esperarCarga() {
    await waitFor(() => expect(screen.getByRole('switch', { name: FILAS[0][0] })).toBeInTheDocument());
}

function interruptor(titulo: string) {
    return screen.getByRole('switch', { name: titulo });
}

describe('Avisos del grupo · las palabras del artboard', () => {
    it('dibuja la vuelta, el título, la leyenda, los cinco avisos y la nota', async () => {
        montarPantalla();
        await esperarCarga();

        expect(screen.getByText('Familia Martín')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Avisos' })).toBeInTheDocument();
        expect(
            screen.getByText('Elige qué quieres que te avisemos de este grupo.'),
        ).toBeInTheDocument();

        for (const [titulo, subtitulo] of FILAS) {
            expect(screen.getByText(titulo)).toBeInTheDocument();
            expect(screen.getByText(subtitulo)).toBeInTheDocument();
            expect(interruptor(titulo)).toBeInTheDocument();
        }

        // Cinco: el sorteo (`draw_performed`) no se dibuja en esta pantalla.
        expect(screen.getAllByRole('switch')).toHaveLength(5);

        expect(screen.getByText('Avísame con antelación')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
        expect(
            screen.getByText('Solo cambia tus avisos: el resto del grupo sigue con los suyos.'),
        ).toBeInTheDocument();
    });

    it('la vuelta se llama como el grupo y llama a onBack', async () => {
        const { onBack } = montarPantalla();
        await esperarCarga();

        fireEvent.click(screen.getByLabelText('Familia Martín'));

        expect(onBack).toHaveBeenCalledTimes(1);
    });
});

describe('Avisos del grupo · lo guardado manda', () => {
    it('los interruptores enseñan la preferencia guardada, y el sorteo guardado no se pinta', async () => {
        db.preferences = [
            { notification_type: 'birthday', enabled: false },
            { notification_type: 'name_day', enabled: false },
            { notification_type: 'draw_performed', enabled: false },
        ];

        montarPantalla();
        await esperarCarga();

        expect(interruptor('Cumpleaños')).not.toBeChecked();
        expect(interruptor('Santos')).not.toBeChecked();
        expect(interruptor('Alguien reserva un regalo')).toBeChecked();
        expect(interruptor('Alguien añade un deseo')).toBeChecked();
        expect(interruptor('Se quita un deseo que reservaste')).toBeChecked();

        // El estado se lee también con las palabras del dibujo.
        expect(screen.getAllByText('Sí')).toHaveLength(3);
        expect(screen.getAllByText('No')).toHaveLength(2);
        expect(screen.queryByText('Se realiza el sorteo')).toBeNull();
    });

    it('un valor de antelación fuera de la lista se enseña tal cual hasta que se cambie', async () => {
        db.leadDays = 15;

        montarPantalla();
        await esperarCarga();

        const selector = screen.getByTestId('avisos-antelacion');
        expect(selector).toHaveAttribute('aria-label', 'Avísame con antelación: 15 días antes');

        fireEvent.click(selector);

        expect(screen.getByTestId('avisos-antelacion-option-3')).toHaveTextContent('3 días antes');
        expect(screen.getByTestId('avisos-antelacion-option-7')).toHaveTextContent('7 días antes');
        expect(screen.getByTestId('avisos-antelacion-option-14')).toHaveTextContent('14 días antes');
        // El valor guardado sigue ahí, tal cual, para no perderlo al abrir la lista.
        expect(screen.getByTestId('avisos-antelacion-option-15')).toHaveTextContent('15 días antes');
    });

    it('con un valor de la lista, la lista es la del artboard y nada más', async () => {
        db.leadDays = 7;

        montarPantalla();
        await esperarCarga();

        expect(screen.getByTestId('avisos-antelacion')).toHaveAttribute(
            'aria-label',
            'Avísame con antelación: 7 días antes',
        );

        fireEvent.click(screen.getByTestId('avisos-antelacion'));

        expect(screen.getByTestId('avisos-antelacion-option-3')).toBeInTheDocument();
        expect(screen.getByTestId('avisos-antelacion-option-14')).toBeInTheDocument();
        expect(screen.queryByTestId('avisos-antelacion-option-15')).toBeNull();
    });
});

describe('Avisos del grupo · guardar', () => {
    it('escribe una vez los cinco tipos mapeados y no toca el sorteo', async () => {
        db.preferences = [{ notification_type: 'draw_performed', enabled: false }];

        montarPantalla();
        await esperarCarga();

        fireEvent.click(interruptor('Cumpleaños'));
        expect(interruptor('Cumpleaños')).not.toBeChecked();

        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        await waitFor(() => expect(db.upserts).toHaveLength(1));

        const [preferencias] = db.upserts;
        expect(preferencias.table).toBe('group_notification_preferences');
        expect(Array.isArray(preferencias.payload)).toBe(true);

        const filas = preferencias.payload as {
            user_id: string;
            group_id: string;
            notification_type: string;
            enabled: boolean;
            updated_at: string;
        }[];

        expect(filas.map((fila) => fila.notification_type)).toEqual([
            'wish_reserved',
            'wish_added',
            'wish_deleted_by_owner',
            'birthday',
            'name_day',
        ]);
        expect(filas.find((fila) => fila.notification_type === 'birthday')?.enabled).toBe(false);
        expect(filas.find((fila) => fila.notification_type === 'wish_reserved')?.enabled).toBe(true);
        expect(filas.some((fila) => fila.notification_type === 'draw_performed')).toBe(false);
        for (const fila of filas) {
            expect(fila.user_id).toBe('user-1');
            expect(fila.group_id).toBe('group-1');
            expect(Number.isNaN(Date.parse(fila.updated_at))).toBe(false);
        }

        // La antelación no cambió: no se escribe una segunda vez.
        expect(db.upserts).toHaveLength(1);

        await waitFor(() => expect(screen.getByText('Cambios guardados')).toBeInTheDocument());
    });

    it('escribe la antelación elegida una sola vez, además de los avisos', async () => {
        db.leadDays = 15;

        montarPantalla();
        await esperarCarga();

        fireEvent.click(screen.getByTestId('avisos-antelacion'));
        fireEvent.click(screen.getByTestId('avisos-antelacion-option-3'));
        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        await waitFor(() => expect(db.upserts).toHaveLength(2));

        expect(db.upserts[0].table).toBe('group_notification_preferences');
        expect(db.upserts[1].table).toBe('group_reminder_settings');
        expect(db.upserts[1].payload).toMatchObject({
            user_id: 'user-1',
            group_id: 'group-1',
            lead_days: 3,
        });

        await waitFor(() => expect(screen.getByText('Cambios guardados')).toBeInTheDocument());

        // Guardado ya: la antelación vive en la lista del artboard y el 15 sobra.
        fireEvent.click(screen.getByTestId('avisos-antelacion'));
        expect(screen.queryByTestId('avisos-antelacion-option-15')).toBeNull();
    });

    it('un fallo al guardar no pierde lo elegido y lo cuenta', async () => {
        db.failWrites = ['group_notification_preferences'];

        montarPantalla();
        await esperarCarga();

        fireEvent.click(interruptor('Santos'));
        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        await waitFor(() =>
            expect(
                screen.getByText('No se ha podido guardar. Lo que has escrito sigue aquí.'),
            ).toBeInTheDocument(),
        );

        // La elección sigue donde el usuario la dejó, y no se anunció un guardado que no ocurrió.
        expect(interruptor('Santos')).not.toBeChecked();
        expect(screen.queryByText('Cambios guardados')).toBeNull();
    });

    it('mientras guarda, un interruptor o la antelación no cambian nada; después sí', async () => {
        db.holdWrites = true;
        montarPantalla();
        await esperarCarga();

        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() => expect(db.upserts).toHaveLength(1));

        fireEvent.click(interruptor('Cumpleaños'));
        fireEvent.click(screen.getByTestId('avisos-antelacion'));
        fireEvent.click(screen.getByTestId('avisos-antelacion-option-3'));

        expect(interruptor('Cumpleaños')).toBeChecked();
        expect(screen.getByTestId('avisos-antelacion')).toHaveAttribute('aria-label', 'Avísame con antelación: 15 días antes');
        expect(db.upserts).toHaveLength(1);

        db.releaseWrite();
        await waitFor(() => expect(screen.getByText('Cambios guardados')).toBeInTheDocument());

        fireEvent.click(interruptor('Cumpleaños'));
        expect(interruptor('Cumpleaños')).not.toBeChecked();
    });

    it('si falla sólo la antelación, se cuenta el fallo y se conserva la elegida', async () => {
        db.failWrites = ['group_reminder_settings'];

        montarPantalla();
        await esperarCarga();

        fireEvent.click(screen.getByTestId('avisos-antelacion'));
        fireEvent.click(screen.getByTestId('avisos-antelacion-option-14'));
        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        await waitFor(() =>
            expect(
                screen.getByText('No se ha podido guardar. Lo que has escrito sigue aquí.'),
            ).toBeInTheDocument(),
        );

        expect(screen.getByTestId('avisos-antelacion')).toHaveAttribute(
            'aria-label',
            'Avísame con antelación: 14 días antes',
        );
        expect(screen.queryByText('Cambios guardados')).toBeNull();
    });
});

describe('Avisos del grupo · carga y estados', () => {
    it('mientras carga anuncia el esqueleto y no pinta interruptores', () => {
        render(
            <GroupNotificationSettingsScreen
                userId="user-1"
                groupId="group-1"
                groupName="Familia Martín"
                onBack={vi.fn()}
            />,
        );

        expect(screen.getByTestId('avisos-loading')).toBeInTheDocument();
        expect(screen.getByText('Cargando tus avisos')).toBeInTheDocument();
        expect(screen.queryByRole('switch')).toBeNull();
    });

    it('si la carga falla lo dice y «Reintentar» vuelve a leer', async () => {
        db.failReads = ['group_notification_preferences'];

        montarPantalla();
        await waitFor(() =>
            expect(
                screen.getByText('No se han podido cargar tus avisos. Inténtalo de nuevo.'),
            ).toBeInTheDocument(),
        );
        expect(screen.queryByRole('switch')).toBeNull();

        db.failReads = [];
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

        await esperarCarga();
    });
});

describe('/groups/[id]/avisos · la ruta', () => {
    it('lee la sesión y el nombre del grupo y pinta la pantalla', async () => {
        render(<AvisosPage />);

        await waitFor(() => expect(screen.getByRole('heading', { name: 'Avisos' })).toBeInTheDocument());
        expect(screen.getByText('Familia Martín')).toBeInTheDocument();
    });

    it('vuelve a la ficha del grupo aunque no haya historial detrás', async () => {
        router.canGoBack.mockReturnValue(false);
        render(<AvisosPage />);
        await waitFor(() => expect(screen.getByRole('heading', { name: 'Avisos' })).toBeInTheDocument());

        fireEvent.click(screen.getByLabelText('Familia Martín'));

        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).toHaveBeenCalledWith('/groups/group-1');
    });

    it('vuelve andando para atrás cuando se llegó desde la ficha', async () => {
        router.canGoBack.mockReturnValue(true);
        render(<AvisosPage />);
        await waitFor(() => expect(screen.getByRole('heading', { name: 'Avisos' })).toBeInTheDocument());

        fireEvent.click(screen.getByLabelText('Familia Martín'));

        expect(router.back).toHaveBeenCalledTimes(1);
        expect(router.replace).not.toHaveBeenCalled();
    });

    it('sin sesión no pinta avisos: manda al acceso', async () => {
        db.user = null;

        render(<AvisosPage />);

        await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
        expect(screen.queryByRole('header', { name: 'Avisos' })).toBeNull();
    });

    it('si la sesión no se puede leer, enseña el error en vez de mandar al acceso', async () => {
        db.user = null;
        db.userError = new Error('sin conexión');
        render(<AvisosPage />);

        await waitFor(() => expect(screen.getByText('No se han podido cargar tus avisos. Inténtalo de nuevo.')).toBeInTheDocument());
        expect(router.replace).not.toHaveBeenCalled();

        db.userError = null;
        db.user = { id: 'user-1' };
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

        await waitFor(() => expect(screen.getByRole('heading', { name: 'Avisos' })).toBeInTheDocument());
    });

    it('si el grupo no se puede leer lo dice y deja reintentar', async () => {
        db.failReads = ['groups'];

        render(<AvisosPage />);

        await waitFor(() =>
            expect(
                screen.getByText('No se han podido cargar tus avisos. Inténtalo de nuevo.'),
            ).toBeInTheDocument(),
        );

        db.failReads = [];
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

        await waitFor(() => expect(screen.getByRole('heading', { name: 'Avisos' })).toBeInTheDocument());
    });
});

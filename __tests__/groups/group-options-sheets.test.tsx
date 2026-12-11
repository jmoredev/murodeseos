import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGroupOptions, type GroupOptionsTarget } from '@/components/groups/options/useGroupOptions';
import { deleteGroup, leaveGroup, updateGroupName } from '@/lib/group-utils';
import { GroupNotFoundError } from '@/lib/groups/errors';

/**
 * La hoja «Opciones» (04 · P2) y las que abre —cambiar el nombre, eliminar, salir (12) y la
 * explicación del último admin—, T7d · S4, S7, S18 (L61).
 *
 * Se prueban a través del gancho que comparten la ficha y la fila de la pestaña Grupos: el mismo
 * código detrás de los dos disparadores (S18). Quien lo monta sólo dice qué hacer después de
 * renombrar, eliminar o salir; las peticiones, los errores y el bloqueo en vuelo son del gancho.
 */

const push = vi.fn();

vi.mock('expo-router', () => ({
    useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), dismissTo: vi.fn() }),
}));

const ADMIN: GroupOptionsTarget = { id: 'g1', name: 'Familia Martín', code: 'K7P2QX', isAdmin: true, adminCount: 2 };
const MIEMBRO: GroupOptionsTarget = { ...ADMIN, isAdmin: false, adminCount: 1 };
const ULTIMO_ADMIN: GroupOptionsTarget = { ...ADMIN, isAdmin: true, adminCount: 1 };

function Banco({
    group,
    otro,
    onRenamed,
    onDeleted,
    onLeft,
}: {
    group: GroupOptionsTarget;
    /** Un segundo grupo, para abrir su hoja con la petición del primero todavía en vuelo. */
    otro?: GroupOptionsTarget;
    onRenamed: (id: string, name: string) => void;
    onDeleted: (id: string) => void;
    onLeft: (id: string) => void;
}) {
    const { open, sheets } = useGroupOptions({ userId: 'yo', onRenamed, onDeleted, onLeft });

    return (
        <>
            <button type="button" onClick={() => open(group)}>
                abrir
            </button>
            {otro ? (
                <button type="button" onClick={() => open(otro)}>
                    abrir otro
                </button>
            ) : null}
            {sheets}
        </>
    );
}

function pintar(group: GroupOptionsTarget, otro?: GroupOptionsTarget) {
    const onRenamed = vi.fn();
    const onDeleted = vi.fn();
    const onLeft = vi.fn();

    render(<Banco group={group} otro={otro} onRenamed={onRenamed} onDeleted={onDeleted} onLeft={onLeft} />);
    fireEvent.click(screen.getByText('abrir'));

    return { onRenamed, onDeleted, onLeft };
}

function pulsar(etiqueta: string) {
    fireEvent.click(screen.getByLabelText(etiqueta));
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('la hoja «Opciones» (04 · P2)', () => {
    it('lleva el nombre del grupo y, para quien administra, las cuatro filas', () => {
        pintar(ADMIN);

        expect(screen.getByText('Opciones de Familia Martín')).toBeInTheDocument();
        expect(screen.getByLabelText('Avisos de este grupo')).toBeInTheDocument();
        expect(screen.getByLabelText('Cambiar el nombre del grupo')).toBeInTheDocument();
        expect(screen.getByLabelText('Salir del grupo')).toBeInTheDocument();
        expect(screen.getByLabelText('Eliminar el grupo')).toBeInTheDocument();
        expect(screen.getByText('Se borra para todos. No se puede deshacer.')).toBeInTheDocument();
    });

    it('para quien no administra, las opciones de administrar no existen', () => {
        pintar(MIEMBRO);

        expect(screen.getByLabelText('Avisos de este grupo')).toBeInTheDocument();
        expect(screen.getByLabelText('Salir del grupo')).toBeInTheDocument();
        expect(screen.queryByLabelText('Cambiar el nombre del grupo')).toBeNull();
        expect(screen.queryByLabelText('Eliminar el grupo')).toBeNull();
    });

    it('«Cerrar» la cierra sin hacer nada', () => {
        const { onRenamed, onDeleted, onLeft } = pintar(ADMIN);

        pulsar('Cerrar');

        expect(screen.queryByText('Opciones de Familia Martín')).toBeNull();
        expect(onRenamed).not.toHaveBeenCalled();
        expect(onDeleted).not.toHaveBeenCalled();
        expect(onLeft).not.toHaveBeenCalled();
    });

    it('«Avisos de este grupo» abre la pantalla de avisos del grupo', () => {
        pintar(MIEMBRO);

        pulsar('Avisos de este grupo');

        expect(push).toHaveBeenCalledWith('/groups/g1/avisos');
        expect(screen.queryByText('Opciones de Familia Martín')).toBeNull();
    });
});

describe('cambiar el nombre', () => {
    it('abre la hoja con el nombre de ahora y guarda el nuevo', async () => {
        vi.mocked(updateGroupName).mockResolvedValue(true);
        const { onRenamed } = pintar(ADMIN);

        pulsar('Cambiar el nombre del grupo');

        expect(screen.getByText('Cambiar nombre del grupo')).toBeInTheDocument();
        const campo = screen.getByPlaceholderText('Nuevo nombre') as HTMLInputElement;
        expect(campo.value).toBe('Familia Martín');

        fireEvent.change(campo, { target: { value: '  Los Martín  ' } });
        pulsar('Guardar');

        await waitFor(() => expect(onRenamed).toHaveBeenCalledWith('g1', 'Los Martín'));
        expect(updateGroupName).toHaveBeenCalledWith('g1', 'Los Martín');
        expect(screen.queryByText('Cambiar nombre del grupo')).toBeNull();
    });

    it('si falla lo dice, no cambia nada y la hoja sigue abierta', async () => {
        vi.mocked(updateGroupName).mockRejectedValue(new Error('No tienes permiso'));
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { onRenamed } = pintar(ADMIN);

        pulsar('Cambiar el nombre del grupo');
        fireEvent.change(screen.getByPlaceholderText('Nuevo nombre'), { target: { value: 'Otro' } });
        pulsar('Guardar');

        expect(await screen.findByText('No se pudo renombrar el grupo')).toBeInTheDocument();
        expect(onRenamed).not.toHaveBeenCalled();
        expect(screen.getByText('Cambiar nombre del grupo')).toBeInTheDocument();
        consola.mockRestore();
    });
});

describe('eliminar el grupo', () => {
    it('pide confirmación con las palabras de siempre y elimina', async () => {
        vi.mocked(deleteGroup).mockResolvedValue(true);
        const { onDeleted } = pintar(ADMIN);

        pulsar('Eliminar el grupo');

        expect(screen.getByText('¿Eliminar grupo?')).toBeInTheDocument();
        expect(
            screen.getByText('Estás a punto de eliminar el grupo "Familia Martín". Esta acción no se puede deshacer.'),
        ).toBeInTheDocument();

        pulsar('Eliminar');

        await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('g1'));
        expect(deleteGroup).toHaveBeenCalledWith('g1');
    });

    it('si falla lo dice y el grupo sigue', async () => {
        vi.mocked(deleteGroup).mockRejectedValue(new Error('boom'));
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { onDeleted } = pintar(ADMIN);

        pulsar('Eliminar el grupo');
        pulsar('Eliminar');

        expect(await screen.findByText('No se pudo eliminar el grupo')).toBeInTheDocument();
        expect(onDeleted).not.toHaveBeenCalled();
        consola.mockRestore();
    });
});

describe('un grupo que ya no existe (S19)', () => {
    it('al eliminarlo dice «Este grupo ya no existe» y cierra la hoja', async () => {
        vi.mocked(deleteGroup).mockRejectedValue(new GroupNotFoundError());
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { onDeleted } = pintar(ADMIN);

        pulsar('Eliminar el grupo');
        pulsar('Eliminar');

        expect(await screen.findByText('Este grupo ya no existe')).toBeInTheDocument();
        expect(screen.queryByText('No se pudo eliminar el grupo')).toBeNull();
        expect(screen.queryByText('¿Eliminar grupo?')).toBeNull();
        expect(onDeleted).not.toHaveBeenCalled();
        consola.mockRestore();
    });

    it('al renombrarlo dice «Este grupo ya no existe» y cierra la hoja', async () => {
        vi.mocked(updateGroupName).mockRejectedValue(new GroupNotFoundError());
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { onRenamed } = pintar(ADMIN);

        pulsar('Cambiar el nombre del grupo');
        fireEvent.change(screen.getByPlaceholderText('Nuevo nombre'), { target: { value: 'Otro' } });
        pulsar('Guardar');

        expect(await screen.findByText('Este grupo ya no existe')).toBeInTheDocument();
        expect(screen.queryByText('No se pudo renombrar el grupo')).toBeNull();
        expect(screen.queryByText('Cambiar nombre del grupo')).toBeNull();
        expect(onRenamed).not.toHaveBeenCalled();
        consola.mockRestore();
    });
});

describe('salir del grupo (12)', () => {
    it('enseña la hoja del artboard con el nombre y el código, y sale', async () => {
        vi.mocked(leaveGroup).mockResolvedValue(true);
        const { onLeft } = pintar(MIEMBRO);

        pulsar('Salir del grupo');

        expect(screen.getByText('¿Salir de «Familia Martín»?')).toBeInTheDocument();
        expect(
            screen.getByText(
                'Dejarás de ver las listas de este grupo. Volverás a entrar con el código K7P2QX cuando quieras.',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText('Nada se borra: tus deseos, tus reservas y el grupo siguen donde están.'),
        ).toBeInTheDocument();

        pulsar('Salir del grupo');

        await waitFor(() => expect(onLeft).toHaveBeenCalledWith('g1'));
        expect(leaveGroup).toHaveBeenCalledWith('g1', 'yo');
    });

    it('mientras sale, no se puede volver a pedir', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(leaveGroup).mockReturnValue(new Promise<boolean>((resolve) => (terminar = resolve)));
        const { onLeft } = pintar(MIEMBRO);

        pulsar('Salir del grupo');
        pulsar('Salir del grupo');

        await waitFor(() => expect(screen.getByLabelText('Salir del grupo')).toHaveAttribute('aria-disabled', 'true'));
        pulsar('Salir del grupo');
        expect(leaveGroup).toHaveBeenCalledTimes(1);

        await act(async () => terminar(true));
        expect(onLeft).toHaveBeenCalledTimes(1);
    });

    it('si falla lo dice, sigues en el grupo y se puede volver a intentar', async () => {
        vi.mocked(leaveGroup).mockRejectedValue(new Error('No se ha podido salir del grupo'));
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { onLeft } = pintar(MIEMBRO);

        pulsar('Salir del grupo');
        pulsar('Salir del grupo');

        expect(await screen.findByText('No se ha podido salir del grupo. Inténtalo de nuevo.')).toBeInTheDocument();
        expect(onLeft).not.toHaveBeenCalled();
        expect(screen.getByLabelText('Salir del grupo')).not.toHaveAttribute('aria-disabled', 'true');
        consola.mockRestore();
    });

    it('el último admin no puede salir: la fila lo dice y al tocarla se explica (L61)', () => {
        const { onLeft } = pintar(ULTIMO_ADMIN);

        expect(screen.getByText('Administras este grupo')).toBeInTheDocument();

        pulsar('Salir del grupo');

        expect(screen.getByText('No puedes salir de «Familia Martín»')).toBeInTheDocument();
        expect(
            screen.getByText('Eres quien administra este grupo. Si ya no lo necesitáis, puedes eliminarlo.'),
        ).toBeInTheDocument();

        pulsar('Entendido');

        expect(screen.queryByText('No puedes salir de «Familia Martín»')).toBeNull();
        expect(leaveGroup).not.toHaveBeenCalled();
        expect(onLeft).not.toHaveBeenCalled();
    });
});

describe('cerrar y volver a abrir con una petición en vuelo (T7d · R3-INFLIGHT-RESET, R2-001)', () => {
    const OTRO: GroupOptionsTarget = { id: 'g2', name: 'Amigos de la Uni', code: 'AB12CD', isAdmin: false, adminCount: 1 };

    it('reabrir no suelta el cerrojo: no se puede pedir otra salida hasta que acabe la primera', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(leaveGroup).mockReturnValue(new Promise<boolean>((resolve) => (terminar = resolve)));
        const { onLeft } = pintar(MIEMBRO, OTRO);

        pulsar('Salir del grupo');
        pulsar('Salir del grupo');
        pulsar('Cancelar');

        fireEvent.click(screen.getByText('abrir otro'));
        pulsar('Salir del grupo');
        expect(screen.getByText('¿Salir de «Amigos de la Uni»?')).toBeInTheDocument();
        expect(screen.getByTestId('group-leave-confirm')).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(screen.getByTestId('group-leave-confirm'));
        expect(leaveGroup).toHaveBeenCalledTimes(1);

        await act(async () => terminar(true));

        expect(onLeft).toHaveBeenCalledTimes(1);
        expect(onLeft).toHaveBeenCalledWith('g1');
    });

    it('al acabar, la petición vieja no cierra la hoja de otro grupo', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(leaveGroup).mockReturnValue(new Promise<boolean>((resolve) => (terminar = resolve)));
        pintar(MIEMBRO, OTRO);

        pulsar('Salir del grupo');
        pulsar('Salir del grupo');
        pulsar('Cancelar');
        fireEvent.click(screen.getByText('abrir otro'));

        await act(async () => terminar(true));

        expect(screen.getByText('Opciones de Amigos de la Uni')).toBeInTheDocument();
    });

    it('al acabar, la hoja que sigue abierta para ese mismo grupo se cierra', async () => {
        let terminar: (valor: boolean) => void = () => {};
        vi.mocked(leaveGroup).mockReturnValue(new Promise<boolean>((resolve) => (terminar = resolve)));
        pintar(MIEMBRO);

        pulsar('Salir del grupo');
        pulsar('Salir del grupo');
        pulsar('Cancelar');
        fireEvent.click(screen.getByText('abrir'));
        expect(screen.getByText('Opciones de Familia Martín')).toBeInTheDocument();

        await act(async () => terminar(true));

        expect(screen.queryByText('Opciones de Familia Martín')).toBeNull();
    });
});

describe('el velo (T7d · R3-MOBILE-BACKDROP, R2-002)', () => {
    it('tocar el velo cierra la hoja también en el móvil', () => {
        pintar(ADMIN);

        fireEvent.click(screen.getByTestId('group-options-sheet-veil'));

        expect(screen.queryByText('Opciones de Familia Martín')).toBeNull();
    });
});

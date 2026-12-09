import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GroupRow } from '@/components/people/GroupRow';
import type { GroupRow as GroupRowData } from '@/lib/people/load';

/**
 * El menú de una fila de grupo (07 · P2 · T6a · R3-003).
 *
 * El menú se cerraba sólo por su propio disparador o eligiendo una de sus acciones. Si el dedo caía
 * fuera —o si la fila desaparecía con el menú abierto— `menuOpen` y la capa que la pestaña sube con
 * `onMenuOpenChange` se quedaban arriba. Aquí se fija que se cierra solo: al tocar fuera, con
 * Escape en web y al desmontarse la fila, y que **nada** de eso se dispara al tocar dentro del menú
 * (que es justo lo que tiene que seguir funcionando).
 */

const GRUPO: GroupRowData = {
    id: 'g1',
    name: 'Familia Martín',
    icon: '🎸',
    memberCount: 6,
    isAdmin: true,
    memberIds: ['yo', 'javier'],
};

function pintarFila() {
    const onMenuOpenChange = vi.fn();
    const onRename = vi.fn();
    const onDelete = vi.fn();

    const utils = render(
        <GroupRow group={GRUPO} onRename={onRename} onDelete={onDelete} onMenuOpenChange={onMenuOpenChange} />,
    );

    return { ...utils, onMenuOpenChange, onRename, onDelete };
}

function abrirMenu() {
    fireEvent.click(screen.getByLabelText('Opciones de grupo'));
    expect(screen.getByText('Cambiar nombre')).toBeInTheDocument();
}

describe('el menú de una fila de grupo se cierra solo', () => {
    it('se abre y avisa a la pestaña para que suba la capa de la lista', () => {
        const { onMenuOpenChange } = pintarFila();

        abrirMenu();

        expect(onMenuOpenChange).toHaveBeenLastCalledWith(true);
    });

    it('un toque fuera lo cierra y avisa del cierre', () => {
        const { onMenuOpenChange } = pintarFila();

        abrirMenu();
        fireEvent.mouseDown(document.body);

        expect(screen.queryByText('Cambiar nombre')).toBeNull();
        expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('Escape lo cierra en web', () => {
        const { onMenuOpenChange } = pintarFila();

        abrirMenu();
        fireEvent.keyDown(document, { key: 'Escape' });

        expect(screen.queryByText('Cambiar nombre')).toBeNull();
        expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('tocar dentro del menú no lo cierra, y la acción sigue funcionando', () => {
        const { onMenuOpenChange, onRename } = pintarFila();

        abrirMenu();
        fireEvent.mouseDown(screen.getByText('Cambiar nombre'));

        // Sigue abierto: el toque era dentro.
        expect(screen.getByText('Cambiar nombre')).toBeInTheDocument();
        expect(onMenuOpenChange).toHaveBeenLastCalledWith(true);

        fireEvent.click(screen.getByText('Cambiar nombre'));

        expect(onRename).toHaveBeenCalledWith('g1', 'Familia Martín');
    });

    it('si la fila se va con el menú abierto, avisa del cierre', () => {
        const { onMenuOpenChange, unmount } = pintarFila();

        abrirMenu();
        unmount();

        expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
    });
});

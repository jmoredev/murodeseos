import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GroupRow } from '@/components/people/GroupRow';
import type { GroupRow as GroupRowData } from '@/lib/people/load';

/**
 * El ⋮ de una fila de grupo (07 · P2), desde T7d (S18, L61: «La misma hoja «Opciones»»).
 *
 * Hasta T7d el ⋮ abría un menú propio («Cambiar nombre», «Eliminar grupo») que había que cerrar
 * a mano al tocar fuera, con Escape y al desmontarse (R3-003). Ahora abre la hoja «Opciones» de la
 * ficha, que monta la pestaña: la fila sólo dice **qué grupo** y no guarda ningún estado. Lo que se
 * fija aquí es ese contrato y el nombre accesible, que es el mismo que el del botón de la ficha.
 */

const GRUPO: GroupRowData = {
    id: 'g1',
    name: 'Familia Martín',
    icon: '🎸',
    memberCount: 6,
    isAdmin: true,
    adminCount: 1,
    memberIds: ['yo', 'javier'],
};

describe('el ⋮ de una fila de grupo abre la hoja «Opciones» (T7d)', () => {
    it('se llama como el botón de la ficha y avisa de qué grupo es', () => {
        const onOptions = vi.fn();
        render(<GroupRow group={GRUPO} onOptions={onOptions} />);

        fireEvent.click(screen.getByLabelText('Opciones del grupo Familia Martín'));

        expect(onOptions).toHaveBeenCalledTimes(1);
        expect(onOptions).toHaveBeenCalledWith(GRUPO);
    });

    it('ya no hay menú propio en la fila', () => {
        render(<GroupRow group={GRUPO} onOptions={vi.fn()} />);

        fireEvent.click(screen.getByLabelText('Opciones del grupo Familia Martín'));

        expect(screen.queryByText('Cambiar nombre')).toBeNull();
        expect(screen.queryByText('Eliminar grupo')).toBeNull();
    });

    it('sin `onOptions` (grupos de ejemplo del tour) no hay ⋮', () => {
        render(<GroupRow group={GRUPO} />);

        expect(screen.queryByLabelText('Opciones del grupo Familia Martín')).toBeNull();
    });
});

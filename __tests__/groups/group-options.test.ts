import { describe, expect, it } from 'vitest';
import {
    GROUP_OPTIONS_COPY,
    canLeaveGroup,
    groupOptionRows,
    groupOptionsLabel,
    groupOptionsTitle,
    lastAdminTitle,
    leaveSheetBody,
    leaveSheetTitle,
} from '@/lib/groups/group-options';

/**
 * Las reglas y las palabras de la hoja «Opciones» de un grupo (04 · P2) y de «Salir del grupo» (12),
 * T7d · S4, S7, S18 (L61). Son las mismas para la ficha y para la fila de la pestaña Grupos: por eso
 * viven en un módulo puro y se prueban sin pintar nada.
 */

describe('quién puede salir de un grupo (S18: «No se deja salir y se explica»)', () => {
    it('quien no administra puede salir', () => {
        expect(canLeaveGroup({ isAdmin: false, adminCount: 1 })).toBe(true);
    });

    it('un admin con otro admin en el grupo puede salir', () => {
        expect(canLeaveGroup({ isAdmin: true, adminCount: 2 })).toBe(true);
    });

    it('el último admin no puede salir', () => {
        expect(canLeaveGroup({ isAdmin: true, adminCount: 1 })).toBe(false);
    });
});

describe('las filas de la hoja según tu papel (04 · P2, nota 2)', () => {
    it('quien administra ve las cuatro, en el orden del artboard', () => {
        expect(groupOptionRows({ isAdmin: true, adminCount: 2 }).map((fila) => fila.id)).toEqual([
            'avisos',
            'rename',
            'leave',
            'delete',
        ]);
    });

    it('quien no administra sólo ve los avisos y salir: las de administrar no existen', () => {
        expect(groupOptionRows({ isAdmin: false, adminCount: 1 }).map((fila) => fila.id)).toEqual([
            'avisos',
            'leave',
        ]);
    });

    it('las palabras de cada fila son las del artboard', () => {
        const filas = groupOptionRows({ isAdmin: true, adminCount: 2 });

        expect(filas.map((fila) => [fila.title, fila.subtitle])).toEqual([
            ['Avisos de este grupo', 'Elige qué te avisamos'],
            ['Cambiar el nombre del grupo', 'Solo quien lo administra'],
            ['Salir del grupo', 'Dejarás de ver sus listas'],
            ['Eliminar el grupo', 'Se borra para todos. No se puede deshacer.'],
        ]);
        expect(filas.find((fila) => fila.id === 'delete')?.danger).toBe(true);
        expect(filas.filter((fila) => fila.danger)).toHaveLength(1);
    });

    it('para el último admin «Salir del grupo» sigue y dice por qué no puede (L61)', () => {
        const salir = groupOptionRows({ isAdmin: true, adminCount: 1 }).find((fila) => fila.id === 'leave');

        expect(salir?.title).toBe('Salir del grupo');
        expect(salir?.subtitle).toBe('Administras este grupo');
    });
});

describe('las palabras', () => {
    it('el botón y el ⋮ se llaman igual en la ficha y en la pestaña', () => {
        expect(groupOptionsLabel('Familia Martín')).toBe('Opciones del grupo Familia Martín');
    });

    it('la hoja lleva el nombre del grupo en el título (04 · P2)', () => {
        expect(groupOptionsTitle('Familia Martín')).toBe('Opciones de Familia Martín');
    });

    it('la hoja de salir es la del artboard 12, con el nombre y el código', () => {
        expect(leaveSheetTitle('Familia Martín')).toBe('¿Salir de «Familia Martín»?');
        expect(leaveSheetBody('K7P2QX')).toBe(
            'Dejarás de ver las listas de este grupo. Volverás a entrar con el código K7P2QX cuando quieras.',
        );
        expect(GROUP_OPTIONS_COPY.leaveNote).toBe(
            'Nada se borra: tus deseos, tus reservas y el grupo siguen donde están.',
        );
        expect(GROUP_OPTIONS_COPY.leaveConfirm).toBe('Salir del grupo');
    });

    it('la explicación del último admin es la de L61', () => {
        expect(lastAdminTitle('Familia Martín')).toBe('No puedes salir de «Familia Martín»');
        expect(GROUP_OPTIONS_COPY.lastAdminBody).toBe(
            'Eres quien administra este grupo. Si ya no lo necesitáis, puedes eliminarlo.',
        );
        expect(GROUP_OPTIONS_COPY.lastAdminOk).toBe('Entendido');
    });
});

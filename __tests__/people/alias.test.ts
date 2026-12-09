import { describe, expect, it } from 'vitest';
import {
    ALIAS_EDIT_ACTION,
    ALIAS_LABEL,
    ALIAS_REMOVE,
    ALIAS_REMOVE_ERROR,
    ALIAS_SAVE,
    ALIAS_SAVE_ERROR,
    ALIAS_SHEET_SUBTITLE,
    aliasFailureMessage,
    aliasGroupsNote,
    aliasHint,
    aliasSheetTitle,
    aliasWhoMetaLine,
    avatarTextual,
    esFotoDeAvatar,
    normalizarAlias,
    puedeGuardarAlias,
} from '@/lib/people/alias';

/**
 * El texto y las reglas del alias de persona (07 · P7, T6c · S4, S7, S17).
 *
 * Las palabras están copiadas del artboard (`design/rediseno-muro/07-personas.html`, pantalla 7) y se
 * fijan aquí literalmente: el tramo promete **el texto del artboard** y una decisión, no un formulario
 * nuevo. El comportamiento de la hoja se prueba en `__tests__/people/alias-sheet.test.tsx` y el de la
 * ficha en `__tests__/wishlist/person-alias.test.tsx`.
 */

describe('las palabras de P7, literales', () => {
    it('el botón de la ficha se llama «Editar alias»', () => {
        expect(ALIAS_EDIT_ACTION).toBe('Editar alias');
    });

    it('el título de la hoja dice de quién es el alias', () => {
        expect(aliasSheetTitle('Carmen')).toBe('Alias de Carmen');
    });

    it('el subtítulo, la etiqueta y los dos botones son los del artboard', () => {
        expect(ALIAS_SHEET_SUBTITLE).toBe('Se abre desde su ficha, con «Editar alias». Así la llamas tú.');
        expect(ALIAS_LABEL).toBe('¿Cómo la llamas tú?');
        expect(ALIAS_SAVE).toBe('Guardar el alias');
        expect(ALIAS_REMOVE).toBe('Quitar el alias');
    });

    it('la pista dice que sólo lo ves tú, con el nombre público', () => {
        expect(aliasHint('Carmen')).toBe('Solo lo ves tú: los demás siguen viendo «Carmen».');
    });

    it('la nota de los grupos nombra el grupo que tenéis en común', () => {
        expect(aliasGroupsNote('Familia Martín')).toBe(
            'Los grupos no tienen alias: «Familia Martín» se llama igual para todos.',
        );
    });

    it('sin grupos en común, la nota sigue diciendo lo mismo sin inventar un nombre', () => {
        expect(aliasGroupsNote(null)).toBe('Los grupos no tienen alias: se llaman igual para todos.');
        expect(aliasGroupsNote('   ')).toBe('Los grupos no tienen alias: se llaman igual para todos.');
    });
});

describe('la línea de quién es (07 · P7: «En Familia Martín · su santo, el 16 de julio»)', () => {
    const grupos = [{ name: 'Familia Martín' }];

    it('con grupos y fecha, las dos piezas del artboard', () => {
        expect(aliasWhoMetaLine(grupos, { label: 'Su santo, el 16 de julio', days: 200 })).toBe(
            'En Familia Martín · su santo, el 16 de julio',
        );
    });

    it('con varios grupos, los nombra todos', () => {
        expect(
            aliasWhoMetaLine(
                [{ name: 'Familia Martín' }, { name: 'Pádel del martes' }],
                null,
            ),
        ).toBe('En Familia Martín, Pádel del martes');
    });

    it('sin grupos, la fecha empieza la frase', () => {
        expect(aliasWhoMetaLine([], { label: 'Su cumpleaños, el 21 de mayo', days: 3 })).toBe(
            'Su cumpleaños, el 21 de mayo',
        );
    });

    it('sin grupos ni fecha no hay línea que pintar', () => {
        expect(aliasWhoMetaLine([], null)).toBeNull();
    });
});

describe('el alias que se guarda', () => {
    it('se recorta: lo que se escribe con espacios de más se guarda limpio', () => {
        expect(normalizarAlias('  Abuela Carmen  ')).toBe('Abuela Carmen');
        expect(normalizarAlias('\tAbuela\n')).toBe('Abuela');
    });

    it('vacío o sólo espacios no es un alias que guardar', () => {
        expect(puedeGuardarAlias('')).toBe(false);
        expect(puedeGuardarAlias('   ')).toBe(false);
        expect(normalizarAlias('   ')).toBe('');
        expect(puedeGuardarAlias('Abuela Carmen')).toBe(true);
    });
});

describe('el fallo se cuenta con sus palabras', () => {
    it('el mensaje del error, si lo trae', () => {
        expect(aliasFailureMessage(new Error('la red se cayó'), ALIAS_SAVE_ERROR)).toBe('la red se cayó');
    });

    it('sin mensaje, el de siempre: guardar y quitar no dicen lo mismo', () => {
        expect(aliasFailureMessage(null, ALIAS_SAVE_ERROR)).toBe(ALIAS_SAVE_ERROR);
        expect(aliasFailureMessage({}, ALIAS_REMOVE_ERROR)).toBe(ALIAS_REMOVE_ERROR);
        expect(ALIAS_SAVE_ERROR).toBe('No se pudo guardar el alias. Inténtalo otra vez.');
        expect(ALIAS_REMOVE_ERROR).toBe('No se pudo quitar el alias. Inténtalo otra vez.');
    });
});

describe('el avatar de quién es (R2-001)', () => {
    it('una dirección es una foto; un emoji no', () => {
        expect(esFotoDeAvatar('https://cdn.example/carmen.jpg')).toBe(true);
        expect(esFotoDeAvatar('  http://cdn.example/carmen.jpg  ')).toBe(true);
        expect(esFotoDeAvatar('👵')).toBe(false);
        expect(esFotoDeAvatar('')).toBe(false);
        expect(esFotoDeAvatar(null)).toBe(false);
    });

    it('sin foto, el círculo lleva el glifo guardado o su inicial', () => {
        expect(avatarTextual('👵', 'Carmen')).toBe('👵');
        expect(avatarTextual('  ', 'Carmen')).toBe('C');
        expect(avatarTextual(null, 'carmen')).toBe('C');
    });
});

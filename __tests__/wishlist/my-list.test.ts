import { describe, expect, it } from 'vitest';
import {
    MY_LIST_SORT_OPTIONS,
    myListSubtitle,
    ownWishVisibility,
    priorityHearts,
    priorityWords,
    sortMyWishes,
    storeLinkLabel,
    tasteRows,
    visibilityLine,
} from '@/lib/wishlist/my-list';
import type { GiftItem } from '@/components/WishlistCard';

const grupos = [
    { id: 'g1', name: 'Familia Martín' },
    { id: 'g2', name: 'Amigos de la Uni' },
    { id: 'g3', name: 'Trabajo' },
];

function deseo(parcial: Partial<GiftItem> & { id: string }): GiftItem {
    return { title: parcial.id, links: [], priority: 'medium', ...parcial };
}

describe('Mi lista · palabras de ilusión (05)', () => {
    it('traduce la prioridad guardada a las palabras y corazones del artboard', () => {
        expect(priorityWords('low')).toBe('Un detalle');
        expect(priorityWords('medium')).toBe('Me gustaría');
        expect(priorityWords('high')).toBe('Me hace mucha ilusión');
        expect(priorityHearts('low')).toBe(1);
        expect(priorityHearts('medium')).toBe(2);
        expect(priorityHearts('high')).toBe(3);
    });
});

describe('Mi lista · orden (05)', () => {
    it('ofrece las tres opciones del artboard con «Más ilusión» primero', () => {
        expect(MY_LIST_SORT_OPTIONS.map((o) => o.label)).toEqual([
            'Ordenar: Más ilusión primero',
            'Ordenar: Más recientes primero',
            'Ordenar: Precio, de menor a mayor',
        ]);
        expect(MY_LIST_SORT_OPTIONS[0].value).toBe('ilusion');
    });

    const lista = [
        deseo({ id: 'b', title: 'B', priority: 'low', price: 5, createdAt: '2026-11-03T10:00:00Z' }),
        deseo({ id: 'a', title: 'A', priority: 'high', price: null, createdAt: '2026-11-01T10:00:00Z' }),
        deseo({ id: 'c', title: 'C', priority: 'high', price: 30, createdAt: '2026-11-05T10:00:00Z' }),
        deseo({ id: 'd', title: 'D', priority: 'medium', price: 12 }),
    ];

    it('«Más ilusión» ordena por prioridad y, a igual prioridad, por título', () => {
        expect(sortMyWishes(lista, 'ilusion').map((d) => d.id)).toEqual(['a', 'c', 'd', 'b']);
    });

    it('«Más recientes» pone lo último creado primero y lo que no tiene fecha al final', () => {
        expect(sortMyWishes(lista, 'recientes').map((d) => d.id)).toEqual(['c', 'b', 'a', 'd']);
    });

    it('«Precio» va de menor a mayor y deja los deseos sin precio al final', () => {
        expect(sortMyWishes(lista, 'precio').map((d) => d.id)).toEqual(['b', 'd', 'c', 'a']);
    });

    it('no muta la lista que recibe', () => {
        const antes = lista.map((d) => d.id);
        sortMyWishes(lista, 'precio');
        expect(lista.map((d) => d.id)).toEqual(antes);
    });
});

describe('Mi lista · subtítulo (05)', () => {
    it('cuenta los deseos y dice qué grupos los ven', () => {
        expect(myListSubtitle(5, grupos.slice(0, 2))).toBe('5 deseos · los ven Familia Martín y Amigos de la Uni');
        expect(myListSubtitle(5, grupos)).toBe('5 deseos · los ven Familia Martín, Amigos de la Uni y Trabajo');
        expect(myListSubtitle(2, grupos.slice(0, 1))).toBe('2 deseos · los ve Familia Martín');
        expect(myListSubtitle(1, grupos.slice(0, 1))).toBe('1 deseo · lo ve Familia Martín');
        expect(myListSubtitle(1, grupos.slice(0, 2))).toBe('1 deseo · lo ven Familia Martín y Amigos de la Uni');
    });

    it('sin grupos no promete que alguien la vea', () => {
        expect(myListSubtitle(3, [])).toBe('3 deseos · aún no estás en ningún grupo');
    });

    it('sin deseos lo dice', () => {
        expect(myListSubtitle(0, grupos)).toBe('Aún no tienes deseos');
    });
});

describe('Mi lista · quién lo ve (05, ojo)', () => {
    it('no dice nada cuando lo ven todos tus grupos', () => {
        expect(visibilityLine([], grupos)).toBeNull();
        // Una exclusión de un grupo del que ya no eres parte no cambia lo que ven los tuyos.
        expect(visibilityLine(['otro'], grupos)).toBeNull();
    });

    it('nombra los grupos que sí lo ven', () => {
        expect(visibilityLine(['g2', 'g3'], grupos)).toBe('Solo lo ve Familia Martín');
        expect(visibilityLine(['g3'], grupos)).toBe('Solo lo ven Familia Martín y Amigos de la Uni');
    });

    it('avisa cuando no lo ve ningún grupo', () => {
        expect(visibilityLine(['g1', 'g2', 'g3'], grupos)).toBe('No lo ve ningún grupo');
    });
});

describe('Mi lista · tallas y gustos de la barra lateral (05, escritorio)', () => {
    it('dice las cuatro filas del artboard con lo que hay guardado', () => {
        expect(
            tasteRows({
                shirt_size: 'M',
                pants_size: '38',
                shoe_size: '39',
                favorite_color: 'verde',
            }),
        ).toEqual([
            { label: 'Camiseta', value: 'M' },
            { label: 'Pantalón', value: '38' },
            { label: 'Calzado', value: '39' },
            { label: 'Color favorito', value: 'verde' },
        ]);
    });

    it('omite las filas vacías en vez de pintar un guion suelto', () => {
        expect(tasteRows({ shirt_size: 'L', favorite_color: '  ' })).toEqual([
            { label: 'Camiseta', value: 'L' },
        ]);
        expect(tasteRows(null)).toEqual([]);
    });
});

describe('Mi lista · enlace de la tienda (05)', () => {
    it('dice la tienda y el deseo sin leer la URL entera', () => {
        expect(storeLinkLabel('https://www.amazon.es/dp/B0?tag=x', 'Auriculares Sony')).toBe(
            'Abrir en la tienda (amazon.es): Auriculares Sony',
        );
    });

    it('lleva el dominio entero aunque el texto visible lo recorte', () => {
        expect(
            storeLinkLabel('https://www.tienda-online-muy-larga.example.es/producto/123', 'Lámpara'),
        ).toBe('Abrir en la tienda (tienda-online-muy-larga.example.es): Lámpara');
    });
});

describe('Detalle propio · «¿Quién puede verlo?» (08 · P5, D2, T5c)', () => {
    it('dice quién lo ve y, aparte, quién no (las palabras del artboard)', () => {
        expect(ownWishVisibility(['g2'], grupos.slice(0, 2))).toEqual({
            line: 'Solo lo ve Familia Martín',
            notSeen: 'Amigos de la Uni no lo ve.',
        });
        expect(ownWishVisibility(['g2', 'g3'], grupos)).toEqual({
            line: 'Solo lo ve Familia Martín',
            notSeen: 'Amigos de la Uni y Trabajo no lo ven.',
        });
    });

    it('cuando lo ven todos lo dice, sin línea de quién no', () => {
        expect(ownWishVisibility([], grupos.slice(0, 2))).toEqual({
            line: 'Lo ven Familia Martín y Amigos de la Uni',
            notSeen: null,
        });
        expect(ownWishVisibility(undefined, grupos.slice(0, 1))).toEqual({ line: 'Lo ve Familia Martín', notSeen: null });
        // Un grupo excluido del que ya no eres miembro no cuenta.
        expect(ownWishVisibility(['otro'], grupos.slice(0, 1))).toEqual({ line: 'Lo ve Familia Martín', notSeen: null });
    });

    it('sin nadie que lo vea, y sin grupos', () => {
        expect(ownWishVisibility(['g1', 'g2', 'g3'], grupos)).toEqual({ line: 'No lo ve ningún grupo', notSeen: null });
        expect(ownWishVisibility([], [])).toEqual({ line: 'Aún no estás en ningún grupo', notSeen: null });
    });
});

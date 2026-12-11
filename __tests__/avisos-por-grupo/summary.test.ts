import { describe, expect, it } from 'vitest';
import {
    defaultGroupNotificationPreferences,
    type GroupNotificationPreferences,
    type GroupNotificationType,
} from '@/lib/group-notification-preferences';
import { groupSummaryLine } from '@/lib/avisos-por-grupo/summary';

/**
 * El resumen de una fila de «Avisos por grupo» (09 · P6, D1 · T8b · S4, S7, S18).
 *
 * La fila tiene que decir, de un vistazo y sin entrar, **qué avisos te llegan de ese grupo y con
 * cuánta antelación**. El artboard dibuja dos ejemplos —«Todo activado · avisa 7 días antes» y «Sin
 * avisos de deseos · 15 días antes»—, así que este fichero fija la escalera completa de las **cinco**
 * combinaciones de interruptores que dibuja la pantalla del grupo (T7f) y la antelación.
 *
 * Reglas que se anclan aquí:
 *
 * 1. **Todo encendido** dice «Todo activado» (literal del artboard); **todo apagado**, «Sin ningún
 *    aviso» y sin cola de antelación (no hay nada que anunciar).
 * 2. Los deseos apagados se agrupan en una sola frase («Sin avisos de deseos», literal), no en una
 *    lista de tres.
 * 3. Lo apagado se nombra por mitades —deseos y fechas— y las dos mitades se unen con «y»: «Sin
 *    reservas y sin santos».
 * 4. La antelación sólo se enseña cuando hay algún aviso de **fechas** encendido: `lead_days` sólo
 *    gobierna los avisos de cumpleaños y santo, así que anunciarla sin ellos sería mentir.
 * 5. Un valor guardado fuera de la lista corta (3/7/14) se enseña **tal cual** (S18).
 * 6. El móvil (P6) escribe «avisa 7 días antes»; el escritorio (D1), «7 días antes».
 * 7. El sexto tipo guardado (`draw_performed`, el sorteo) no se resume: la pantalla del grupo no lo
 *    deja cambiar, así que no puede ser una elección tuya que el resumen tenga que contar.
 */

const RESERVAS = 'wish_reserved' as const;
const DESEOS_NUEVOS = 'wish_added' as const;
const DESEOS_RETIRADOS = 'wish_deleted_by_owner' as const;
const CUMPLEANOS = 'birthday' as const;
const SANTOS = 'name_day' as const;

/** Las preferencias con esos tipos apagados; el resto, encendido. */
function conApagados(apagados: readonly GroupNotificationType[] = []): GroupNotificationPreferences {
    const preferences = defaultGroupNotificationPreferences();
    for (const tipo of apagados) preferences[tipo] = false;
    return preferences;
}

/**
 * Las 32 combinaciones de los cinco interruptores, con lo que tiene que leerse en el móvil con una
 * antelación de 7 días. La cola sólo aparece cuando queda algún aviso de fechas encendido (regla 4).
 */
const CASOS: { apagados: GroupNotificationType[]; esperado: string }[] = [
    // Nada apagado.
    { apagados: [], esperado: 'Todo activado · avisa 7 días antes' },

    // Uno apagado.
    { apagados: [RESERVAS], esperado: 'Sin reservas · avisa 7 días antes' },
    { apagados: [DESEOS_NUEVOS], esperado: 'Sin deseos nuevos · avisa 7 días antes' },
    { apagados: [DESEOS_RETIRADOS], esperado: 'Sin deseos retirados · avisa 7 días antes' },
    { apagados: [CUMPLEANOS], esperado: 'Sin cumpleaños · avisa 7 días antes' },
    { apagados: [SANTOS], esperado: 'Sin santos · avisa 7 días antes' },

    // Dos apagados.
    { apagados: [RESERVAS, DESEOS_NUEVOS], esperado: 'Sin reservas ni deseos nuevos · avisa 7 días antes' },
    { apagados: [RESERVAS, DESEOS_RETIRADOS], esperado: 'Sin reservas ni deseos retirados · avisa 7 días antes' },
    {
        apagados: [DESEOS_NUEVOS, DESEOS_RETIRADOS],
        esperado: 'Sin deseos nuevos ni deseos retirados · avisa 7 días antes',
    },
    { apagados: [CUMPLEANOS, SANTOS], esperado: 'Sin cumpleaños ni santos' },
    { apagados: [RESERVAS, CUMPLEANOS], esperado: 'Sin reservas y sin cumpleaños · avisa 7 días antes' },
    { apagados: [RESERVAS, SANTOS], esperado: 'Sin reservas y sin santos · avisa 7 días antes' },
    { apagados: [DESEOS_NUEVOS, CUMPLEANOS], esperado: 'Sin deseos nuevos y sin cumpleaños · avisa 7 días antes' },
    { apagados: [DESEOS_NUEVOS, SANTOS], esperado: 'Sin deseos nuevos y sin santos · avisa 7 días antes' },
    { apagados: [DESEOS_RETIRADOS, CUMPLEANOS], esperado: 'Sin deseos retirados y sin cumpleaños · avisa 7 días antes' },
    { apagados: [DESEOS_RETIRADOS, SANTOS], esperado: 'Sin deseos retirados y sin santos · avisa 7 días antes' },

    // Tres apagados.
    { apagados: [RESERVAS, DESEOS_NUEVOS, DESEOS_RETIRADOS], esperado: 'Sin avisos de deseos · avisa 7 días antes' },
    {
        apagados: [RESERVAS, DESEOS_NUEVOS, CUMPLEANOS],
        esperado: 'Sin reservas ni deseos nuevos y sin cumpleaños · avisa 7 días antes',
    },
    {
        apagados: [RESERVAS, DESEOS_NUEVOS, SANTOS],
        esperado: 'Sin reservas ni deseos nuevos y sin santos · avisa 7 días antes',
    },
    {
        apagados: [RESERVAS, DESEOS_RETIRADOS, CUMPLEANOS],
        esperado: 'Sin reservas ni deseos retirados y sin cumpleaños · avisa 7 días antes',
    },
    {
        apagados: [RESERVAS, DESEOS_RETIRADOS, SANTOS],
        esperado: 'Sin reservas ni deseos retirados y sin santos · avisa 7 días antes',
    },
    {
        apagados: [DESEOS_NUEVOS, DESEOS_RETIRADOS, CUMPLEANOS],
        esperado: 'Sin deseos nuevos ni deseos retirados y sin cumpleaños · avisa 7 días antes',
    },
    {
        apagados: [DESEOS_NUEVOS, DESEOS_RETIRADOS, SANTOS],
        esperado: 'Sin deseos nuevos ni deseos retirados y sin santos · avisa 7 días antes',
    },
    { apagados: [RESERVAS, CUMPLEANOS, SANTOS], esperado: 'Sin reservas y sin cumpleaños ni santos' },
    { apagados: [DESEOS_NUEVOS, CUMPLEANOS, SANTOS], esperado: 'Sin deseos nuevos y sin cumpleaños ni santos' },
    { apagados: [DESEOS_RETIRADOS, CUMPLEANOS, SANTOS], esperado: 'Sin deseos retirados y sin cumpleaños ni santos' },

    // Cuatro apagados.
    {
        apagados: [RESERVAS, DESEOS_NUEVOS, DESEOS_RETIRADOS, CUMPLEANOS],
        esperado: 'Sin avisos de deseos y sin cumpleaños · avisa 7 días antes',
    },
    {
        apagados: [RESERVAS, DESEOS_NUEVOS, DESEOS_RETIRADOS, SANTOS],
        esperado: 'Sin avisos de deseos y sin santos · avisa 7 días antes',
    },
    {
        apagados: [RESERVAS, DESEOS_NUEVOS, CUMPLEANOS, SANTOS],
        esperado: 'Sin reservas ni deseos nuevos y sin cumpleaños ni santos',
    },
    {
        apagados: [RESERVAS, DESEOS_RETIRADOS, CUMPLEANOS, SANTOS],
        esperado: 'Sin reservas ni deseos retirados y sin cumpleaños ni santos',
    },
    {
        apagados: [DESEOS_NUEVOS, DESEOS_RETIRADOS, CUMPLEANOS, SANTOS],
        esperado: 'Sin deseos nuevos ni deseos retirados y sin cumpleaños ni santos',
    },

    // Los cinco apagados.
    {
        apagados: [RESERVAS, DESEOS_NUEVOS, DESEOS_RETIRADOS, CUMPLEANOS, SANTOS],
        esperado: 'Sin ningún aviso',
    },
];

describe('Avisos por grupo · el resumen de una fila', () => {
    it('cubre las 32 combinaciones de los cinco interruptores', () => {
        // 2^5: si alguna combinación se quedara fuera, la tabla de arriba estaría incompleta.
        expect(CASOS).toHaveLength(32);
    });

    for (const { apagados, esperado } of CASOS) {
        const nombre = apagados.length === 0 ? 'todo encendido' : `apagados: ${apagados.join(', ')}`;

        it(`con ${nombre} dice «${esperado}»`, () => {
            expect(groupSummaryLine(conApagados(apagados), 7)).toBe(esperado);
        });
    }
});

describe('Avisos por grupo · las palabras del artboard', () => {
    it('reproduce el ejemplo de P6: «Todo activado · avisa 7 días antes»', () => {
        expect(groupSummaryLine(conApagados(), 7)).toBe('Todo activado · avisa 7 días antes');
    });

    it('reproduce el ejemplo de D1 en escritorio: «Todo activado · 7 días antes»', () => {
        expect(groupSummaryLine(conApagados(), 7, { desktop: true })).toBe('Todo activado · 7 días antes');
    });

    it('en escritorio también se lee el segundo ejemplo del artboard, sin el «avisa»', () => {
        const preferencias = conApagados([RESERVAS, DESEOS_NUEVOS, DESEOS_RETIRADOS]);

        expect(groupSummaryLine(preferencias, 15, { desktop: true })).toBe(
            'Sin avisos de deseos · 15 días antes',
        );
        // En el móvil la misma frase lleva el verbo, como su primer ejemplo (P6 es la pantalla; la
        // tarjeta de D1 es otra superficie y su artboard no lo escribe).
        expect(groupSummaryLine(preferencias, 15)).toBe('Sin avisos de deseos · avisa 15 días antes');
    });
});

describe('Avisos por grupo · la antelación', () => {
    it('escribe la lista corta del artboard (3, 7 y 14 días)', () => {
        for (const dias of [3, 7, 14]) {
            expect(groupSummaryLine(conApagados(), dias)).toBe(`Todo activado · avisa ${dias} días antes`);
        }
    });

    it('enseña tal cual un valor guardado fuera de la lista (S18)', () => {
        // 15 es el defecto de `lead_days`; 20 y 1 no están en la lista corta de T7f.
        expect(groupSummaryLine(conApagados(), 15)).toBe('Todo activado · avisa 15 días antes');
        expect(groupSummaryLine(conApagados(), 20)).toBe('Todo activado · avisa 20 días antes');
        expect(groupSummaryLine(conApagados(), 1)).toBe('Todo activado · avisa 1 día antes');
    });

    it('no anuncia antelación cuando no queda ningún aviso de fechas', () => {
        // `lead_days` sólo gobierna cumpleaños y santo: sin esos avisos, el número no dice nada.
        expect(groupSummaryLine(conApagados([CUMPLEANOS, SANTOS]), 7)).toBe('Sin cumpleaños ni santos');
        expect(groupSummaryLine(conApagados(), 7)).toContain('avisa 7 días antes');
    });

    it('no repite la antelación cuando no llega ningún aviso', () => {
        expect(groupSummaryLine(conApagados([RESERVAS, DESEOS_NUEVOS, DESEOS_RETIRADOS, CUMPLEANOS, SANTOS]), 7)).toBe(
            'Sin ningún aviso',
        );
    });
});

describe('Avisos por grupo · el sorteo no se resume', () => {
    it('con el sorteo apagado y los cinco encendidos sigue diciendo «Todo activado»', () => {
        const preferencias = conApagados(['draw_performed']);

        expect(preferencias.draw_performed).toBe(false);
        expect(groupSummaryLine(preferencias, 7)).toBe('Todo activado · avisa 7 días antes');
    });
});

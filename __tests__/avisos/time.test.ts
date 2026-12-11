import { describe, expect, it } from 'vitest';
import { avisoTimeLabel } from '@/lib/avisos/time';

/**
 * «Hace cuándo» de cada aviso (09 · P1/P2 · T8a).
 *
 * El artboard escribe la hora de tres maneras y no cambia de una fila a otra: minutos y horas para
 * lo de hoy («hace 20 min», «hace 2 h»), «ayer, 18:40» para el día anterior y el día de la semana
 * para lo que aún cae en «Esta semana» («el domingo», «el lunes»). Más atrás, la fecha se dice con
 * día y mes. `now` se recibe siempre para poder fijar el reloj y probar los bordes de medianoche.
 */

const HOY = new Date(2026, 10, 26, 9, 41); // 26 de noviembre de 2026, 9:41 (el «hoy» del artboard)

function hace(ms: number): string {
    return new Date(HOY.getTime() - ms).toISOString();
}

describe('lo de hoy (09 · P1)', () => {
    it('los primeros segundos son «ahora mismo»', () => {
        expect(avisoTimeLabel(new Date(HOY.getTime() - 5_000), HOY)).toBe('ahora mismo');
        expect(avisoTimeLabel(hace(59_000), HOY)).toBe('ahora mismo');
    });

    it('«hace 20 min»: minutos, no «hace 20 minutos»', () => {
        expect(avisoTimeLabel(hace(20 * 60_000), HOY)).toBe('hace 20 min');
        expect(avisoTimeLabel(hace(60 * 60_000 - 1), HOY)).toBe('hace 59 min');
    });

    it('«hace 2 h»: desde la hora, en horas', () => {
        expect(avisoTimeLabel(hace(2 * 60 * 60_000), HOY)).toBe('hace 2 h');
        expect(avisoTimeLabel(hace(5 * 60 * 60_000), HOY)).toBe('hace 5 h');
    });

    it('un futuro por desfase de reloj no dice «hace -3 min»', () => {
        expect(avisoTimeLabel(new Date(HOY.getTime() + 30_000), HOY)).toBe('ahora mismo');
    });
});

describe('ayer (09 · P2)', () => {
    it('«ayer, 18:40» con la hora a dos dígitos', () => {
        expect(avisoTimeLabel(new Date(2026, 10, 25, 18, 40), HOY)).toBe('ayer, 18:40');
        expect(avisoTimeLabel(new Date(2026, 10, 25, 12, 5), HOY)).toBe('ayer, 12:05');
    });

    it('cruzar la medianoche no lo convierte en «hace 1 h»', () => {
        const despues = new Date(2026, 10, 26, 0, 5);
        expect(avisoTimeLabel(new Date(2026, 10, 25, 23, 59), despues)).toBe('ayer, 23:59');
    });
});

describe('esta semana (09 · P2)', () => {
    it('se dice el día de la semana: «el domingo», «el lunes»', () => {
        // 26 de noviembre de 2026 es jueves: el 23 es lunes y el 22 domingo.
        expect(avisoTimeLabel(new Date(2026, 10, 22, 11, 0), HOY)).toBe('el domingo');
        expect(avisoTimeLabel(new Date(2026, 10, 23, 11, 0), HOY)).toBe('el lunes');
    });

    it('el último día del tramo sigue siendo el día de la semana', () => {
        // Seis días atrás (20 de noviembre, viernes) aún es «Esta semana».
        expect(avisoTimeLabel(new Date(2026, 10, 20, 23, 59), HOY)).toBe('el viernes');
    });
});

describe('lo anterior a la semana', () => {
    it('a partir de siete días se dice la fecha, con el mes en palabras', () => {
        expect(avisoTimeLabel(new Date(2026, 10, 19, 10, 0), HOY)).toBe('el 19 de noviembre');
        expect(avisoTimeLabel(new Date(2026, 9, 3, 10, 0), HOY)).toBe('el 3 de octubre');
    });

    it('una fecha ilegible no inventa una hora', () => {
        expect(avisoTimeLabel('no es una fecha', HOY)).toBe('');
    });
});

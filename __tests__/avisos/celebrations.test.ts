import { describe, expect, it } from 'vitest';
import type { Notification } from '@/lib/notification-utils';
import {
  CELEBRATIONS_COPY,
  CELEBRATION_NOTIFICATION_TYPES,
  buildCelebrationRows,
  celebrationCountdownLabel,
  celebrationDateLabel,
  celebrationKindLabel,
  celebrationRowLabel,
  isCelebrationNotification,
  splitCelebrationNotifications,
} from '@/lib/avisos/celebrations';

/**
 * «Próximas celebraciones» como modelo (09 · P1 y D1 · T8d · S20, S21).
 *
 * La fuente es la que ya existe: las filas `birthday` / `name_day` de `notifications`, con su
 * `metadata` (`event_date`, `honoree_id`, `honoree_display_name`) y su grupo. Lo que se ancla aquí
 * es lo que la pantalla no deja interpretar:
 *
 * - **una fila por persona y tipo**, aunque el mismo aviso llegue repetido desde varios grupos;
 * - **sólo lo que está por llegar**, contado en días de calendario locales (0 = hoy);
 * - **orden por fecha**, con la más cercana marcada como la siguiente;
 * - las palabras del artboard: «Su santo» siempre (S18 · L56), «Su cumpleaños», «3 de diciembre»,
 *   «faltan 7 días», «mañana», «hoy»;
 * - sin ninguna fila no hay bloque (el hueco desaparece).
 *
 * El reloj se fija a mano (`HOY` = 26 de noviembre de 2026, la fecha del artboard) para que las
 * cuentas sean las de sus literales: el santo de Javier el 3 de diciembre son 7 días y el cumpleaños
 * de Pablo el 9 de enero son 44.
 */

const HOY = new Date(2026, 10, 26); // 26 de noviembre de 2026, hora local.

let secuencia = 0;

function aviso(extra: Partial<Notification> & { type: Notification['type'] }): Notification {
  secuencia += 1;

  return {
    id: `n-${secuencia}`,
    user_id: 'yo',
    actor_id: 'p-javier',
    is_read: false,
    created_at: '2026-11-26T09:00:00.000Z',
    metadata: {},
    actor: { display_name: 'Javier', avatar_url: '🎸' },
    group: { name: 'Familia Martín' },
    ...extra,
  } as unknown as Notification;
}

function celebracion(opciones: {
  honoree: string;
  nombre: string;
  tipo: 'birthday' | 'name_day';
  fecha: string;
  grupo?: string;
  grupoId?: string;
  avatar?: string;
}): Notification {
  return aviso({
    type: opciones.tipo,
    actor_id: opciones.honoree,
    group_id: opciones.grupoId ?? 'g-familia',
    metadata: {
      event_year: opciones.fecha.slice(0, 4),
      event_date: opciones.fecha,
      honoree_id: opciones.honoree,
      honoree_display_name: opciones.nombre,
    },
    actor: { display_name: opciones.nombre, avatar_url: opciones.avatar ?? '🎸' },
    group: { name: opciones.grupo ?? 'Familia Martín' },
  });
}

const SANTO_DE_JAVIER = celebracion({
  honoree: 'p-javier',
  nombre: 'Javier',
  tipo: 'name_day',
  fecha: '2026-12-03',
});

const CUMPLE_DE_PABLO = celebracion({
  honoree: 'p-pablo',
  nombre: 'Pablo',
  tipo: 'birthday',
  fecha: '2027-01-09',
  grupo: 'Amigos de la Uni',
  grupoId: 'g-uni',
  avatar: '🚲',
});

describe('las palabras de cada línea', () => {
  it('cuenta los días como el artboard: «hoy», «mañana» y «faltan N días»', () => {
    expect(celebrationCountdownLabel(0)).toBe('hoy');
    expect(celebrationCountdownLabel(1)).toBe('mañana');
    expect(celebrationCountdownLabel(7)).toBe('faltan 7 días');
    expect(celebrationCountdownLabel(44)).toBe('faltan 44 días');
  });

  it('escribe la fecha con día y mes, sin año y sin cero delante', () => {
    expect(celebrationDateLabel(3, 12)).toBe('3 de diciembre');
    expect(celebrationDateLabel(9, 1)).toBe('9 de enero');
    expect(celebrationDateLabel(16, 7)).toBe('16 de julio');
  });

  it('nombra los dos tipos: «Su cumpleaños» y «Su santo» siempre (S18 · L56)', () => {
    expect(celebrationKindLabel('birthday')).toBe('Su cumpleaños');
    expect(celebrationKindLabel('name_day')).toBe('Su santo');
  });

  it('guarda las palabras del artboard en un solo sitio', () => {
    expect(CELEBRATIONS_COPY.heading).toBe('Próximas celebraciones');
    expect(CELEBRATIONS_COPY.newPillMobile).toBe('Nuevo en el rediseño');
    expect(CELEBRATIONS_COPY.newPillDesktop).toBe('Nuevo');
    expect(CELEBRATIONS_COPY.desktopSubtitle).toBe(
      'De tus grupos, con la antelación que elijas.',
    );
    // D1 y S7: «Ver todas en Personas» es la vista «Grupos» con el `?tab=` de siempre.
    expect(CELEBRATIONS_COPY.seeAll).toBe('Ver todas en Personas');
    expect(CELEBRATIONS_COPY.seeAllHref).toBe('/?tab=groups');
  });
});

describe('de qué avisos sale el bloque (S21)', () => {
  it('sólo los dos tipos de celebración son celebraciones', () => {
    expect(CELEBRATION_NOTIFICATION_TYPES).toEqual(['birthday', 'name_day']);
    expect(isCelebrationNotification(SANTO_DE_JAVIER)).toBe(true);
    expect(isCelebrationNotification(aviso({ type: 'wish_added' }))).toBe(false);
    expect(isCelebrationNotification(aviso({ type: 'wish_reserved' }))).toBe(false);
  });

  it('separa las celebraciones del hilo por días para que no se repitan', () => {
    const otras = aviso({ type: 'wish_added' });

    const { celebrations, others } = splitCelebrationNotifications([
      SANTO_DE_JAVIER,
      otras,
      CUMPLE_DE_PABLO,
    ]);

    expect(celebrations.map((n) => n.id)).toEqual([SANTO_DE_JAVIER.id, CUMPLE_DE_PABLO.id]);
    expect(others.map((n) => n.id)).toEqual([otras.id]);
  });
});

describe('las filas del bloque', () => {
  it('pinta una fila por aviso con el título, la fecha y la cuenta del artboard', () => {
    const [fila, ...resto] = buildCelebrationRows([SANTO_DE_JAVIER], HOY);

    expect(resto).toHaveLength(0);
    expect(fila.title).toBe('Javier · Su santo');
    expect(fila.kindLabel).toBe('Su santo');
    expect(fila.name).toBe('Javier');
    expect(fila.dateLabel).toBe('3 de diciembre');
    expect(fila.days).toBe(7);
    expect(fila.countdownLabel).toBe('faltan 7 días');
    expect(fila.detailLine).toBe('3 de diciembre · faltan 7 días');
    expect(fila.desktopDetailLine).toBe('3 de diciembre · faltan 7 días · Familia Martín');
    expect(fila.groupName).toBe('Familia Martín');
    expect(fila.avatar).toBe('🎸');
    expect(fila.isNext).toBe(true);
  });

  it('deduplica la misma persona y el mismo tipo recordados desde varios grupos', () => {
    const desdeLaUni = celebracion({
      honoree: 'p-javier',
      nombre: 'Javier',
      tipo: 'name_day',
      fecha: '2026-12-03',
      grupo: 'Amigos de la Uni',
      grupoId: 'g-uni',
    });

    const filas = buildCelebrationRows([SANTO_DE_JAVIER, desdeLaUni], HOY);

    expect(filas).toHaveLength(1);
    expect(filas[0].id).toBe('p-javier:name_day');
    // Se queda el primero que llegó: el aviso ya es uno por persona y tipo en la base.
    expect(filas[0].groupName).toBe('Familia Martín');
  });

  it('no junta el cumpleaños con el santo de la misma persona: son dos fechas', () => {
    const cumpleDeJavier = celebracion({
      honoree: 'p-javier',
      nombre: 'Javier',
      tipo: 'birthday',
      fecha: '2026-12-03',
    });

    const filas = buildCelebrationRows([SANTO_DE_JAVIER, cumpleDeJavier], HOY);

    expect(filas).toHaveLength(2);
    expect(filas.map((f) => f.title)).toEqual(['Javier · Su santo', 'Javier · Su cumpleaños']);
  });

  it('deja fuera lo que ya pasó: sólo lo que está por llegar', () => {
    const ayer = celebracion({
      honoree: 'p-marta',
      nombre: 'Marta',
      tipo: 'birthday',
      fecha: '2026-11-25',
    });
    const haceAños = celebracion({
      honoree: 'p-carmen',
      nombre: 'Carmen',
      tipo: 'name_day',
      fecha: '2020-12-03',
    });

    expect(buildCelebrationRows([ayer, haceAños], HOY)).toEqual([]);

    // El mismo día sigue entrando: se cuenta en días de calendario, 0 = hoy.
    const hoyMismo = celebracion({
      honoree: 'p-ana',
      nombre: 'Ana',
      tipo: 'birthday',
      fecha: '2026-11-26',
    });
    const [fila] = buildCelebrationRows([hoyMismo], HOY);

    expect(fila.days).toBe(0);
    expect(fila.countdownLabel).toBe('hoy');
  });

  it('ordena por fecha y marca la más cercana como la siguiente', () => {
    const filas = buildCelebrationRows([CUMPLE_DE_PABLO, SANTO_DE_JAVIER], HOY);

    expect(filas.map((f) => f.name)).toEqual(['Javier', 'Pablo']);
    expect(filas.map((f) => f.days)).toEqual([7, 44]);
    expect(filas.map((f) => f.isNext)).toEqual([true, false]);
    expect(filas[1].detailLine).toBe('9 de enero · faltan 44 días');
  });

  it('sin celebraciones no hay filas: el bloque desaparece', () => {
    expect(buildCelebrationRows([], HOY)).toEqual([]);
    expect(buildCelebrationRows([aviso({ type: 'wish_added' })], HOY)).toEqual([]);
  });

  it('no inventa una fecha que no puede leer', () => {
    const sinFecha = aviso({ type: 'birthday', metadata: { honoree_id: 'p-javier' } });
    const fechaRota = aviso({ type: 'birthday', metadata: { event_date: 'el 3 de diciembre' } });
    const treintaDeFebrero = aviso({ type: 'birthday', metadata: { event_date: '2026-02-30' } });

    expect(buildCelebrationRows([sinFecha, fechaRota, treintaDeFebrero], HOY)).toEqual([]);
  });

  it('lleva a la lista de la persona con el contrato de siempre (S21, clave 3)', () => {
    const [fila] = buildCelebrationRows([SANTO_DE_JAVIER], HOY);

    expect(fila.href).toEqual({
      pathname: '/wishlist/[id]',
      params: { id: 'p-javier', name: 'Javier' },
    });
  });

  it('sin el id de la persona no hay destino que ofrecer', () => {
    const sinId = aviso({
      type: 'birthday',
      actor_id: '',
      metadata: { event_date: '2026-12-03', honoree_display_name: 'Javier' },
      actor: undefined,
    });

    const [fila] = buildCelebrationRows([sinId], HOY);

    expect(fila.name).toBe('Javier');
    expect(fila.href).toBeNull();
  });

  it('la etiqueta accesible dice qué se celebra, cuándo y a quién abre', () => {
    const [fila] = buildCelebrationRows([SANTO_DE_JAVIER], HOY);

    expect(celebrationRowLabel(fila)).toBe(
      'Javier · Su santo. 3 de diciembre · faltan 7 días. Ver la lista de Javier.',
    );
  });
});

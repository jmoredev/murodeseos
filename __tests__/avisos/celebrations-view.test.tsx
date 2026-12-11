import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { UpcomingCelebrations } from '@/components/avisos/celebrations/UpcomingCelebrations';
import type { Notification } from '@/lib/notification-utils';

/**
 * «Próximas celebraciones» tal y como se pinta (09 · P1 y D1 · T8d · S20, S21).
 *
 * Es un hueco de `AvisosScreen` (`celebrations`), así que la pieza trae su propio título, su
 * píldora y —en escritorio— su tarjeta, y aquí se ancla lo que el artboard dibuja:
 *
 * - P1: «Próximas celebraciones» con la píldora «Nuevo en el rediseño», cada fila con su avatar,
 *   «Javier · Su santo» y «3 de diciembre · faltan 7 días», y la flecha porque se puede tocar.
 * - D1: la tarjeta con la píldora «Nuevo», el subtítulo «De tus grupos, con la antelación que
 *   elijas.», el grupo en la línea de la fecha y «Ver todas en Personas» al pie, que lleva a la
 *   vista «Grupos» con el `?tab=` de siempre (S7).
 * - Sin celebraciones **no se pinta nada**: el hueco desaparece, no queda un título vacío.
 * - Tocar una fila abre la lista de esa persona (clave 3 del artboard).
 */

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

vi.mock('expo-router', () => ({ useRouter: () => router }));

const HOY = new Date(2026, 10, 26); // 26 de noviembre: la fecha del artboard.

function aviso(extra: Partial<Notification> & { type: Notification['type'] }): Notification {
  return {
    id: `n-${extra.type}-${(extra.metadata?.honoree_id as string) ?? 'x'}`,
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

const SANTO_DE_JAVIER = aviso({
  type: 'name_day',
  actor_id: 'p-javier',
  metadata: {
    event_date: '2026-12-03',
    event_year: '2026',
    honoree_id: 'p-javier',
    honoree_display_name: 'Javier',
  },
});

const CUMPLE_DE_PABLO = aviso({
  type: 'birthday',
  actor_id: 'p-pablo',
  actor: { display_name: 'Pablo', avatar_url: '🚲' },
  group: { name: 'Amigos de la Uni' },
  metadata: {
    event_date: '2027-01-09',
    event_year: '2027',
    honoree_id: 'p-pablo',
    honoree_display_name: 'Pablo',
  },
});

const CELEBRACIONES = [SANTO_DE_JAVIER, CUMPLE_DE_PABLO];

describe('en el móvil (09 · P1)', () => {
  it('pinta el título, la píldora y las dos filas del artboard', () => {
    render(<UpcomingCelebrations notifications={CELEBRACIONES} now={HOY} isDesktop={false} />);

    expect(screen.getByText('Próximas celebraciones')).toBeInTheDocument();
    expect(screen.getByText('Nuevo en el rediseño')).toBeInTheDocument();

    const javier = screen.getByTestId('celebracion-p-javier:name_day');
    expect(javier).toHaveTextContent('Javier · Su santo');
    expect(javier).toHaveTextContent('3 de diciembre · faltan 7 días');

    const pablo = screen.getByTestId('celebracion-p-pablo:birthday');
    expect(pablo).toHaveTextContent('Pablo · Su cumpleaños');
    expect(pablo).toHaveTextContent('9 de enero · faltan 44 días');
  });

  it('no repite el grupo en la línea de la fecha (eso es de escritorio)', () => {
    render(<UpcomingCelebrations notifications={CELEBRACIONES} now={HOY} isDesktop={false} />);

    expect(screen.getByTestId('celebracion-p-javier:name_day')).not.toHaveTextContent(
      'Familia Martín',
    );
    expect(screen.queryByText('Ver todas en Personas')).not.toBeInTheDocument();
  });

  it('tocar una celebración abre la lista de esa persona (clave 3)', () => {
    render(<UpcomingCelebrations notifications={CELEBRACIONES} now={HOY} isDesktop={false} />);

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Javier · Su santo. 3 de diciembre · faltan 7 días. Ver la lista de Javier.',
      }),
    );

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/wishlist/[id]',
      params: { id: 'p-javier', name: 'Javier' },
    });
  });
});

describe('en escritorio (09 · D1)', () => {
  it('es una tarjeta con su subtítulo, el grupo en la fecha y «Ver todas en Personas»', () => {
    render(<UpcomingCelebrations notifications={CELEBRACIONES} now={HOY} isDesktop />);

    expect(screen.getByTestId('celebraciones')).toBeInTheDocument();
    expect(screen.getByText('Nuevo')).toBeInTheDocument();
    expect(screen.getByText('De tus grupos, con la antelación que elijas.')).toBeInTheDocument();
    expect(screen.getByTestId('celebracion-p-javier:name_day')).toHaveTextContent(
      '3 de diciembre · faltan 7 días · Familia Martín',
    );
    expect(screen.getByTestId('celebracion-p-pablo:birthday')).toHaveTextContent(
      '9 de enero · faltan 44 días · Amigos de la Uni',
    );
  });

  it('«Ver todas en Personas» lleva a la vista Grupos con el `?tab=` de siempre (S7)', () => {
    render(<UpcomingCelebrations notifications={CELEBRACIONES} now={HOY} isDesktop />);

    fireEvent.click(screen.getByRole('link', { name: 'Ver todas en Personas' }));

    expect(router.push).toHaveBeenCalledWith('/?tab=groups');
  });

  it('también navega desde la fila plana, sin avatar', () => {
    render(<UpcomingCelebrations notifications={CELEBRACIONES} now={HOY} isDesktop />);

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Pablo · Su cumpleaños. 9 de enero · faltan 44 días. Ver la lista de Pablo.',
      }),
    );

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/wishlist/[id]',
      params: { id: 'p-pablo', name: 'Pablo' },
    });
  });
});

describe('el hueco vacío', () => {
  it('sin celebraciones no pinta nada: ni título, ni tarjeta, ni enlace', () => {
    const { container } = render(
      <UpcomingCelebrations notifications={[]} now={HOY} isDesktop={false} />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Próximas celebraciones')).not.toBeInTheDocument();
  });

  it('sólo con avisos que no son celebraciones tampoco hay bloque', () => {
    const { container } = render(
      <UpcomingCelebrations
        notifications={[aviso({ type: 'wish_added' })]}
        now={HOY}
        isDesktop={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe('la fila sin id de persona', () => {
  it('se pinta como texto: no promete un destino que no tiene', () => {
    const sinId = aviso({
      type: 'birthday',
      actor_id: '',
      actor: undefined,
      metadata: { event_date: '2026-12-03', honoree_display_name: 'Javier' },
    });

    render(<UpcomingCelebrations notifications={[sinId]} now={HOY} isDesktop={false} />);

    expect(
      screen.getByLabelText('Javier · Su cumpleaños. 3 de diciembre · faltan 7 días.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

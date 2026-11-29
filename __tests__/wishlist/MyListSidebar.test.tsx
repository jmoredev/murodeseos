import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/supabase';
import { MyListSidebar } from '@/components/wishlist/MyListSidebar';

/**
 * La barra lateral de escritorio de Mi lista (05 · escritorio, T4a · S13): «Quién ve tu lista» y
 * «Tus tallas y gustos».
 *
 * Se comprueban las dos reglas del tramo que se pueden romper sin que se note:
 *
 * - **Los grupos se nombran con su emoji y su nombre**, y la nota dice cómo se oculta un deseo.
 * - **Las tallas se leen de `profiles` en una sola consulta** y se dicen con sus cuatro etiquetas;
 *   si no hay ninguna, se dice que no las hay en vez de dejar la tarjeta vacía.
 */

const push = vi.fn();

vi.mock('expo-router', () => ({
    useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), setParams: vi.fn() }),
}));

function cadenaDePerfil(fila: Record<string, unknown> | null) {
    const chain: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: fila, error: null }),
        then(resolve: any) {
            return Promise.resolve({ data: fila, error: null }).then(resolve);
        },
    };
    return chain;
}

const grupos = [
    { id: 'g1', name: 'Familia Martín', icon: '👵' },
    { id: 'g2', name: 'Amigos de la Uni', icon: '🎸' },
];

describe('MyListSidebar', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (supabase.from as any).mockImplementation((tabla: string) =>
            tabla === 'profiles'
                ? cadenaDePerfil({
                      shirt_size: 'M',
                      pants_size: '38',
                      shoe_size: '39',
                      favorite_color: 'verde',
                  })
                : cadenaDePerfil(null),
        );
    });

    it('nombra los grupos que ven la lista y recuerda que se puede ocultar un deseo', async () => {
        render(<MyListSidebar userId="user-123" groups={grupos} />);

        expect(screen.getByText('Quién ve tu lista')).toBeInTheDocument();
        for (const grupo of grupos) {
            expect(screen.getByText(grupo.name)).toBeInTheDocument();
            expect(screen.getByText(grupo.icon)).toBeInTheDocument();
        }
        expect(screen.getByText('Puedes ocultar un deseo a un grupo al editarlo.')).toBeInTheDocument();
    });

    it('lee las tallas del perfil en una sola consulta y las pinta con sus etiquetas', async () => {
        render(<MyListSidebar userId="user-123" groups={grupos} />);

        await waitFor(() => {
            expect(screen.getByText('Tus tallas y gustos')).toBeInTheDocument();
            expect(screen.getByText('Camiseta')).toBeInTheDocument();
        });

        expect(screen.getByText('M')).toBeInTheDocument();
        expect(screen.getByText('Pantalón')).toBeInTheDocument();
        expect(screen.getByText('38')).toBeInTheDocument();
        expect(screen.getByText('Calzado')).toBeInTheDocument();
        expect(screen.getByText('39')).toBeInTheDocument();
        expect(screen.getByText('Color favorito')).toBeInTheDocument();
        expect(screen.getByText('verde')).toBeInTheDocument();

        // Una consulta, sobre `profiles` y acotada a la persona: la barra no añade tablas.
        expect(vi.mocked(supabase.from).mock.calls.map(([tabla]) => tabla)).toEqual(['profiles']);
        expect((supabase.from as any).mock.results[0].value.select).toHaveBeenCalledWith(
            'shirt_size, pants_size, shoe_size, favorite_color',
        );
    });

    it('si no hay ninguna talla lo dice, en vez de dejar la tarjeta en blanco', async () => {
        (supabase.from as any).mockImplementation(() => cadenaDePerfil(null));

        render(<MyListSidebar userId="user-123" groups={grupos} />);

        await waitFor(() => {
            expect(screen.getByText('Aún no has puesto tus tallas')).toBeInTheDocument();
        });
    });

    it('«Editar en tu perfil» lleva a la pantalla de tallas y gustos', () => {
        render(<MyListSidebar userId="user-123" groups={grupos} />);

        fireEvent.click(screen.getByText('Editar en tu perfil'));

        expect(push).toHaveBeenCalledWith('/profile/tallas');
    });
});

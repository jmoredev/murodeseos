import { render, screen } from '@testing-library/react'
import { GroupCard } from '@/components/GroupCard'
import { vi, describe, it, expect } from 'vitest'

// Mock de useRouter
vi.mock('next/navigation', () => ({
    useRouter: () => ({
        push: vi.fn(),
        back: vi.fn(),
    }),
}))

describe('GroupCard', () => {
    const mockGroup = {
        id: 'TEST123',
        name: 'Grupo de Prueba',
        icon: '🎁',
        members: [
            { id: '1', name: 'Usuario 1', avatar: '👤' },
            { id: '2', name: 'Usuario 2', avatar: '😊' },
        ],
    }

    it('muestra correctamente el título del grupo', () => {
        render(<GroupCard group={mockGroup} />)

        expect(screen.getByText('Grupo de Prueba')).toBeInTheDocument()
        expect(screen.getByText('🎁')).toBeInTheDocument()
        expect(screen.getByText('2 participantes')).toBeInTheDocument()
    })

    it('trunca la lista de participantes cuando son más de 3', () => {
        const groupWithManyMembers = {
            ...mockGroup,
            members: [
                { id: '1', name: 'Usuario 1', avatar: '👤' },
                { id: '2', name: 'Usuario 2', avatar: '😊' },
                { id: '3', name: 'Usuario 3', avatar: '🎅' },
                { id: '4', name: 'Usuario 4', avatar: '🎄' },
                { id: '5', name: 'Usuario 5', avatar: '⭐' },
            ],
        }

        render(<GroupCard group={groupWithManyMembers} />)

        // Verificar que solo se muestran los primeros 3 participantes
        expect(screen.getByText('Usuario 1')).toBeInTheDocument()
        expect(screen.getByText('Usuario 2')).toBeInTheDocument()
        expect(screen.getByText('Usuario 3')).toBeInTheDocument()

        // Verificar que NO se muestran los restantes directamente
        expect(screen.queryByText('Usuario 4')).not.toBeInTheDocument()
        expect(screen.queryByText('Usuario 5')).not.toBeInTheDocument()

        // Verificar que se muestra el indicador de "+ X otros participantes"
        expect(screen.getByText('+ 2 otros participantes')).toBeInTheDocument()
    })

    it('T7g3: no enseña menú de opciones ni acciones de renombrar o eliminar (S19)', () => {
        render(<GroupCard group={mockGroup} />)

        // El menú ⋮ de esta tarjeta es de antes de T7d y ya no tenía quién lo abriera: el grupo del
        // tour se monta sin administración. Renombrar y eliminar viven en la hoja «Opciones» de la
        // ficha y de cada fila de la pestaña (T7d); aquí no queda ninguno de los dos.
        expect(screen.queryByRole('button', { name: /opciones/i })).toBeNull()
        expect(screen.queryByLabelText('Opciones de grupo')).toBeNull()
        expect(screen.queryByText('Cambiar nombre')).toBeNull()
        expect(screen.queryByText('Eliminar grupo')).toBeNull()

        // El ↗ de compartir sólo existía para un manejador vacío en los dos montajes del tour
        // (`isAdmin={false}` + `onShare={ignorarPulso}`): tampoco está.
        expect(screen.queryByLabelText('Compartir grupo')).toBeNull()
        expect(screen.queryByRole('button', { name: /compartir/i })).toBeNull()
    })

    it('T6a: ya no ofrece editar el alias de una persona ni el del grupo (S17)', () => {
        render(<GroupCard group={mockGroup} />)

        // El alias de persona se edita desde su ficha (T6c) y el de grupo ya no existe: en la
        // tarjeta no queda ningún lápiz ni ningún campo en línea.
        expect(screen.queryByLabelText('Editar alias del grupo')).toBeNull()
        expect(screen.queryByLabelText(`Editar alias de ${mockGroup.members[0].name}`)).toBeNull()
        expect(screen.queryByRole('textbox')).toBeNull();
    })

    it('muestra todos los participantes cuando son 3 o menos', () => {
        render(<GroupCard group={mockGroup} />)

        // Verificar que se muestran todos los miembros sin truncar
        expect(screen.getByText('Usuario 1')).toBeInTheDocument()
        expect(screen.getByText('Usuario 2')).toBeInTheDocument()

        // Verificar que NO se muestra el indicador de "más"
        expect(screen.queryByText(/y \d+ más/)).not.toBeInTheDocument()
    })
})

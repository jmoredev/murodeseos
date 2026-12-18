import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { isUnknownGroupCodeError } from '@/lib/people/join'
import {
    generateUniqueGroupCode,
    createGroup,
    joinGroup,
    updateGroupName,
    deleteGroup,
    removeMemberFromGroup,
    leaveGroup,
    generateShareMessage,
    shareGroup
} from '@/lib/group-utils'
import { GroupNotFoundError } from '@/lib/groups/errors'
import { supabase } from '@/lib/supabase'

/** La lectura que distingue «no existe» de «no tienes permiso» tras una escritura de cero filas (S19). */
function lecturaDelGrupo(resultado: { data: { id: string } | null; error: { message: string } | null }) {
    return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue(resultado)
    }
}

vi.unmock('@/lib/group-utils')

// Mock de Supabase ya está en vitest.setup.ts, pero necesitamos resetear los mocks entre tests

describe('generateUniqueGroupCode', () => {
    beforeEach(() => {
        vi.clearAllMocks()

            // Configurar mock por defecto para generateUniqueGroupCode
            ; (supabase.from as any).mockReturnValue({
                select: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                single: vi.fn().mockResolvedValue({
                    data: null,
                    error: { code: 'PGRST116' } // Código no encontrado
                })
            })
    })

    it('genera un código con la longitud correcta por defecto (6 caracteres)', async () => {
        const code = await generateUniqueGroupCode()
        expect(code).toHaveLength(6)
    })

    it('genera un código con la longitud especificada', async () => {
        const customLength = 8
        const code = await generateUniqueGroupCode(customLength)
        expect(code).toHaveLength(customLength)
    })

    it('genera un código solo con caracteres alfanuméricos seguros', async () => {
        const code = await generateUniqueGroupCode()
        // Debe contener solo caracteres de SAFE_CHARS (sin O, 0, I, 1, l)
        const safeCharsRegex = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]+$/
        expect(code).toMatch(safeCharsRegex)
    })

    it('genera códigos únicos en diferentes llamadas', async () => {
        const code1 = await generateUniqueGroupCode()
        const code2 = await generateUniqueGroupCode()
        const code3 = await generateUniqueGroupCode()

        // Aunque no es garantía 100% de unicidad, la probabilidad de colisión es muy baja
        expect(code1).not.toBe(code2)
        expect(code2).not.toBe(code3)
        expect(code1).not.toBe(code3)
    })

    it('no contiene caracteres confusos (O, 0, I, 1, l)', async () => {
        const code = await generateUniqueGroupCode()
        // Verificar que NO contiene caracteres confusos
        expect(code).not.toMatch(/[O0I1l]/)
    })

    it('genera solo caracteres en mayúsculas', async () => {
        const code = await generateUniqueGroupCode()
        expect(code).toBe(code.toUpperCase())
    })
})

// ============================================
// Tests para createGroup
// ============================================
describe('createGroup', () => {
    beforeEach(() => {
        vi.clearAllMocks()

            // Mock generateUniqueGroupCode en el beforeEach para que devuelva un código fijo
            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({
                            data: null,
                            error: { code: 'PGRST116' } // Código no encontrado - para generateUniqueGroupCode
                        }),
                        insert: vi.fn().mockReturnThis()
                    }
                }
                return {
                    select: vi.fn().mockReturnThis(),
                    eq: vi.fn().mockReturnThis(),
                    single: vi.fn(),
                    insert: vi.fn()
                }
            })
    })

    it('crea un grupo exitosamente con todos los parámetros', async () => {
        const mockGroup = {
            id: expect.any(String), // El ID será generado
            name: 'Grupo Test',
            icon: '🎉',
            creator_id: 'user-123',
            created_at: expect.any(String)
        }

        // Mock de insert para groups
        const mockInsert = vi.fn().mockReturnThis()
        const mockSelect = vi.fn().mockReturnThis()
        const mockSingle = vi.fn().mockResolvedValue({ data: mockGroup, error: null })

        // Mock de insert para group_members
        const mockMemberInsert = vi.fn().mockResolvedValue({ error: null })

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                        insert: mockInsert
                    }
                } else if (table === 'group_members') {
                    return {
                        insert: mockMemberInsert
                    }
                }
            })

        // Conectar los mocks
        mockInsert.mockReturnValue({ select: mockSelect })
        mockSelect.mockReturnValue({ single: mockSingle })

        const result = await createGroup({
            name: 'Grupo Test',
            icon: '🎉',
            creatorId: 'user-123'
        })

        expect(result).toMatchObject({
            name: 'Grupo Test',
            icon: '🎉',
            creator_id: 'user-123'
        })
        expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
            name: 'Grupo Test',
            icon: '🎉',
            creator_id: 'user-123'
        }))
        expect(mockMemberInsert).toHaveBeenCalledWith(expect.objectContaining({
            user_id: 'user-123',
            role: 'admin'
        }))
    })

    it('usa icono por defecto 🎁 si no se proporciona', async () => {
        const mockInsert = vi.fn().mockReturnThis()
        const mockSelect = vi.fn().mockReturnThis()
        const mockSingle = vi.fn().mockResolvedValue({
            data: { id: expect.any(String), name: 'Test', icon: '🎁' },
            error: null
        })

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                        insert: mockInsert
                    }
                }
                return { insert: vi.fn().mockResolvedValue({ error: null }) }
            })

        mockInsert.mockReturnValue({ select: mockSelect })
        mockSelect.mockReturnValue({ single: mockSingle })

        await createGroup({
            name: 'Test',
            creatorId: 'user-123'
        })

        expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
            icon: '🎁'
        }))
    })

    it('lanza error si falla la creación del grupo', async () => {
        const mockError = { message: 'Database error', code: 'DB_ERROR' }
        const mockInsert = vi.fn().mockReturnThis()
        const mockSelect = vi.fn().mockReturnThis()
        const mockSingle = vi.fn().mockResolvedValue({ data: null, error: mockError })

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                        insert: mockInsert
                    }
                }
                return { insert: vi.fn() }
            })

        mockInsert.mockReturnValue({ select: mockSelect })
        mockSelect.mockReturnValue({ single: mockSingle })

        await expect(createGroup({
            name: 'Test',
            creatorId: 'user-123'
        })).rejects.toEqual(mockError)
    })

    it('lanza error si falla añadir al creador como miembro', async () => {
        const mockMemberError = { message: 'Member insert failed', code: 'MEMBER_ERROR' }
        const mockInsert = vi.fn().mockReturnThis()
        const mockSelect = vi.fn().mockReturnThis()
        const mockSingle = vi.fn().mockResolvedValue({ data: { id: expect.any(String) }, error: null })

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                        insert: mockInsert
                    }
                } else if (table === 'group_members') {
                    return {
                        insert: vi.fn().mockResolvedValue({ error: mockMemberError })
                    }
                }
            })

        mockInsert.mockReturnValue({ select: mockSelect })
        mockSelect.mockReturnValue({ single: mockSingle })

        await expect(createGroup({
            name: 'Test',
            creatorId: 'user-123'
        })).rejects.toEqual(mockMemberError)
    })
})

// ============================================
// Tests para joinGroup
// ============================================
describe('joinGroup', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('une a un usuario a un grupo existente', async () => {
        const mockGroup = { id: 'ABC123', name: 'Grupo Test', icon: '🎉' }
        const mockMemberInsert = vi.fn().mockResolvedValue({ error: null })

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: mockGroup, error: null })
                    }
                } else if (table === 'group_members') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                        insert: mockMemberInsert
                    }
                }
            })

        const result = await joinGroup({
            groupCode: 'ABC123',
            userId: 'user-456'
        })

        // La política de INSERT de `group_members` (migración `20261209120000`) sólo
        // deja entrar como `member`: el alta de quien se une no puede mandar `admin`.
        expect(mockMemberInsert).toHaveBeenCalledWith(expect.objectContaining({
            group_id: 'ABC123',
            user_id: 'user-456',
            role: 'member'
        }))

        expect(result).toEqual({
            group: mockGroup,
            alreadyMember: false
        })
    })

    it('normaliza el código a mayúsculas', async () => {
        const mockGroup = { id: 'ABC123', name: 'Test', icon: '🎁' }
        let capturedCode = ''

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn((field: string, value: string) => {
                            if (field === 'id') capturedCode = value
                            return {
                                single: vi.fn().mockResolvedValue({ data: mockGroup, error: null })
                            }
                        })
                    }
                }
                return {
                    select: vi.fn().mockReturnThis(),
                    eq: vi.fn().mockReturnThis(),
                    single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                    insert: vi.fn().mockResolvedValue({ error: null })
                }
            })

        await joinGroup({
            groupCode: 'abc123',  // minúsculas
            userId: 'user-456'
        })

        expect(capturedCode).toBe('ABC123')  // debe convertirse a mayúsculas
    })

    it('un código sin grupo (sin filas, PGRST116) sigue siendo «no existe»', async () => {
        ; (supabase.from as any).mockImplementation(() => ({
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
        }))

        await expect(joinGroup({ groupCode: 'NOEXIS', userId: 'user-456' }))
            .rejects.toThrow('Código incorrecto o grupo no encontrado')
    })

    it('un fallo de red al leer el grupo no se confunde con «no existe»: se puede reintentar (T10b2)', async () => {
        ; (supabase.from as any).mockImplementation(() => ({
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: null, error: { message: 'TypeError: Failed to fetch' } }),
        }))

        const fallo = await joinGroup({ groupCode: 'ABC123', userId: 'user-456' }).catch((err) => err)

        expect(fallo).toBeInstanceOf(Error)
        expect(isUnknownGroupCodeError(fallo)).toBe(false)
        expect(fallo.message).toBe('No se pudo unir al grupo. Por favor, intenta de nuevo.')
    })

    it('detecta si el usuario ya es miembro', async () => {
        const mockGroup = { id: 'ABC123', name: 'Test', icon: '🎁' }

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: mockGroup, error: null })
                    }
                } else if (table === 'group_members') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: { id: 'member-1' }, error: null })
                    }
                }
            })

        const result = await joinGroup({
            groupCode: 'ABC123',
            userId: 'user-456'
        })

        expect(result).toEqual({
            group: mockGroup,
            alreadyMember: true
        })
    })

    it('lanza error si el código de grupo no existe', async () => {
        ; (supabase.from as any).mockReturnValue({
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } })
        })

        await expect(joinGroup({
            groupCode: 'INVALID',
            userId: 'user-456'
        })).rejects.toThrow('Código incorrecto o grupo no encontrado')
    })

    it('lanza error si falla la inserción en group_members', async () => {
        const mockGroup = { id: 'ABC123', name: 'Test', icon: '🎁' }

            ; (supabase.from as any).mockImplementation((table: string) => {
                if (table === 'groups') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: mockGroup, error: null })
                    }
                } else if (table === 'group_members') {
                    return {
                        select: vi.fn().mockReturnThis(),
                        eq: vi.fn().mockReturnThis(),
                        single: vi.fn().mockResolvedValue({ data: null, error: { code: 'PGRST116' } }),
                        insert: vi.fn().mockResolvedValue({ error: { message: 'Insert failed' } })
                    }
                }
            })

        await expect(joinGroup({
            groupCode: 'ABC123',
            userId: 'user-456'
        })).rejects.toThrow('No se pudo unir al grupo')
    })
})

// ============================================
// Tests para updateGroupName
// ============================================
describe('updateGroupName', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('actualiza el nombre del grupo correctamente', async () => {
        const mockUpdate = vi.fn().mockReturnThis()
        const mockEq = vi.fn().mockReturnThis()
        const mockSelect = vi.fn().mockResolvedValue({ data: [{ id: 'ABC123' }], error: null })

                ; (supabase.from as any).mockReturnValue({
                    update: mockUpdate,
                    eq: mockEq,
                    select: mockSelect
                })

        await updateGroupName('ABC123', 'Nuevo Nombre')

        expect(mockUpdate).toHaveBeenCalledWith({ name: 'Nuevo Nombre' })
        expect(mockEq).toHaveBeenCalledWith('id', 'ABC123')
        expect(mockSelect).toHaveBeenCalledWith('id')
    })

    it('retorna true en caso de éxito', async () => {
        ; (supabase.from as any).mockReturnValue({
            update: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            select: vi.fn().mockResolvedValue({ data: [{ id: 'ABC123' }], error: null })
        })

        const result = await updateGroupName('ABC123', 'Nuevo Nombre')
        expect(result).toBe(true)
    })

    it('lanza error si falla la actualización', async () => {
        ; (supabase.from as any).mockReturnValue({
            update: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            select: vi.fn().mockResolvedValue({ data: null, error: { message: 'Update failed' } })
        })

        await expect(updateGroupName('ABC123', 'Nuevo Nombre'))
            .rejects.toThrow('No se pudo actualizar el nombre del grupo')
    })

    it('lanza un error de permiso si la RLS no deja tocar ninguna fila y el grupo sigue visible', async () => {
        ; (supabase.from as any)
            .mockReturnValueOnce({
                update: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                select: vi.fn().mockResolvedValue({ data: [], error: null })
            })
            .mockReturnValueOnce(lecturaDelGrupo({ data: { id: 'ABC123' }, error: null }))

        const fallo = updateGroupName('ABC123', 'Nuevo Nombre')
        await expect(fallo).rejects.toThrow('No tienes permiso para cambiar el nombre de este grupo')
        await expect(fallo).rejects.not.toBeInstanceOf(GroupNotFoundError)
    })

    it('S19: si el grupo ya no se ve (borrado o ya no eres miembro) dice «Este grupo ya no existe»', async () => {
        const lectura = lecturaDelGrupo({ data: null, error: null })
        ; (supabase.from as any)
            .mockReturnValueOnce({
                update: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                select: vi.fn().mockResolvedValue({ data: [], error: null })
            })
            .mockReturnValueOnce(lectura)

        const fallo = updateGroupName('ABC123', 'Nuevo Nombre')
        await expect(fallo).rejects.toBeInstanceOf(GroupNotFoundError)
        await expect(fallo).rejects.toThrow('Este grupo ya no existe')
        expect(supabase.from).toHaveBeenNthCalledWith(2, 'groups')
        expect(lectura.eq).toHaveBeenCalledWith('id', 'ABC123')
    })

    it('S19: si tampoco se puede leer el grupo, se queda en el error de permiso', async () => {
        ; (supabase.from as any)
            .mockReturnValueOnce({
                update: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                select: vi.fn().mockResolvedValue({ data: [], error: null })
            })
            .mockReturnValueOnce(lecturaDelGrupo({ data: null, error: { message: 'red' } }))

        await expect(updateGroupName('ABC123', 'Nuevo Nombre'))
            .rejects.toThrow('No tienes permiso para cambiar el nombre de este grupo')
    })
})

// ============================================
// Tests para deleteGroup
// ============================================
describe('deleteGroup', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('elimina un grupo correctamente', async () => {
        const mockDelete = vi.fn().mockReturnThis()
        const mockEq = vi.fn().mockReturnThis()
        const mockSelect = vi.fn().mockResolvedValue({ data: [{ id: 'ABC123' }], error: null })

                ; (supabase.from as any).mockReturnValue({
                    delete: mockDelete,
                    eq: mockEq,
                    select: mockSelect
                })

        await deleteGroup('ABC123')

        expect(mockDelete).toHaveBeenCalled()
        expect(mockEq).toHaveBeenCalledWith('id', 'ABC123')
        expect(mockSelect).toHaveBeenCalledWith('id')
    })

    it('retorna true en caso de éxito', async () => {
        ; (supabase.from as any).mockReturnValue({
            delete: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            select: vi.fn().mockResolvedValue({ data: [{ id: 'ABC123' }], error: null })
        })

        const result = await deleteGroup('ABC123')
        expect(result).toBe(true)
    })

    it('lanza error si falla la eliminación', async () => {
        ; (supabase.from as any).mockReturnValue({
            delete: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            select: vi.fn().mockResolvedValue({ data: null, error: { message: 'Delete failed' } })
        })

        await expect(deleteGroup('ABC123'))
            .rejects.toThrow('No se pudo eliminar el grupo')
    })

    it('lanza un error de permiso si la RLS no deja eliminar ninguna fila y el grupo sigue visible', async () => {
        ; (supabase.from as any)
            .mockReturnValueOnce({
                delete: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                select: vi.fn().mockResolvedValue({ data: [], error: null })
            })
            .mockReturnValueOnce(lecturaDelGrupo({ data: { id: 'ABC123' }, error: null }))

        const fallo = deleteGroup('ABC123')
        await expect(fallo).rejects.toThrow('No tienes permiso para eliminar este grupo')
        await expect(fallo).rejects.not.toBeInstanceOf(GroupNotFoundError)
    })

    it('S19: si el grupo ya no se ve dice «Este grupo ya no existe»', async () => {
        ; (supabase.from as any)
            .mockReturnValueOnce({
                delete: vi.fn().mockReturnThis(),
                eq: vi.fn().mockReturnThis(),
                select: vi.fn().mockResolvedValue({ data: [], error: null })
            })
            .mockReturnValueOnce(lecturaDelGrupo({ data: null, error: null }))

        const fallo = deleteGroup('ABC123')
        await expect(fallo).rejects.toBeInstanceOf(GroupNotFoundError)
        await expect(fallo).rejects.toThrow('Este grupo ya no existe')
    })
})

// ============================================
// Tests para removeMemberFromGroup
// ============================================
describe('removeMemberFromGroup', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('elimina un miembro del grupo correctamente', async () => {
        const mockDelete = vi.fn(() => ({
            eq: vi.fn(() => ({
                eq: vi.fn().mockResolvedValue({ error: null })
            }))
        }))

                ; (supabase.from as any).mockReturnValue({
                    delete: mockDelete
                })

        await removeMemberFromGroup('ABC123', 'user-456')

        expect(mockDelete).toHaveBeenCalled()
    })

    it('retorna true en caso de éxito', async () => {
        ; (supabase.from as any).mockReturnValue({
            delete: vi.fn(() => ({
                eq: vi.fn(() => ({
                    eq: vi.fn().mockResolvedValue({ error: null })
                }))
            }))
        })

        const result = await removeMemberFromGroup('ABC123', 'user-456')
        expect(result).toBe(true)
    })

    it('lanza error si falla la eliminación', async () => {
        ; (supabase.from as any).mockReturnValue({
            delete: vi.fn(() => ({
                eq: vi.fn(() => ({
                    eq: vi.fn().mockResolvedValue({ error: { message: 'Delete failed' } })
                }))
            }))
        })

        await expect(removeMemberFromGroup('ABC123', 'user-456'))
            .rejects.toThrow('No se pudo eliminar al miembro del grupo')
    })
})

// ============================================
// Tests para generateShareMessage
// ============================================
describe('generateShareMessage', () => {
    const originalWindow = global.window

    afterEach(() => {
        global.window = originalWindow
    })

    it('genera mensaje con nombre de grupo y código', () => {
        // Mock window.location usando jsdom (getSiteBaseUrl necesita hostname y pathname)
        delete (global as any).window
            ; (global as any).window = {
                location: { origin: 'http://localhost:3000', hostname: 'localhost', pathname: '/groups' }
            }

        const message = generateShareMessage('Grupo Navidad', 'ABC123')

        expect(message).toContain('Grupo Navidad')
        expect(message).toContain('ABC123')
        expect(message).toContain('🎁')
    })

    it('incluye el deep link con la ruta base de GitHub Pages', () => {
        delete (global as any).window
            ; (global as any).window = {
                location: {
                    origin: 'https://jmoredev.github.io',
                    hostname: 'jmoredev.github.io',
                    pathname: '/murodeseos/groups',
                }
            }

        const message = generateShareMessage('Grupo Test', 'GHP123')

        expect(message).toContain('https://jmoredev.github.io/murodeseos/groups/join?code=GHP123')
    })

    it('en otro host no añade ruta base al deep link', () => {
        delete (global as any).window
            ; (global as any).window = {
                location: { origin: 'http://localhost:3000', hostname: 'localhost', pathname: '/groups' }
            }

        const message = generateShareMessage('Grupo Test', 'XYZ789')

        expect(message).toContain('http://localhost:3000/groups/join?code=XYZ789')
    })

    it('añade de con la etiqueta del invitador cuando se pasa', () => {
        delete (global as any).window
            ; (global as any).window = {
                location: { origin: 'http://localhost:3000', hostname: 'localhost', pathname: '/groups' }
            }

        const message = generateShareMessage('Grupo Test', 'XYZ789', 'etiqueta123')

        expect(message).toContain(
            'http://localhost:3000/groups/join?code=XYZ789&de=etiqueta123'
        )
    })

    it('funciona en entorno sin window (SSR)', () => {
        // @ts-ignore
        delete global.window

        const message = generateShareMessage('Grupo SSR', 'SSR123')

        expect(message).toContain('Grupo SSR')
        expect(message).toContain('SSR123')
        expect(message).toContain('/groups/join?code=SSR123')
    })
})

// ============================================
// Tests para shareGroup
// ============================================
describe('shareGroup', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('usa navigator.share si está disponible', async () => {
        const mockShare = vi.fn().mockResolvedValue(undefined)
        Object.defineProperty(global.navigator, 'share', {
            value: mockShare,
            writable: true
        })

        await shareGroup('Grupo Test', 'ABC123')

        expect(mockShare).toHaveBeenCalledWith({
            title: 'Únete a Grupo Test',
            text: expect.stringContaining('ABC123')
        })
    })

    it('dice que se compartió si share es exitoso', async () => {
        Object.defineProperty(global.navigator, 'share', {
            value: vi.fn().mockResolvedValue(undefined),
            writable: true
        })

        const result = await shareGroup('Grupo Test', 'ABC123')
        expect(result).toBe('shared')
    })

    it('sin compartir del sistema cae al portapapeles y dice «copiado», no «compartido» (R2-002)', async () => {
        // Configurar navigator sin share usando Object.assign
        const mockWriteText = vi.fn().mockResolvedValue(undefined)
        const originalNavigator = global.navigator

        // Crear un nuevo navigator sin share
        Object.defineProperty(global, 'navigator', {
            value: {
                ...originalNavigator,
                share: undefined,
                clipboard: { writeText: mockWriteText }
            },
            writable: true,
            configurable: true
        })

        const result = await shareGroup('Grupo Test', 'ABC123')

        // Un copiado no es un compartido: quien llama tiene que poder decirlo con palabras
        // propias («Enlace copiado»), no quedarse callado como ante la hoja del sistema.
        expect(mockWriteText).toHaveBeenCalledWith(expect.stringContaining('ABC123'))
        expect(result).toBe('copied')
        expect(result).not.toBe('shared')

        // Restaurar navigator
        Object.defineProperty(global, 'navigator', {
            value: originalNavigator,
            writable: true,
            configurable: true
        })
    })

    it('dice que se canceló si la persona cierra la hoja del sistema (AbortError, T7e · L64)', async () => {
        // Cerrar la hoja del sistema no es un fallo: es la persona decidiendo que no.
        Object.defineProperty(global.navigator, 'share', {
            value: vi.fn().mockRejectedValue(new DOMException('cerrada', 'AbortError')),
            writable: true
        })

        const result = await shareGroup('Grupo Test', 'ABC123')
        expect(result).toBe('cancelled')
    })

    it('dice que falló si el compartir del sistema da un error de verdad', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
        Object.defineProperty(global.navigator, 'share', {
            value: vi.fn().mockRejectedValue(new Error('sin permiso')),
            writable: true
        })

        const result = await shareGroup('Grupo Test', 'ABC123')
        expect(result).toBe('failed')

        consoleError.mockRestore()
    })

    it('dice que falló si tampoco se puede copiar al portapapeles', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
        const originalNavigator = global.navigator

        Object.defineProperty(global, 'navigator', {
            value: {
                ...originalNavigator,
                share: undefined,
                clipboard: { writeText: vi.fn().mockRejectedValue(new Error('permiso denegado')) }
            },
            writable: true,
            configurable: true
        })

        const result = await shareGroup('Grupo Test', 'ABC123')
        expect(result).toBe('failed')

        Object.defineProperty(global, 'navigator', {
            value: originalNavigator,
            writable: true,
            configurable: true
        })
        consoleError.mockRestore()
    })
})

describe('leaveGroup (T7d · S18: salir del grupo)', () => {
    /** La cadena `delete().eq().eq().select()` de PostgREST, con lo que devuelve al final. */
    function cadenaDeBorrado(resultado: { data: unknown; error: unknown }) {
        const select = vi.fn().mockResolvedValue(resultado)
        const segundoEq = vi.fn(() => ({ select }))
        const primerEq = vi.fn(() => ({ eq: segundoEq }))
        const borrar = vi.fn(() => ({ eq: primerEq }))
            ; (supabase.from as any).mockReturnValue({ delete: borrar })

        return { borrar, primerEq, segundoEq, select }
    }

    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('borra sólo tu fila de ese grupo y pide las filas borradas', async () => {
        const { borrar, primerEq, segundoEq, select } = cadenaDeBorrado({ data: [{ group_id: 'g1' }], error: null })

        await expect(leaveGroup('g1', 'yo')).resolves.toBe(true)

        expect(supabase.from).toHaveBeenCalledWith('group_members')
        expect(borrar).toHaveBeenCalledTimes(1)
        expect(primerEq).toHaveBeenCalledWith('group_id', 'g1')
        expect(segundoEq).toHaveBeenCalledWith('user_id', 'yo')
        expect(select).toHaveBeenCalledWith('group_id')
    })

    it('cero filas borradas no es un éxito: lanza', async () => {
        cadenaDeBorrado({ data: [], error: null })

        await expect(leaveGroup('g1', 'yo')).rejects.toThrow('No se ha podido salir del grupo')
    })

    it('un error de la base lanza', async () => {
        cadenaDeBorrado({ data: null, error: { message: 'boom' } })
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {})

        await expect(leaveGroup('g1', 'yo')).rejects.toThrow('No se ha podido salir del grupo')
        consola.mockRestore()
    })
})

describe('generateShareMessage · etiqueta de invitación', () => {
    it('sin etiqueta no añade de', () => {
        const message = generateShareMessage('Grupo Test', 'XYZ789', null)
        expect(message).not.toContain('&de=')
    })
})

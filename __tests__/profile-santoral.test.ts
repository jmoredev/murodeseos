import { describe, expect, it } from 'vitest'
import { SANTORAL, findSaint } from '@/lib/profile/santoral'

/**
 * El santoral propio (02 · 1c, S27): la lista completa limpiada de
 * icalendario.net/fiestas-religiosas/santoral, indexada por el primer nombre sin
 * acentos ni mayúsculas. Si un nombre tiene varias fechas se conservan todas y
 * la sugerencia usa la primera del año.
 */
describe('santoral', () => {
    it('incluye los 307 nombres limpios de la fuente fijada', () => {
        expect(Object.keys(SANTORAL)).toHaveLength(307)
    })

    it('encuentra Lucía el 13 de diciembre', () => {
        expect(findSaint('Lucía')).toEqual(
            expect.objectContaining({ name: 'Lucía', day: 13, month: 12 }),
        )
    })

    it('con varias fechas usa la primera del año (Laura, 3 fechas → 1 de junio)', () => {
        const laura = findSaint('Laura')

        expect(laura).toEqual(expect.objectContaining({ day: 1, month: 6 }))
        expect(laura?.dates).toEqual([
            [6, 1],
            [8, 12],
            [10, 19],
        ])
    })

    it('encuentra José el 19 de marzo', () => {
        expect(findSaint('José')).toEqual(
            expect.objectContaining({ name: 'José', day: 19, month: 3 }),
        )
    })

    it('no distingue acentos ni mayúsculas, y usa el primer nombre', () => {
        expect(findSaint('lucia')).toEqual(expect.objectContaining({ name: 'Lucía' }))
        expect(findSaint('LUCÍA')).toEqual(expect.objectContaining({ name: 'Lucía' }))
        expect(findSaint('  josé   martín ')).toEqual(
            expect.objectContaining({ name: 'José', day: 19, month: 3 }),
        )
    })

    it('un nombre desconocido o vacío no da sugerencia', () => {
        expect(findSaint('Zzz')).toBeNull()
        expect(findSaint('Prueba')).toBeNull()
        expect(findSaint('')).toBeNull()
        expect(findSaint('   ')).toBeNull()
    })

    it('un nombre igual a una propiedad heredada de Object no da sugerencia', () => {
        // El mapa es un objeto normal: «constructor» o «toString» existen en su prototipo y no
        // son santos. Deben devolver null sin lanzar.
        for (const nombre of [
            'constructor',
            'Constructor',
            '__proto__',
            'toString',
            'hasOwnProperty',
            'valueOf',
        ]) {
            expect(findSaint(nombre)).toBeNull()
        }
    })
})

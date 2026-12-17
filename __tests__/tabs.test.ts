import { describe, expect, it } from 'vitest';
import { DEFAULT_TAB, parseTabParam, TABS } from '@/lib/tabs';

describe('parseTabParam', () => {
    it('acepta cada una de las pestañas reales', () => {
        for (const tab of TABS) {
            expect(parseTabParam(tab)).toBe(tab);
        }
    });

    it('acepta `avisos`, la cuarta pestaña (S20, S21)', () => {
        expect(parseTabParam('avisos')).toBe('avisos');
    });

    it('acepta `inicio` y es la pestaña por defecto (T10a, S26)', () => {
        expect(TABS).toContain('inicio');
        expect(parseTabParam('inicio')).toBe('inicio');
        expect(DEFAULT_TAB).toBe('inicio');
    });

    it('los `?tab=` de antes del rediseño siguen valiendo (S7)', () => {
        // No se retiran hasta T10/T11: una dirección guardada o un enlace compartido no puede
        // quedarse sin pestaña activa.
        for (const viejo of ['groups', 'wishlist', 'profile']) {
            expect(parseTabParam(viejo)).toBe(viejo);
        }
    });

    it('descarta el parámetro vacío', () => {
        expect(parseTabParam('')).toBeNull();
    });

    it('descarta un valor desconocido', () => {
        expect(parseTabParam('basura')).toBeNull();
    });

    it('descarta el parámetro ausente y el repetido', () => {
        expect(parseTabParam(undefined)).toBeNull();
        expect(parseTabParam(['groups', 'wishlist'])).toBeNull();
    });
});

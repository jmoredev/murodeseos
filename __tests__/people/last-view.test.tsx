import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { LAST_VIEW_STORAGE_KEY, setLastView, useLastView } from '@/lib/people/last-view';

// R3-001: recordar la vista nunca impide cambiarla. El entorno no trae `localStorage`: cada caso pone el suyo.
const original = Object.getOwnPropertyDescriptor(window, 'localStorage');
const poner = (d: PropertyDescriptor) => Object.defineProperty(window, 'localStorage', { configurable: true, ...d });
const memoria = (lanza = false) => {
    const datos: Record<string, string> = {};
    return { datos, getItem: (k: string) => datos[k] ?? null, setItem: (k: string, v: string) => { if (lanza) throw new Error('Quota'); datos[k] = v; } };
};

afterEach(() => {
    poner({ value: memoria() });
    act(() => setLastView('people'));
    if (original) Object.defineProperty(window, 'localStorage', original);
    else delete (window as unknown as Record<string, unknown>).localStorage;
});

it.each([
    ['si guardar lanza', { value: memoria(true) }],
    ['si tocar localStorage lanza', { get: () => { throw new Error('SecurityError'); } }],
])('%s, la vista elegida se ve igual', (_caso, descriptor) => {
    poner(descriptor);
    const { result } = renderHook(() => useLastView());
    act(() => setLastView('groups'));
    expect(result.current).toBe('groups');
    act(() => setLastView('people'));
    expect(result.current).toBe('people');
});

it('con un almacenamiento que guarda, se recuerda en él', () => {
    const store = memoria();
    poner({ value: store });
    const { result } = renderHook(() => useLastView());
    act(() => setLastView('groups'));
    expect(result.current).toBe('groups');
    expect(store.datos[LAST_VIEW_STORAGE_KEY]).toBe('groups');
});

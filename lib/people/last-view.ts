/**
 * La última vista de la pestaña «Personas» recordada en el dispositivo (07 · P2, D1 · T6a · S17).
 *
 * El propietario eligió «Personas, y recuerda la última vista»: la pestaña abre en «Personas» la
 * primera vez y, si dejaste «Grupos», al volver sigue en «Grupos». Se guarda **en el dispositivo**
 * (no en la cuenta: sería una columna y una migración para un detalle de interfaz), así que cada
 * dispositivo recuerda lo suyo y no hay nada que sincronizar.
 *
 * Reglas que este módulo hace cumplir:
 *
 * 1. **Sin nada guardado se abre «Personas»**, que es la decisión del propietario.
 * 2. **Lo guardado que no es una vista real no cuenta**: una entrada vieja, un valor de otra versión
 *    o un `localStorage` con basura no pueden dejar la pestaña sin vista.
 * 3. **Un almacenamiento que falla no rompe la pantalla**: el modo privado de algunos navegadores
 *    lanza al leer y al escribir; ahí se abre «Personas» y escribir se ignora en silencio.
 *
 * El almacenamiento entra por parámetro (`LastViewStore`) para poder probarlo sin navegador: los
 * dos usos reales —leer al abrir, escribir al cambiar— pasan por las funciones de abajo.
 */

import { useSyncExternalStore } from 'react';

/** Las dos vistas de la pestaña «Personas». */
export const PERSONAS_VIEWS = ['people', 'groups'] as const;

export type PersonasView = (typeof PERSONAS_VIEWS)[number];

/** La vista con la que abre la pestaña cuando el dispositivo no tiene nada que decir. */
export const DEFAULT_PERSONAS_VIEW: PersonasView = 'people';

/** Clave del dispositivo. Lleva el prefijo de la app para no pisar nada de la página. */
export const LAST_VIEW_STORAGE_KEY = 'murodeseos.personas.lastView';

/** Lo único que se necesita de `localStorage`; así la prueba no necesita el navegador. */
export interface LastViewStore {
    getItem(key: string): string | null;
    setItem?(key: string, value: string): void;
}

/** ¿Es una de las dos vistas? Lo que devuelve otra cosa (o nada) no cuenta. */
export function parseLastView(value: string | null | undefined): PersonasView | null {
    return (PERSONAS_VIEWS as readonly string[]).includes(value ?? '')
        ? (value as PersonasView)
        : null;
}

/** La vista con la que abrir la pestaña: la última que dejaste, o «Personas». */
export function readLastView(store: LastViewStore | null | undefined): PersonasView {
    if (!store) return DEFAULT_PERSONAS_VIEW;

    try {
        return parseLastView(store.getItem(LAST_VIEW_STORAGE_KEY)) ?? DEFAULT_PERSONAS_VIEW;
    } catch {
        return DEFAULT_PERSONAS_VIEW;
    }
}

/**
 * Recuerda la vista elegida. No lanza: recordar dónde estabas no puede impedir cambiar de vista.
 * Devuelve si quedó guardada, para que quien la cambia sepa si tiene que recordársela él.
 */
export function writeLastView(store: LastViewStore | null | undefined, view: PersonasView): boolean {
    if (!store?.setItem) return false;

    try {
        store.setItem(LAST_VIEW_STORAGE_KEY, view);
        return true;
    } catch {
        // Un almacenamiento lleno o prohibido deja la pestaña funcionando, sólo que sin memoria.
        return false;
    }
}

/**
 * El enganche de React: la vista recordada, sin parpadeo y sin un efecto que fije estado.
 *
 * Se lee con `useSyncExternalStore` —como `lib/use-is-desktop.ts`— porque el valor vive **fuera**
 * de React (el dispositivo) y hay dos lectores posibles: la pestaña al montarse y la que se vuelve a
 * montar al volver de otra. La instantánea del servidor es la de por defecto: sin navegador no hay
 * nada que recordar, y así el primer render del cliente coincide.
 *
 * Leer `localStorage` en cada instantánea es barato y evita una caché que se quedaría vieja cuando
 * el valor cambia desde fuera (otra pestaña del navegador, una prueba que limpia el almacenamiento).
 */
const oyentes = new Set<() => void>();

/**
 * La vista elegida que el dispositivo no dejó guardar (R3-001). Sin ella, la instantánea volvería a
 * leer el almacenamiento sin cambios y el selector no cambiaría de vista. Vive mientras dura la
 * página; en cuanto una vista se guarda bien, manda otra vez el almacenamiento.
 */
let vistaSinGuardar: PersonasView | null = null;

function almacenamientoDelDispositivo(): LastViewStore | null {
    if (typeof window === 'undefined') return null;

    try {
        return window.localStorage ?? null;
    } catch {
        // Un navegador que prohíbe el acceso a `localStorage` lanza al tocarlo.
        return null;
    }
}

function suscribir(oyente: () => void): () => void {
    oyentes.add(oyente);

    return () => {
        oyentes.delete(oyente);
    };
}

export function useLastView(): PersonasView {
    return useSyncExternalStore(
        suscribir,
        () => vistaSinGuardar ?? readLastView(almacenamientoDelDispositivo()),
        () => DEFAULT_PERSONAS_VIEW,
    );
}

/** Cambia la vista y la recuerda en el dispositivo; el cambio se ve al instante. */
export function setLastView(view: PersonasView): void {
    const guardada = writeLastView(almacenamientoDelDispositivo(), view);
    vistaSinGuardar = guardada ? null : view;
    for (const oyente of oyentes) oyente();
}

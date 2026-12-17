/**
 * El estado React de los recordatorios de Inicio: lee y escribe el «Ahora no» en el dispositivo
 * (S26), igual que `lib/people/last-view.ts` lee la última vista de «Personas».
 *
 * Sin navegador (SSR) la instantánea es «nada descartado», así que el primer render coincide. Un
 * almacén prohibido no rompe Inicio: el recordatorio se oculta en esta sesión aunque no se guarde.
 */

import { useSyncExternalStore } from 'react';
import {
    INICIO_REMINDER_STORAGE_KEY,
    readDismissedReminders,
    writeDismissedReminder,
    type InicioReminderKind,
    type ReminderState,
    type ReminderStore,
} from './model';

const ESTADO_INICIAL: ReminderState = { birthday: false, size: false };
const oyentes = new Set<() => void>();

function almacenamiento(): ReminderStore | null {
    if (typeof window === 'undefined') return null;

    try {
        return window.localStorage ?? null;
    } catch {
        return null;
    }
}

function rawDelAlmacen(): string {
    const store = almacenamiento();
    if (!store) return '';

    try {
        return store.getItem(INICIO_REMINDER_STORAGE_KEY) ?? '';
    } catch {
        return '';
    }
}

let ultimaClave = '';
let ultimoEstado: ReminderState = ESTADO_INICIAL;
let forzado: { userId: string; kind: InicioReminderKind } | null = null;

function instantanea(userId: string): ReminderState {
    const store = almacenamiento();
    const clave = `${userId}|${rawDelAlmacen()}|${forzado && forzado.userId === userId ? forzado.kind : ''}`;

    if (clave !== ultimaClave) {
        ultimaClave = clave;
        const base = readDismissedReminders(store, userId);
        ultimoEstado =
            forzado && forzado.userId === userId ? { ...base, [forzado.kind]: true } : base;
    }

    return ultimoEstado;
}

function suscribir(oyente: () => void): () => void {
    oyentes.add(oyente);

    return () => {
        oyentes.delete(oyente);
    };
}

/** Los recordatorios descartados por esta cuenta en este dispositivo. */
export function useDismissedReminders(userId: string): ReminderState {
    return useSyncExternalStore(
        suscribir,
        () => instantanea(userId),
        () => ESTADO_INICIAL,
    );
}

/** Recuerda un «Ahora no» en el dispositivo; el cambio se ve al instante. */
export function dismissInicioReminder(userId: string, kind: InicioReminderKind): void {
    const guardado = writeDismissedReminder(almacenamiento(), userId, kind);

    forzado = guardado ? null : { userId, kind };
    ultimaClave = '';
    for (const oyente of oyentes) oyente();
}

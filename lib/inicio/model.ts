/**
 * El modelo de Inicio (artboard 02 · T10a · S4, S7, S26).
 *
 * Vive fuera de la pantalla porque lo que el tramo promete es texto y reglas: la próxima
 * celebración con sus palabras, la cuenta de deseos que excluye Recibidos (T9), las tarjetas
 * recordatorio y su «Ahora no» guardado en el dispositivo, y los vacíos. Así se prueba sin render.
 *
 * Decisiones de la agente anotadas en el Log: las celebraciones se derivan de las fechas de los
 * perfiles de tus personas (sirven también para una cuenta recién creada, sin avisos todavía) y los
 * días de «Más adelante» son los de otras personas, sin repetir al protagonista del hero.
 */

import { celebrationCountdownLabel, celebrationDateLabel, celebrationKindLabel } from '@/lib/avisos/celebrations';
import type { GroupRow } from '@/lib/people/load';
import { celebrationDates, type PersonRow, type PersonSource } from '@/lib/people/personas';
import type { WishCategory } from '@/lib/wishlist/category';

export interface InicioCelebration {
    id: string;
    honoreeId: string;
    name: string;
    avatar: string | null;
    kind: 'santo' | 'cumple';
    /** «Su santo» / «Su cumpleaños». */
    kindLabel: string;
    day: number;
    month: number;
    days: number;
    /** «3 de diciembre». */
    dateLabel: string;
    groupName: string | null;
    isNext: boolean;
}

export interface InicioHero {
    celebration: InicioCelebration;
    /** «Faltan 7 días». */
    countdownLabel: string;
    /** «Javier celebra su santo». */
    title: string;
    /** «El 3 de diciembre · Familia Martín». */
    dateGroupLine: string;
    /** «Y su cumpleaños, el 12 de diciembre (faltan 16 días)». */
    otherDateLine: string | null;
    href: { pathname: '/wishlist/[id]'; params: { id: string; name: string } };
}

/** Hasta cuántos días la otra fecha de la persona protagonista se considera «cercana». */
const OTHER_CLOSE_DAYS = 60;

/** «Faltan 7 días» / «Falta 1 día» / «Es hoy»: la píldora del hero. */
export function heroCountdownLabel(days: number): string {
    if (days <= 0) return 'Es hoy';
    if (days === 1) return 'Falta 1 día';
    return `Faltan ${days} días`;
}

/** Las fechas de todas tus personas, de la más cercana a la más lejana. */
export function buildInicioCelebrations(
    people: readonly PersonRow[],
    profiles: Record<string, PersonSource>,
    groups: readonly GroupRow[],
    today: Date,
): InicioCelebration[] {
    const filas: InicioCelebration[] = [];

    for (const person of people) {
        const profile = profiles[person.id] ?? {
            id: person.id,
            display_name: person.name,
            avatar_url: person.avatar ?? null,
        };
        const groupName =
            person.groupIds
                .map((id) => groups.find((grupo) => grupo.id === id)?.name)
                .find((name) => !!name) ?? null;

        for (const fecha of celebrationDates(profile, today)) {
            const kindLabel = celebrationKindLabel(fecha.kind === 'santo' ? 'name_day' : 'birthday');

            filas.push({
                id: `${person.id}:${fecha.kind}`,
                honoreeId: person.id,
                name: person.name,
                avatar: person.avatar ?? person.name.charAt(0).toUpperCase(),
                kind: fecha.kind,
                kindLabel,
                day: fecha.day,
                month: fecha.month,
                days: fecha.days,
                dateLabel: celebrationDateLabel(fecha.day, fecha.month),
                groupName: groupName ?? null,
                isNext: false,
            });
        }
    }

    return filas
        .sort((a, b) => {
            if (a.days !== b.days) return a.days - b.days;
            if (a.kind !== b.kind) return a.kind === 'santo' ? -1 : 1;
            return a.name.localeCompare(b.name, 'es');
        })
        .map((fila, indice) => ({ ...fila, isNext: indice === 0 }));
}

/** El hero de «Próxima celebración», o `null` si tus personas no tienen fechas (se esconde). */
export function buildInicioHero(
    celebrations: readonly InicioCelebration[],
    profiles: Record<string, PersonSource>,
    today: Date,
): InicioHero | null {
    const [hero] = celebrations;
    if (!hero) return null;

    const profile = profiles[hero.honoreeId];
    const otra = celebrationDates(profile, today).find((fecha) => fecha.kind !== hero.kind);
    const otherDateLine =
        otra && otra.days <= OTHER_CLOSE_DAYS
            ? `Y su ${otra.kind === 'santo' ? 'santo' : 'cumpleaños'}, el ${celebrationDateLabel(otra.day, otra.month)} (${celebrationCountdownLabel(otra.days)})`
            : null;

    return {
        celebration: hero,
        countdownLabel: heroCountdownLabel(hero.days),
        title: `${hero.name} celebra su ${hero.kind === 'santo' ? 'santo' : 'cumpleaños'}`,
        dateGroupLine: `El ${hero.dateLabel}${hero.groupName ? ` · ${hero.groupName}` : ''}`,
        otherDateLine,
        href: { pathname: '/wishlist/[id]', params: { id: hero.honoreeId, name: hero.name } },
    };
}

/** «Más adelante» (escritorio): las dos siguientes de otras personas, sin repetir al del hero. */
export function buildLaterCelebrations(celebrations: readonly InicioCelebration[]): InicioCelebration[] {
    const [hero] = celebrations;
    if (!hero) return [];

    return celebrations.filter((fila) => fila.honoreeId !== hero.honoreeId).slice(0, 2);
}

/** «Onomástica · 5 de enero» / «Cumpleaños · 14 de marzo». */
export function laterDateLine(celebration: InicioCelebration): string {
    return `${celebration.kind === 'santo' ? 'Onomástica' : 'Cumpleaños'} · ${celebration.dateLabel}`;
}

export interface InicioOwnProfile {
    displayName: string;
    avatar: string | null;
    birthDate: string | null;
    nameDay: string | null;
    shirtSize: string | null;
    pantsSize: string | null;
    shoeSize: string | null;
}

export interface InicioWish {
    id: string;
    title: string;
    category: WishCategory;
    priority?: 'low' | 'medium' | 'high';
    price: number | null;
    currency: string | null;
    receivedAt?: string | null;
    notes?: string | null;
    links?: string[];
    createdAt?: string;
}

/** Lo pendiente: `received_at` vacío. Lo recibido no cuenta ni se enseña en Inicio (T9). */
export function pendingInicioWishes<T extends InicioWish>(wishes: readonly T[]): T[] {
    return wishes.filter((wish) => !wish.receivedAt);
}

/** «5 deseos» / «1 deseo»: la píldora de «Tu lista de deseos». */
export function wishCountLabel(count: number): string {
    return count === 1 ? '1 deseo' : `${count} deseos`;
}

/** Las dos miniaturas de la lista: dos deseos pendientes, nunca más. */
export function wishThumbnails<T extends InicioWish>(wishes: readonly T[]): T[] {
    return pendingInicioWishes(wishes).slice(0, 2);
}

export interface SizeReminder {
    kind: 'clothes' | 'shoes';
    title: string;
    body: string;
    fieldLabel: string;
    wish: InicioWish;
}

function hasText(value: string | null | undefined): boolean {
    return typeof value === 'string' && value.trim() !== '';
}

/**
 * «¿Añadimos tu talla?»: sólo con deseos pendientes de ropa o calzado y sin la talla que toca en el
 * perfil (S26; artboard 06, nota 3). El calzado manda si hay de los dos.
 */
export function buildSizeReminder(
    profile: InicioOwnProfile,
    wishes: readonly InicioWish[],
): SizeReminder | null {
    const pendientes = pendingInicioWishes(wishes);
    const deCalzado = pendientes.find((wish) => wish.category === 'shoes');
    const deRopa = pendientes.find((wish) => wish.category === 'clothes');

    const faltaCalzado = !!deCalzado && !hasText(profile.shoeSize);
    const faltaRopa = !!deRopa && (!hasText(profile.shirtSize) || !hasText(profile.pantsSize));

    if (faltaCalzado && deCalzado) {
        return {
            kind: 'shoes',
            title: '¿Añadimos tu talla?',
            body: `Así quien te regale «${deCalzado.title}» acertará.`,
            fieldLabel: 'Talla de calzado',
            wish: deCalzado,
        };
    }

    if (faltaRopa && deRopa) {
        return {
            kind: 'clothes',
            title: '¿Añadimos tu talla?',
            body: `Así quien te regale «${deRopa.title}» acertará.`,
            fieldLabel: 'Talla de camiseta',
            wish: deRopa,
        };
    }

    return null;
}

/** «Te falta tu cumpleaños»: sin fecha en el perfil y sin un «Ahora no» guardado. */
export function birthdayReminderVisible(
    profile: InicioOwnProfile,
    dismissed: ReminderState,
): boolean {
    return !hasText(profile.birthDate) && !dismissed.birthday;
}

/** «N participantes» / «1 participante». */
export function participantsLabel(count: number): string {
    return `${count} ${count === 1 ? 'participante' : 'participantes'}`;
}

export type InicioReminderKind = 'birthday' | 'size';

export interface ReminderState {
    birthday: boolean;
    size: boolean;
}

export const INICIO_REMINDER_STORAGE_KEY = 'murodeseos.inicio.reminders';

/** Lo único que se necesita de `localStorage`; así las pruebas no necesitan navegador. */
export interface ReminderStore {
    getItem(key: string): string | null;
    setItem?(key: string, value: string): void;
}

const NADA_DESCARTADO: ReminderState = { birthday: false, size: false };

function leerMapa(store: ReminderStore | null | undefined): Record<string, Record<string, boolean>> {
    if (!store) return {};

    try {
        const raw = store.getItem(INICIO_REMINDER_STORAGE_KEY);
        if (!raw) return {};
        const parsed: unknown = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? (parsed as Record<string, Record<string, boolean>>)
            : {};
    } catch {
        return {};
    }
}

/** Qué recordatorios ha descartado esta cuenta en este dispositivo (S26). */
export function readDismissedReminders(
    store: ReminderStore | null | undefined,
    userId: string,
): ReminderState {
    const mio = leerMapa(store)[userId];

    if (!mio || typeof mio !== 'object') return NADA_DESCARTADO;

    return { birthday: mio.birthday === true, size: mio.size === true };
}

/** Guarda un «Ahora no» sin lanzar: un almacén prohibido no puede impedir usar Inicio. */
export function writeDismissedReminder(
    store: ReminderStore | null | undefined,
    userId: string,
    kind: InicioReminderKind,
): boolean {
    if (!store?.setItem) return false;

    try {
        const mapa = leerMapa(store);
        const actual = mapa[userId] && typeof mapa[userId] === 'object' ? mapa[userId] : {};
        mapa[userId] = { ...actual, [kind]: true };
        store.setItem(INICIO_REMINDER_STORAGE_KEY, JSON.stringify(mapa));
        return true;
    } catch {
        return false;
    }
}

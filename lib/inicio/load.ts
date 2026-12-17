/**
 * La carga de Inicio (T10a · S4, S7, S26).
 *
 * Reusa `loadPersonas` (personas, grupos y perfiles) y pide lo propio: tu perfil (saludo,
 * cumpleaños y tallas para los recordatorios) y tus deseos. Las celebraciones salen de las fechas
 * de los perfiles de tus personas con `lib/inicio/model.ts` —decisión anotada en el Log: una
 * cuenta nueva no tiene avisos todavía y así su Inicio también enseña la próxima celebración—.
 *
 * En escritorio, «Lo que le gustaría a X» lee los deseos visibles de la persona protagonista con
 * una consulta más (la RLS decide qué llega). Es de sólo lectura: no se reserva desde aquí.
 */

import { supabase } from '@/lib/supabase';
import { loadPersonas, type PersonasData } from '@/lib/people/load';
import { toCurrencyCode, toPriceNumber } from '@/lib/format-price';
import { categoryMeta } from '@/lib/wishlist/category';
import {
    buildInicioCelebrations,
    buildInicioHero,
    pendingInicioWishes,
    type InicioOwnProfile,
    type InicioWish,
} from './model';

export interface InicioData {
    profile: InicioOwnProfile;
    personas: PersonasData;
    wishes: InicioWish[];
    /** Los deseos visibles de la persona protagonista para la columna central de escritorio. */
    personWishes: InicioWish[];
}

const PERFIL_VACIO: InicioOwnProfile = {
    displayName: '',
    avatar: null,
    birthDate: null,
    nameDay: null,
    shirtSize: null,
    pantsSize: null,
    shoeSize: null,
};

const CAMPOS_DESEO =
    'id, title, category, priority, price_numeric, currency, received_at, notes, links, created_at';

type WishRow = Record<string, unknown>;

function mapWish(row: WishRow): InicioWish {
    const prioridad = row.priority;
    const priority =
        prioridad === 'low' || prioridad === 'medium' || prioridad === 'high' ? prioridad : undefined;

    return {
        id: String(row.id ?? ''),
        title: String(row.title ?? ''),
        category: categoryMeta(typeof row.category === 'string' ? row.category : null).key,
        priority,
        price: toPriceNumber(row.price_numeric),
        currency: toCurrencyCode(row.currency),
        receivedAt: typeof row.received_at === 'string' ? row.received_at : null,
        notes: typeof row.notes === 'string' ? row.notes : null,
        links: Array.isArray(row.links) ? (row.links as string[]) : [],
        createdAt: typeof row.created_at === 'string' ? row.created_at : undefined,
    };
}

export async function loadInicioData(userId: string, now: Date = new Date()): Promise<InicioData> {
    const [personas, profileResult, wishesResult] = await Promise.all([
        loadPersonas(userId),
        supabase
            .from('profiles')
            .select('display_name, avatar_url, birth_date, name_day, shirt_size, pants_size, shoe_size')
            .eq('id', userId)
            .maybeSingle(),
        supabase
            .from('wishlist_items')
            .select(CAMPOS_DESEO)
            .eq('user_id', userId)
            .order('title', { ascending: true }),
    ]);

    if (profileResult?.error) console.error('Error fetching own profile for Inicio:', profileResult.error);
    if (wishesResult?.error) console.error('Error fetching wishes for Inicio:', wishesResult.error);

    const fila = (profileResult?.data ?? null) as Record<string, unknown> | null;
    const profile: InicioOwnProfile = fila
        ? {
              displayName: typeof fila.display_name === 'string' ? fila.display_name.trim() : '',
              avatar: typeof fila.avatar_url === 'string' ? fila.avatar_url : null,
              birthDate: typeof fila.birth_date === 'string' ? fila.birth_date : null,
              nameDay: typeof fila.name_day === 'string' ? fila.name_day : null,
              shirtSize: typeof fila.shirt_size === 'string' ? fila.shirt_size : null,
              pantsSize: typeof fila.pants_size === 'string' ? fila.pants_size : null,
              shoeSize: typeof fila.shoe_size === 'string' ? fila.shoe_size : null,
          }
        : PERFIL_VACIO;

    const wishes = ((wishesResult?.data ?? []) as WishRow[]).map(mapWish);

    const celebrations = buildInicioCelebrations(personas.people, personas.profiles, personas.groups, now);
    const hero = buildInicioHero(celebrations, personas.profiles, now);

    let personWishes: InicioWish[] = [];
    if (hero) {
        try {
            const { data, error } = await supabase
                .from('wishlist_items')
                .select(CAMPOS_DESEO)
                .eq('user_id', hero.celebration.honoreeId)
                .order('title', { ascending: true });

            if (error) console.error('Error fetching person wishes for Inicio:', error);
            else personWishes = pendingInicioWishes(((data ?? []) as WishRow[]).map(mapWish));
        } catch (error) {
            console.error('Error fetching person wishes for Inicio:', error);
        }
    }

    return { profile, personas, wishes, personWishes };
}

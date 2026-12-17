import { describe, expect, it } from 'vitest';
import type { GroupRow } from '@/lib/people/load';
import type { PersonRow, PersonSource } from '@/lib/people/personas';
import {
    INICIO_REMINDER_STORAGE_KEY,
    birthdayReminderVisible,
    buildInicioCelebrations,
    buildInicioHero,
    buildLaterCelebrations,
    buildSizeReminder,
    heroCountdownLabel,
    laterDateLine,
    participantsLabel,
    pendingInicioWishes,
    readDismissedReminders,
    wishCountLabel,
    wishThumbnails,
    writeDismissedReminder,
    type InicioOwnProfile,
    type InicioWish,
} from '@/lib/inicio/model';

/**
 * El modelo de Inicio (02 · T10a · S4, S26): lo que se puede probar sin render.
 *
 * Las fechas se fijan contra un «hoy» explícito (26 de noviembre de 2026) para que «Faltan 7 días»
 * y «faltan 16 días» sean literales y no dependan del calendario de la máquina.
 */

const HOY = new Date(2026, 10, 26);

const PERFIL: InicioOwnProfile = {
    displayName: 'Lucía',
    avatar: '🌻',
    birthDate: '1990-03-14',
    nameDay: '2000-12-13',
    shirtSize: 'L',
    pantsSize: '42',
    shoeSize: '39',
};

const GRUPOS: GroupRow[] = [
    {
        id: 'g1',
        name: 'Familia Martín',
        icon: '🎸',
        memberCount: 6,
        isAdmin: true,
        adminCount: 1,
        memberIds: ['yo', 'javier', 'carmen', 'pablo'],
    },
];

const PERSONAS: PersonRow[] = [
    { id: 'javier', name: 'Javier', avatar: '🎸', wishCount: 4, groupIds: ['g1'] },
    { id: 'carmen', name: 'Carmen', avatar: '👵', wishCount: 2, groupIds: ['g1'] },
    { id: 'pablo', name: 'Pablo', avatar: '🚲', wishCount: 1, groupIds: ['g1'] },
];

const PERFILES: Record<string, PersonSource> = {
    javier: { id: 'javier', display_name: 'Javier', avatar_url: '🎸', name_day: '2000-12-03', birth_date: '1990-12-12' },
    carmen: { id: 'carmen', display_name: 'Carmen', avatar_url: '👵', name_day: '2000-07-16', birth_date: '1990-03-14' },
    pablo: { id: 'pablo', display_name: 'Pablo', avatar_url: '🚲', name_day: '2000-01-05', birth_date: null },
};

function deseo(extra: Partial<InicioWish> = {}): InicioWish {
    return {
        id: 'w1',
        title: 'Auriculares inalámbricos Sony WH-1000XM5',
        category: 'tech',
        price: 349,
        currency: 'EUR',
        receivedAt: null,
        ...extra,
    };
}

describe('Inicio · próxima celebración', () => {
    it('la más cercana es el santo de Javier con su cuenta y la otra fecha cercana', () => {
        const celebraciones = buildInicioCelebrations(PERSONAS, PERFILES, GRUPOS, HOY);
        const hero = buildInicioHero(celebraciones, PERFILES, HOY);

        expect(hero).not.toBeNull();
        expect(hero?.title).toBe('Javier celebra su santo');
        expect(hero?.countdownLabel).toBe('Faltan 7 días');
        expect(hero?.dateGroupLine).toBe('El 3 de diciembre · Familia Martín');
        expect(hero?.otherDateLine).toBe('Y su cumpleaños, el 12 de diciembre (faltan 16 días)');
        expect(hero?.href).toEqual({ pathname: '/wishlist/[id]', params: { id: 'javier', name: 'Javier' } });
    });

    it('«Más adelante» son las siguientes de otras personas, con su tipo y su fecha', () => {
        const celebraciones = buildInicioCelebrations(PERSONAS, PERFILES, GRUPOS, HOY);
        const masAdelante = buildLaterCelebrations(celebraciones);

        expect(masAdelante.map((fila) => fila.name)).toEqual(['Pablo', 'Carmen']);
        expect(laterDateLine(masAdelante[0])).toBe('Onomástica · 5 de enero');
        expect(laterDateLine(masAdelante[1])).toBe('Cumpleaños · 14 de marzo');
    });

    it('sin fechas en las personas no hay celebración ni hero', () => {
        const sinFechas: Record<string, PersonSource> = { javier: { id: 'javier', display_name: 'Javier' } };
        const celebraciones = buildInicioCelebrations([PERSONAS[0]], sinFechas, GRUPOS, HOY);

        expect(celebraciones).toEqual([]);
        expect(buildInicioHero(celebraciones, sinFechas, HOY)).toBeNull();
    });

    it('la cuenta de días se escribe con las palabras del artboard', () => {
        expect(heroCountdownLabel(7)).toBe('Faltan 7 días');
        expect(heroCountdownLabel(1)).toBe('Falta 1 día');
        expect(heroCountdownLabel(0)).toBe('Es hoy');
    });
});

describe('Inicio · tu lista de deseos', () => {
    it('la cuenta y las miniaturas excluyen lo recibido (T9) y no pasan de dos', () => {
        const deseos = [
            deseo({ id: 'w1' }),
            deseo({ id: 'w2', title: 'Taza de cerámica artesanal', category: 'home' }),
            deseo({ id: 'w3', title: 'Juego de mesa Catan', category: 'games' }),
            deseo({ id: 'w4', title: 'Un deseo recibido', receivedAt: '2026-11-20T10:00:00Z' }),
            deseo({ id: 'w5', title: 'Otro recibido', receivedAt: '2026-11-21T10:00:00Z' }),
        ];
        const pendientes = pendingInicioWishes(deseos);

        expect(pendientes.map((item) => item.id)).toEqual(['w1', 'w2', 'w3']);
        expect(wishCountLabel(pendientes.length)).toBe('3 deseos');
        expect(wishThumbnails(pendientes).map((item) => item.id)).toEqual(['w1', 'w2']);
        expect(wishCountLabel(1)).toBe('1 deseo');
    });
});

describe('Inicio · recordatorios', () => {
    it('el cumpleaños se recuerda sólo si falta la fecha y no se ha dicho «Ahora no»', () => {
        const sinFecha = { ...PERFIL, birthDate: null };

        expect(birthdayReminderVisible(sinFecha, { birthday: false, size: false })).toBe(true);
        expect(birthdayReminderVisible(sinFecha, { birthday: true, size: false })).toBe(false);
        expect(birthdayReminderVisible(PERFIL, { birthday: false, size: false })).toBe(false);
    });

    it('la talla se recuerda con deseos de ropa o calzado y sin talla (S26)', () => {
        const sinTallas = { ...PERFIL, shirtSize: null, pantsSize: null, shoeSize: null };
        const zapatillas = deseo({ id: 'z1', title: 'Zapatillas de running Asics Gel-Nimbus', category: 'shoes' });
        const camiseta = deseo({ id: 'c1', title: 'Jersey de lana', category: 'clothes' });

        const deCalzado = buildSizeReminder(sinTallas, [zapatillas]);
        expect(deCalzado?.fieldLabel).toBe('Talla de calzado');
        expect(deCalzado?.body).toContain(zapatillas.title);

        const deRopa = buildSizeReminder(sinTallas, [camiseta]);
        expect(deRopa?.fieldLabel).toBe('Talla de camiseta');

        // Con la talla puesta no hay recordatorio; ni con un deseo que no es de ropa o calzado.
        expect(buildSizeReminder(PERFIL, [zapatillas, camiseta])).toBeNull();
        expect(buildSizeReminder(sinTallas, [deseo({ category: 'tech' })])).toBeNull();
        // Lo recibido no pide talla.
        expect(buildSizeReminder(sinTallas, [{ ...zapatillas, receivedAt: '2026-11-20T10:00:00Z' }])).toBeNull();
    });

    it('«Ahora no» se guarda en el dispositivo, por cuenta y sin romper con basura o un almacén prohibido', () => {
        let guardado: Record<string, string> = {};
        const store = {
            getItem: (key: string) => guardado[key] ?? null,
            setItem: (key: string, value: string) => {
                guardado[key] = value;
            },
        };

        expect(readDismissedReminders(store, 'u1')).toEqual({ birthday: false, size: false });
        expect(writeDismissedReminder(store, 'u1', 'birthday')).toBe(true);
        expect(readDismissedReminders(store, 'u1')).toEqual({ birthday: true, size: false });
        expect(readDismissedReminders(store, 'u2')).toEqual({ birthday: false, size: false });

        expect(writeDismissedReminder(store, 'u1', 'size')).toBe(true);
        expect(readDismissedReminders(store, 'u1')).toEqual({ birthday: true, size: true });

        const roto = { getItem: () => 'no es json', setItem: () => {} };
        expect(readDismissedReminders(roto, 'u1')).toEqual({ birthday: false, size: false });

        const prohibido = {
            getItem: () => {
                throw new Error('privado');
            },
            setItem: () => {
                throw new Error('privado');
            },
        };
        expect(readDismissedReminders(prohibido, 'u1')).toEqual({ birthday: false, size: false });
        expect(writeDismissedReminder(prohibido, 'u1', 'size')).toBe(false);

        // La clave real del dispositivo lleva el prefijo de la app.
        expect(INICIO_REMINDER_STORAGE_KEY).toMatch(/^murodeseos\./);
    });

    it('las palabras de participantes y de la lista', () => {
        expect(participantsLabel(6)).toBe('6 participantes');
        expect(participantsLabel(1)).toBe('1 participante');
    });
});

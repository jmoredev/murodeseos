import { describe, expect, it } from 'vitest';
import { NEXT_CELEBRATION_LABEL, buildGroupPage } from '@/lib/groups/group-page';
import { DEMO_GROUP, DEMO_GROUP_MEMBERS } from '@/lib/tour/demo-data';

/**
 * El modelo de la ficha de grupo (artboard 04 · T7a · S4, S7, S18).
 *
 * Se prueba sin render porque lo que el tramo promete es **texto y orden**: qué palabras lleva cada
 * fila, cuántos deseos se ven, qué celebración es «la próxima» y quién puede salir del grupo. Las
 * palabras están copiadas del artboard (`design/rediseno-muro/04-ficha-grupo.html`) y son literales:
 * «6 participantes · Tú lo administras», «Tú · Administras el grupo», «Mi lista», «Ver mi lista»,
 * «Su santo · 3 de diciembre», «Cumpleaños · 9 de enero», «Sin fechas todavía», «Javier · Su santo»,
 * «Faltan 7 días».
 *
 * Las decisiones del propietario para T7b (L56) están fijadas aquí: las **tres** celebraciones más
 * cercanas de los demás **sin límite de días** (el artboard dibuja una a 16 días y otra a 44),
 * «Su santo» **siempre** —nunca «Onomástica»—, tu fila sin administrar dice **«Tú» a secas** y tus
 * fechas no entran nunca en la lista.
 *
 * El «hoy» es el del artboard (26 de noviembre de 2026), para que las cuentas de días sean las que
 * el diseño dibuja.
 */

const HOY = new Date(2026, 10, 26); // 26 de noviembre de 2026.

const GRUPO = { id: 'K7P2QX', name: 'Familia Martín', icon: '🎸' };
const YO = { id: 'yo', display_name: 'Lucía', avatar_url: '🌻' };

/** Las seis personas del artboard, con las fechas que dibuja cada fila. */
const MIEMBROS = [
    {
        user_id: 'yo',
        role: 'admin',
        profiles: { display_name: 'Lucía', avatar_url: '🌻', name_day: null, birth_date: null },
    },
    {
        user_id: 'javier',
        role: 'member',
        profiles: { display_name: 'Javier', avatar_url: '🎸', name_day: '2000-12-03', birth_date: '1990-12-12' },
    },
    {
        user_id: 'carmen',
        role: 'member',
        profiles: { display_name: 'Carmen', avatar_url: '👵', name_day: '2000-07-16', birth_date: null },
    },
    {
        user_id: 'pablo',
        role: 'member',
        profiles: { display_name: 'Pablo', avatar_url: '🚲', name_day: null, birth_date: '1990-01-09' },
    },
    {
        user_id: 'marta',
        role: 'member',
        profiles: { display_name: 'Marta', avatar_url: '📚', name_day: null, birth_date: '1990-02-03' },
    },
    {
        user_id: 'andres',
        role: 'member',
        profiles: { display_name: 'Andrés', avatar_url: '⚽', name_day: null, birth_date: null },
    },
];

/** Los deseos que puedes ver de cada uno; los tuyos también, que en escritorio se cuentan. */
const DESEOS = { yo: 5, javier: 4, carmen: 3, pablo: 2, marta: 6, andres: 1 };

function ficha(extra: Record<string, unknown> = {}) {
    return buildGroupPage({
        group: GRUPO,
        viewer: YO,
        members: MIEMBROS,
        aliases: { carmen: 'Abuela Carmen' },
        wishCounts: DESEOS,
        today: HOY,
        ...extra,
    });
}

function fila(datos: ReturnType<typeof ficha>, id: string) {
    const encontrada = datos.participants.find((persona) => persona.id === id);

    if (!encontrada) throw new Error(`No hay fila para ${id}`);

    return encontrada;
}

describe('la cabecera de la ficha (04 · P1, D) ', () => {
    it('dice cuántos sois y que administras tú: «6 participantes · Tú lo administras»', () => {
        expect(ficha().metaLine).toBe('6 participantes · Tú lo administras');
        expect(ficha().participantsLine).toBe('6 personas');
    });

    it('quien no administra no ve el aviso de administración: «6 participantes»', () => {
        const miembro = ficha({
            members: MIEMBROS.map((persona) =>
                persona.user_id === 'yo' ? { ...persona, role: 'member' } : persona,
            ),
        });

        expect(miembro.metaLine).toBe('6 participantes');
        expect(miembro.isAdmin).toBe(false);
    });

    it('con una sola persona la palabra va en singular', () => {
        const solo = ficha({ members: [MIEMBROS[0]], wishCounts: { yo: 5 } });

        expect(solo.metaLine).toBe('1 participante · Tú lo administras');
        expect(solo.participantsLine).toBe('1 persona');
    });
});

describe('las filas de los participantes (04 · P1, D)', () => {
    it('sales tú primero y después cada uno en el orden en que llegó', () => {
        expect(ficha().participants.map((persona) => persona.id)).toEqual([
            'yo',
            'javier',
            'carmen',
            'pablo',
            'marta',
            'andres',
        ]);
        expect(ficha().memberCount).toBe(6);
    });

    it('tu fila es la del artboard: «Tú · Administras el grupo» y «Mi lista»', () => {
        const yo = fila(ficha(), 'yo');

        expect(yo.isYou).toBe(true);
        expect(yo.name).toBe('Lucía');
        expect(yo.avatar).toBe('🌻');
        expect(yo.role).toBe('admin');
        expect(yo.subline).toBe('Tú · Administras el grupo');
        // En el móvil tu fila lleva el enlace a tu lista donde las demás llevan la cuenta…
        expect(yo.mobileCountLine).toBe('Mi lista');
        // …y en escritorio, la cuenta de tus deseos y la acción «Ver mi lista».
        expect(yo.wishCount).toBe(5);
        expect(yo.wishCountLine).toBe('5 deseos');
        expect(yo.openListAction).toBe('Ver mi lista');
    });

    it('si no administras, tu fila lo dice sin el aviso de administración', () => {
        const yo = fila(
            ficha({
                members: MIEMBROS.map((persona) =>
                    persona.user_id === 'yo' ? { ...persona, role: 'member' } : persona,
                ),
            }),
            'yo',
        );

        expect(yo.role).toBe('member');
        // L56: ««Tú» a secas». El artboard sólo dibuja la fila de quien administra; el caso del
        // miembro no inventa una frase que el diseño no tiene.
        expect(yo.subline).toBe('Tú');
    });

    it('las demás llevan su cuenta de deseos y «Ver su lista»', () => {
        const javier = fila(ficha(), 'javier');

        expect(javier.isYou).toBe(false);
        expect(javier.name).toBe('Javier');
        expect(javier.wishCount).toBe(4);
        expect(javier.wishCountLine).toBe('4 deseos');
        expect(javier.mobileCountLine).toBe('4 deseos');
        expect(javier.openListAction).toBe('Ver su lista');
    });

    it('la fecha se dice como el artboard: «Su santo · 3 de diciembre» y «Cumpleaños · 9 de enero»', () => {
        expect(fila(ficha(), 'javier').dateLine).toBe('Su santo · 3 de diciembre');
        expect(fila(ficha(), 'javier').subline).toBe('Su santo · 3 de diciembre');
        expect(fila(ficha(), 'pablo').dateLine).toBe('Cumpleaños · 9 de enero');
    });

    it('con alias manda el alias y el nombre real queda detrás, como en «Personas»', () => {
        const carmen = fila(ficha(), 'carmen');

        expect(carmen.name).toBe('Abuela Carmen');
        expect(carmen.realName).toBe('Carmen');
        // La fecha de Carmen (16 de julio) es la misma que la de Javier: el artboard la llama
        // «Onomástica»; el modelo no puede distinguirlas (una sola columna, `name_day`).
        expect(carmen.dateLine).toBe('Su santo · 16 de julio');
    });

    it('sin fechas lo dice: «Sin fechas todavía»', () => {
        expect(fila(ficha(), 'andres').dateLine).toBe('Sin fechas todavía');
    });

    it('sin deseos visibles: «Sin deseos todavía», nunca un cero', () => {
        const datos = ficha({ wishCounts: {} });

        expect(fila(datos, 'javier').wishCount).toBe(0);
        expect(fila(datos, 'javier').wishCountLine).toBe('Sin deseos todavía');
        expect(fila(datos, 'javier').mobileCountLine).toBe('Sin deseos todavía');
    });

    it('el alias no se aplica a tu propia fila: el nombre es el tuyo', () => {
        const datos = ficha({ aliases: { yo: 'Yo mismo', carmen: 'Abuela Carmen' } });

        expect(fila(datos, 'yo').name).toBe('Lucía');
        expect(fila(datos, 'yo').realName).toBeUndefined();
    });

    it('un grupo donde sólo estás tú es una ficha, no un vacío', () => {
        const solo = ficha({ members: [MIEMBROS[0]], wishCounts: { yo: 5 }, aliases: {} });

        expect(solo.participants.map((persona) => persona.id)).toEqual(['yo']);
        expect(solo.memberCount).toBe(1);
        expect(solo.adminCount).toBe(1);
        expect(solo.celebrations).toEqual([]);
    });
});

describe('«Próximas celebraciones» (04 · P1, D)', () => {
    it('son las tres más cercanas de los demás, sin límite de días (L56)', () => {
        // El artboard entero, y las tres filas que dibuja su columna de escritorio: 7, 16 y 44 días.
        // Ninguna ventana las recorta: lo que decide es la cercanía y el tope de tres.
        const datos = ficha();

        expect(NEXT_CELEBRATION_LABEL).toBe('La próxima');
        expect(datos.celebrations.map((celebracion) => celebracion.title)).toEqual([
            'Javier · Su santo',
            'Javier · Su cumpleaños',
            'Pablo · Su cumpleaños',
        ]);
        expect(datos.celebrations.map((celebracion) => celebracion.dateLine)).toEqual([
            '3 de diciembre',
            '12 de diciembre',
            '9 de enero',
        ]);
        expect(datos.celebrations.map((celebracion) => celebracion.daysLine)).toEqual([
            'Faltan 7 días',
            'Faltan 16 días',
            'Faltan 44 días',
        ]);
        expect(datos.celebrations.map((celebracion) => celebracion.isNext)).toEqual([true, false, false]);
    });

    it('la primera lleva «La próxima», su día y los días que faltan', () => {
        const [primera] = ficha().celebrations;

        expect(primera).toEqual({
            id: 'javier-santo',
            participantId: 'javier',
            name: 'Javier',
            label: 'Su santo',
            title: 'Javier · Su santo',
            dateLine: '3 de diciembre',
            days: 7,
            daysLine: 'Faltan 7 días',
            isNext: true,
        });
    });

    it('nunca son más de tres', () => {
        const datos = ficha({
            members: [
                MIEMBROS[0],
                { user_id: 'a', role: 'member', profiles: { display_name: 'Ana', name_day: '2000-11-27' } },
                { user_id: 'b', role: 'member', profiles: { display_name: 'Bea', name_day: '2000-11-28' } },
                { user_id: 'c', role: 'member', profiles: { display_name: 'Celia', name_day: '2000-11-29' } },
                { user_id: 'd', role: 'member', profiles: { display_name: 'Dani', name_day: '2000-11-30' } },
            ],
            aliases: {},
        });

        expect(datos.celebrations).toHaveLength(3);
        expect(datos.celebrations.map((celebracion) => celebracion.name)).toEqual(['Ana', 'Bea', 'Celia']);
        expect(datos.celebrations.map((celebracion) => celebracion.daysLine)).toEqual([
            'Falta 1 día',
            'Faltan 2 días',
            'Faltan 3 días',
        ]);
    });

    it('una fecha muy lejana entra si está entre las tres más cercanas', () => {
        // El santo de Carmen cae a 232 días y aun así es la segunda de tres: la lista no miente
        // diciendo que no hay celebraciones cuando sí las hay.
        const datos = ficha({ members: [MIEMBROS[0], MIEMBROS[1], MIEMBROS[2]], aliases: {} });

        expect(datos.celebrations.map((celebracion) => celebracion.title)).toEqual([
            'Javier · Su santo',
            'Javier · Su cumpleaños',
            'Carmen · Su santo',
        ]);
        expect(datos.celebrations.map((celebracion) => celebracion.daysLine)).toEqual([
            'Faltan 7 días',
            'Faltan 16 días',
            'Faltan 232 días',
        ]);
    });

    it('la palabra del santo es siempre «Su santo», nunca «Onomástica» (L56)', () => {
        // El artboard escribe «Onomástica» en la fila de Carmen y «Su santo» en la de Javier, pero
        // las dos salen de la misma columna (`name_day`): la app dice «Su santo» siempre, en la
        // fila y en la lista.
        const datos = ficha({
            members: [
                MIEMBROS[0],
                { user_id: 'carmen', role: 'member', profiles: { display_name: 'Carmen', name_day: '2000-12-03' } },
            ],
            aliases: {},
        });

        expect(fila(datos, 'carmen').dateLine).toBe('Su santo · 3 de diciembre');
        expect(datos.celebrations.map((celebracion) => celebracion.label)).toEqual(['Su santo']);
        expect(JSON.stringify(datos)).not.toContain('Onomástica');
    });

    it('la fila dice la fecha más cercana de esa persona, sea santo o cumpleaños', () => {
        // La palabra del santo es siempre «Su santo»; lo que cambia es **cuál** de las dos fechas se
        // enseña en la fila: la que llega antes, como en «Personas» (S17).
        const datos = ficha({
            members: [
                MIEMBROS[0],
                {
                    user_id: 'marta',
                    role: 'member',
                    profiles: { display_name: 'Marta', name_day: '2000-12-20', birth_date: '1990-12-01' },
                },
            ],
            aliases: {},
        });

        expect(fila(datos, 'marta').dateLine).toBe('Cumpleaños · 1 de diciembre');
        expect(datos.celebrations.map((celebracion) => celebracion.label)).toEqual(['Su cumpleaños', 'Su santo']);
    });

    it('se ordenan por cercanía, con «La próxima» sólo en la primera', () => {
        const datos = ficha({
            members: [
                MIEMBROS[0],
                { user_id: 'marta', role: 'member', profiles: { display_name: 'Marta', birth_date: '1990-12-11' } },
                { user_id: 'javier', role: 'member', profiles: { display_name: 'Javier', name_day: '2000-12-03' } },
                { user_id: 'pablo', role: 'member', profiles: { display_name: 'Pablo', birth_date: '1990-12-02' } },
            ],
            aliases: {},
        });

        expect(datos.celebrations.map((celebracion) => celebracion.title)).toEqual([
            'Pablo · Su cumpleaños',
            'Javier · Su santo',
            'Marta · Su cumpleaños',
        ]);
        expect(datos.celebrations.map((celebracion) => celebracion.daysLine)).toEqual([
            'Faltan 6 días',
            'Faltan 7 días',
            'Faltan 15 días',
        ]);
        expect(datos.celebrations).toHaveLength(3);
        expect(datos.celebrations.map((celebracion) => celebracion.isNext)).toEqual([true, false, false]);
    });

    it('con dos fechas el mismo día, la del santo va delante', () => {
        const datos = ficha({
            members: [
                MIEMBROS[0],
                {
                    user_id: 'marta',
                    role: 'member',
                    profiles: { display_name: 'Marta', name_day: '2000-12-03', birth_date: '1990-12-03' },
                },
            ],
            aliases: {},
        });

        expect(datos.celebrations.map((celebracion) => celebracion.label)).toEqual([
            'Su santo',
            'Su cumpleaños',
        ]);
    });

    it('hoy es hoy y mañana falta uno', () => {
        const datos = ficha({
            members: [
                MIEMBROS[0],
                { user_id: 'marta', role: 'member', profiles: { display_name: 'Marta', name_day: '2000-11-26' } },
                { user_id: 'pablo', role: 'member', profiles: { display_name: 'Pablo', name_day: '2000-11-27' } },
            ],
            aliases: {},
        });

        expect(datos.celebrations.map((celebracion) => celebracion.daysLine)).toEqual(['Es hoy', 'Falta 1 día']);
    });

    it('tu propia fecha no entra en la lista: son las de los demás', () => {
        // Tu santo es el más cercano de todos (5 días) y aun así no sale: la lista es de los demás,
        // y no se rellena con las tuyas cuando hay hueco (L56).
        const datos = ficha({
            members: [
                { ...MIEMBROS[0], profiles: { ...MIEMBROS[0].profiles, name_day: '2000-12-01' } },
                MIEMBROS[1],
            ],
            aliases: {},
        });

        expect(datos.celebrations.map((celebracion) => celebracion.title)).toEqual([
            'Javier · Su santo',
            'Javier · Su cumpleaños',
        ]);
        expect(datos.celebrations.every((celebracion) => celebracion.participantId !== 'yo')).toBe(true);
    });

    it('con alias, la celebración se lee con el nombre que ves', () => {
        const datos = ficha({
            members: [MIEMBROS[0], MIEMBROS[2]],
            aliases: { carmen: 'Abuela Carmen' },
        });

        expect(datos.celebrations.map((celebracion) => celebracion.title)).toEqual(['Abuela Carmen · Su santo']);

        const conFecha = ficha({
            members: [
                MIEMBROS[0],
                { user_id: 'carmen', role: 'member', profiles: { display_name: 'Carmen', name_day: '2000-12-03' } },
            ],
            aliases: { carmen: 'Abuela Carmen' },
        });

        expect(conFecha.celebrations.map((celebracion) => celebracion.title)).toEqual(['Abuela Carmen · Su santo']);
    });
});

describe('los permisos de T7d (S18)', () => {
    it('un solo administrador no puede salir del grupo', () => {
        const datos = ficha();

        expect(datos.isAdmin).toBe(true);
        expect(datos.adminCount).toBe(1);
        expect(datos.canLeave).toBe(false);
    });

    it('con otro administrador, ya puede salir', () => {
        const datos = ficha({
            members: MIEMBROS.map((persona) =>
                persona.user_id === 'javier' ? { ...persona, role: 'admin' } : persona,
            ),
        });

        expect(datos.adminCount).toBe(2);
        expect(datos.canLeave).toBe(true);
    });

    it('quien no administra puede salir siempre', () => {
        const datos = ficha({
            members: MIEMBROS.map((persona) =>
                persona.user_id === 'yo' ? { ...persona, role: 'member' } : persona,
            ),
        });

        expect(datos.isAdmin).toBe(false);
        expect(datos.adminCount).toBe(0);
        expect(datos.canLeave).toBe(true);
    });
});

describe('los datos de ejemplo del tour (D5, S18)', () => {
    /**
     * El grupo de bienvenida no existe en la base de datos: llega tal cual de
     * `lib/tour/demo-data.ts` (miembros con su perfil incrustado) y no le falta la forma, sólo los
     * datos. Lo que este caso fija es que el modelo lo acepta y qué queda sin rellenar.
     */
    it('acepta el grupo de ejemplo y le pinta sus cuatro participantes', () => {
        const datos = buildGroupPage({
            group: DEMO_GROUP,
            viewer: { id: 'yo', display_name: 'Tú', avatar_url: '🙂' },
            members: DEMO_GROUP_MEMBERS,
            aliases: {},
            wishCounts: {},
            today: HOY,
        });

        expect(datos.id).toBe('tour-group');
        expect(datos.name).toBe('Bienvenida');
        expect(datos.icon).toBe('🎉');
        // `DEMO_GROUP.totalMemberCount` cuenta a quien mira: tú y los tres del ejemplo.
        expect(datos.memberCount).toBe(4);
        expect(datos.metaLine).toBe('4 participantes');
        expect(datos.participants.map((persona) => persona.name)).toEqual(['Tú', 'Marta', 'Javier', 'Lucía']);

        // Lo que los datos de ejemplo no traen: ni fechas ni deseos.
        expect(datos.participants.every((persona) => persona.dateLine === 'Sin fechas todavía')).toBe(true);
        expect(datos.participants.every((persona) => persona.wishCountLine === 'Sin deseos todavía')).toBe(true);
        expect(datos.celebrations).toEqual([]);

        // Javier es el administrador de los que vienen; tú no, así que no hay aviso de administrar.
        expect(datos.isAdmin).toBe(false);
        expect(datos.adminCount).toBe(1);
        expect(datos.canLeave).toBe(true);
    });
});

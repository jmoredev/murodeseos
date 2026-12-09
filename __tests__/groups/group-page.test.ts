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
        expect(yo.subline).toBe('Tú · Miembro del grupo');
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
    it('la primera es «La próxima», con el día y los días que faltan', () => {
        const [primera, ...resto] = ficha().celebrations;

        expect(NEXT_CELEBRATION_LABEL).toBe('La próxima');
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
        expect(resto).toEqual([]);
    });

    it('la ventana es la de «Personas»: 15 días dentro, 16 fuera', () => {
        // El artboard dibuja el cumpleaños de Javier a 16 días («Faltan 16 días»), pero la ventana
        // que decide qué es «una próxima celebración» es la misma que la de «Personas» (15 días, la
        // antelación por defecto de los avisos) y aquí no se cambia.
        const datos = ficha();

        expect(datos.celebrations.map((celebracion) => celebracion.title)).toEqual(['Javier · Su santo']);

        const justoEnLaVentana = ficha({
            members: [
                MIEMBROS[0],
                { user_id: 'marta', role: 'member', profiles: { display_name: 'Marta', birth_date: '1990-12-11' } },
            ],
            aliases: {},
        });

        expect(justoEnLaVentana.celebrations.map((celebracion) => celebracion.daysLine)).toEqual(['Faltan 15 días']);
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
        const datos = ficha({
            members: [
                { ...MIEMBROS[0], profiles: { ...MIEMBROS[0].profiles, name_day: '2000-12-01' } },
                MIEMBROS[1],
            ],
            aliases: {},
        });

        expect(datos.celebrations.map((celebracion) => celebracion.name)).toEqual(['Javier']);
    });

    it('con alias, la celebración se lee con el nombre que ves', () => {
        const datos = ficha({
            members: [MIEMBROS[0], MIEMBROS[2]],
            aliases: { carmen: 'Abuela Carmen' },
        });

        expect(datos.celebrations).toEqual([]);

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

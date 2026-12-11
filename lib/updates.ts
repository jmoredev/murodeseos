/**
 * Las novedades que el modal anuncia al abrir la app.
 *
 * **La identidad de una novedad es su `id`**, no la versión del producto: `release` es solo la
 * etiqueta que el usuario ve. El motivo está medido y documentado en
 * `odd/tasks/novedades-por-release.md`: hasta 2026-10-21 el modal comparaba contra
 * `package.json`, que quedó congelado en `1.4.0` mientras las publicaciones se hacen con
 * etiquetas de fecha, así que la condición era verdadera siempre y, después de cerrarlo una vez,
 * nadie volvía a ver nada.
 *
 * Regla de operación (también en `docs/DEVELOPMENT.md`): antes de etiquetar una publicación, si
 * el cambio se ve para el usuario, se agrega una entrada **arriba** con un `id` nuevo.
 */
export interface AppUpdate {
    /** Identidad estable de la entrada. Es lo que decide si hay algo nuevo que anunciar. */
    id: string;
    /** Etiqueta visible en el modal (`v2026.10.21`). No se sincroniza con ningún otro archivo. */
    release: string;
    date: string;
    changes: string[];
}

export const updates: AppUpdate[] = [
    {
        id: '2026-10-26-tour-completo',
        release: '2026.10.26',
        date: '2026-10-26',
        changes: [
            '🧭 El tour de bienvenida se lee de un vistazo: oscurece el resto de la pantalla, el cuadro tiene fondo propio y ninguna página obliga a desplazar el texto, que ahora va repartido en varias páginas',
            '👥 Y entra de verdad en el grupo de bienvenida y en la lista de una de sus personas, con un deseo ya reservado: ves cómo se consulta lo que quiere otra persona sin preguntárselo',
            '✏️ Tres correcciones al guion: lo que de verdad se ve dentro de un grupo, el botón de añadir y el de crear grupo, cada uno explicado donde está',
        ],
    },
    {
        id: '2026-10-25-tour',
        release: '2026.10.25',
        date: '2026-10-25',
        changes: [
            '🧭 Estreno del tour de bienvenida: la primera vez que entras, la app te va llevando por sus pantallas con la zona explicada resaltada y un cuadro que puedes pasar página a página. Puedes saltarlo cuando quieras y no vuelve a aparecer',
            '🎁 Mientras dura el tour verás un muro de deseos y un grupo de bienvenida de ejemplo, para que las pantallas no estén vacías: son solo para el recorrido y desaparecen al terminar, sin guardar nada en tu cuenta',
            '♿ El tour se maneja con teclado, se anuncia en lectores de pantalla y respeta la preferencia de movimiento reducido',
        ],
    },
    {
        id: '2026-10-24-alta-completa',
        release: '2026.10.24',
        date: '2026-10-24',
        changes: [
            '👕 El alta tiene dos pasos: primero quién eres y después tus tallas y estilo, para que te acierten el regalo. Si lo prefieres, lo completas más tarde desde «Mi perfil»',
            '🛒 Los enlaces de Amazon vuelven a traer el precio aunque la tienda ponga su muro',
        ],
    },
    {
        id: '2026-10-21-novedades',
        release: '2026.10.21',
        date: '2026-10-21',
        changes: [
            '🔗 Comparte un producto desde el móvil: al compartir un enlace desde el navegador o desde una app de compras, el deseo se abre con el título, la foto, el precio y la moneda ya leídos de la página',
            '💶 El precio guarda su moneda: cada deseo recuerda en qué moneda está (EUR, USD…) y se muestra con el símbolo que corresponde, elegible en el formulario',
            '🎂 Cumpleaños y onomástica: carga tus fechas en el perfil y la app te avisa, con la antelación que elijas para cada grupo',
            '🔔 Avisos a tu medida: cada grupo tiene sus propias preferencias de notificaciones',
            '🎁 Reservas privadas: cuando alguien reserva un deseo te llega el aviso, y el deseo reservado deja de figurar como disponible',
            '🔐 Recupera tu contraseña y cierra sesión desde el perfil',
            '📲 Instala la app: Muro de Deseos se instala en el móvil como una app y ya no arranca en negro',
            '🔗 Enlaces en tus deseos: campo opcional y enlaces en los que se puede hacer clic',
        ],
    },
    {
        id: '2026-05-12-accesibilidad',
        release: '1.4.0',
        date: '2026-05-12',
        changes: [
            '♿ Accesibilidad: foco visible en web, documento en español, enlace «saltar al contenido», modales usables con teclado y lectores de pantalla',
            '📋 Mis grupos: el contador de participantes coincide con el detalle del grupo',
            '🔔 Notificaciones: cada aviso es un control accesible con nombre descriptivo',
            '🎅 Amigo Invisible: diálogo de administración con roles ARIA y cierre con Escape',
        ],
    },
    {
        id: '2026-02-04-notificaciones',
        release: '1.3.0',
        date: '2026-02-04',
        changes: [
            '🔔 Sistema de Notificaciones: Recibe avisos en tiempo real sobre actividad en tus grupos',
            '🎅 Amigo Invisible: Nuevo sistema de sorteos y gestión de Secret Santa mejorado',
            '📱 Optimización Móvil: Rediseño completo del panel de notificaciones para móviles',
            '✅ Tests de Integración: Cobertura total para las nuevas funcionalidades de sorteos',
            '🛠️ Mejoras de UI: Pequeños ajustes visuales para una interfaz más pulida',
        ],
    },
    {
        id: '2026-01-16-privacidad-por-grupos',
        release: '1.2.0',
        date: '2026-01-16',
        changes: [
            '🔒 Privacidad por Grupos: Ahora puedes excluir deseos de grupos específicos',
            '🎨 Rediseño de Lista: Nueva interfaz más moderna y limpia para tus deseos',
            '📱 Navegación Adaptativa: Acceso rápido con botón flotante y menú inferior',
            '✏️ Gestión de Apodos: Cambia alias de miembros y grupos directamente en la tarjeta',
            '🚀 Estabilidad Pro: Mejoras masivas en la fiabilidad de la plataforma y tests E2E',
        ],
    },
    {
        id: '2025-12-29-perfil-e-imagenes',
        release: '1.1.0',
        date: '2025-12-29',
        changes: [
            '👤 Edición de perfil: Ahora puedes cambiar tu nombre y avatar',
            '🔖 Persistencia de pestañas: La aplicación recuerda en qué pestaña estabas',
            '📸 Imágenes en deseos: Sube fotos directamente desde tu dispositivo',
            '🔢 Ordenamiento avanzado: Clasifica tus deseos por prioridad o precio',
            '💶 Mejoras visuales: Mayor claridad en precios y símbolos de moneda',
            '🛠️ Mejoras de estabilidad y corrección de errores en pruebas E2E',
        ],
    },
    {
        id: '2025-12-11-lanzamiento',
        release: '1.0.0',
        date: '2025-12-11',
        changes: [
            '🎉 ¡Lanzamiento oficial de Muro de Deseos!',
            '👥 Crea grupos y comparte con amigos y familia',
            '✨ Asigna apodos personalizados a los miembros del grupo',
            '🎁 Gestiona tu lista de deseos privada',
            '🔄 Actualizaciones en tiempo real',
        ],
    },
];

/** Clave de `localStorage` donde el dispositivo recuerda la última entrada que vio. */
export const LAST_SEEN_UPDATE_ID_KEY = 'lastSeenUpdateId';

/**
 * La entrada más nueva, o `null` si la lista está vacía. Devuelve `null` y no `undefined` para
 * que el tipo no mienta: quien la consuma tiene que decidir qué hacer sin novedades.
 */
export function getLatestUpdate(): AppUpdate | null {
    return updates[0] ?? null;
}

/**
 * ¿Hay algo que anunciar? Sí cuando hay entrada y el dispositivo **no vio esa entrada**.
 *
 * `lastSeenId` se compara contra el `id` y nunca contra `release`: dos entradas pueden compartir
 * etiqueta y aun así ser novedades distintas.
 */
export function shouldAnnounceUpdate(latest: AppUpdate | null, lastSeenId: string | null): boolean {
    return latest !== null && latest.id !== lastSeenId;
}

/**
 * La entrada que este dispositivo ya vio, o `null`.
 *
 * Se lee en un solo sitio para que el modal y la fila sintética de Avisos (T8e) no puedan discrepar
 * sobre qué significa «visto». En el servidor no hay `localStorage` y la respuesta honesta es
 * «nada visto»: el cliente decide al hidratar, igual que hacía el modal leyéndolo a mano.
 */
export function readLastSeenUpdateId(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(LAST_SEEN_UPDATE_ID_KEY);
}

/**
 * Quién quiere enterarse de que una entrada acaba de marcarse vista.
 *
 * Existe por T8e: la fila «Novedades» de la pestaña de Avisos enseña la píldora «Nuevo» mientras la
 * entrada no se haya visto, y la ventana que la marca se cierra encima de la fila, sin desmontarla.
 * Sin este aviso la píldora seguiría ahí hasta cambiar de pestaña, que es mentir sobre el estado.
 */
const seenListeners = new Set<() => void>();

export function subscribeUpdateSeen(listener: () => void): () => void {
    seenListeners.add(listener);

    return () => {
        seenListeners.delete(listener);
    };
}

/**
 * Guarda la entrada como vista **y avisa a quien esté mirando** (`subscribeUpdateSeen`).
 *
 * Es exactamente lo que el modal hacía a mano (`setItem` con la misma clave y el mismo `id`); el
 * `id` es la identidad, nunca la versión (ver la cabecera de este archivo).
 */
export function markUpdateSeen(update: AppUpdate | null): void {
    if (!update || typeof localStorage === 'undefined') return;

    localStorage.setItem(LAST_SEEN_UPDATE_ID_KEY, update.id);
    for (const listener of [...seenListeners]) listener();
}

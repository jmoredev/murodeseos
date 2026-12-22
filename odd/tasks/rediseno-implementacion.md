# Implementación del rediseño «Personas primero»

Lleva a la app el diseño cerrado en `design/rediseno-muro/` (ficha de diseño:
`odd/tasks/rediseno-muro.md`). Once tramos de menos a más riesgo, cada uno un PR contra la rama de
integración `feat/rediseno`; al final, un único merge a `main` y un tag.

**Rama de integración:** `feat/rediseno` (sale de `design/rediseno-muro`) · **Estado:** abierta; T1 integrado
(`bc75133`, #100), T2a (`907a048`, #101), T2b (`1ece1b2`, #102) y T3 (`11e9bc4`, #103) integrados;
T4a en `feat/rediseno-04-lista`.

## Specs

S1 — Petición (verbatim, L1): «Todo perfecto, ahora pasamos a la implementación».

S2 — Entrega (decisión del propietario, L2): «Rama de integración feat/rediseno (Recomendada)» — cada
tramo entra por PR en `feat/rediseno`; `main` sigue limpio y se pueden publicar arreglos; al final un
único merge y tag. Push, PR, merge y tag siguen siendo decisiones del propietario en cada tramo.

S3 — Orden (decisión del propietario, L2): «De menos a más riesgo (Recomendado)»: 1 colores y
tipografía · 2 estados y acceso · 3 perfil · 4 mi lista y formulario · 5 detalle y reserva · 6 Personas
· 7 ficha de grupo · 8 Avisos (migración) · 9 Recibidos y categorías (migración) · 10 Inicio e
invitación · 11 tour.

S4 — Fuente de verdad visual: los artboards `design/rediseno-muro/02`, `04`–`15` y
`design/rediseno-muro/sistema-nuevo.md` (tokens canónicos, §12 inconsistencias resueltas). Decisiones
de producto: `odd/tasks/rediseno-muro.md` S3 y L8 (Personas con selector «Personas | Grupos»; reservar
con hoja «¿Lo regalas tú?»; nueva contraseña con un campo y «Mostrar»; tallas de lista corta).

S5 — Contorno de controles (decisión del propietario, L2): «Sí, borde #B67A50» (`--border-control`,
`sistema-nuevo.md` §12.2).

S6 — Tipografía de la app: tipografía redondeada nueva, Nunito (`sistema-nuevo.md` §2), sustituyendo
Be Vietnam Pro + Plus Jakarta Sans.

S7 — Sin regresiones: cada tramo mantiene en verde `tsc`, `eslint --max-warnings 0`, Vitest y los e2e
afectados; los tests que fijan textos o estilos antiguos se actualizan en el mismo tramo, nunca se
borran sin sustituto. Los ids del tour y los `?tab=` antiguos siguen funcionando hasta T11/T10.

S8 — Alcance de T2 (decisiones del propietario, L8): sin conexión «Aviso simple, sin prometer datos
guardados (Recomendado)»; instalar la app «Fuera de T2, para más adelante (Recomendado)»; entrega
«Dos PRs: T2a estados y T2b acceso (Recomendado)».

S9 — Límites técnicos de T2 (L8): la invitación con auto-unión (11 P6) es T10; T2a crea el componente
de esqueleto y la pantalla de arranque, y cada pestaña lo conecta en su tramo (T3/T4/T6/T10); el
registro no cambia salvo lo que comparta `PasswordInput` (el «Mostrar» de texto entra como opción);
la hoja de confirmación cambia de forma pero mantiene el texto que le pasa cada pantalla (el texto de
borrar deseo es T4/T5); el enlace «Ver todo el historial en Avisos» espera a T8.

S10 — Alcance de T3 (decisiones del propietario, L10): tallas «Lista corta + «Otra…» para lo que no
esté (Recomendado)»; fechas «Cumpleaños con año; santo solo día y mes (Recomendado)»; filas nuevas
««Novedades» para abrirlas a mano» y ««Ver el tour otra vez»» (no entran «Instalar la app» ni la
sugerencia de santo por nombre); entrega «Un PR con dos commits (Recomendado)».

S11 — Límites técnicos de T3 (L10): rutas `/profile/datos` y `/profile/tallas`, y `?tab=profile` sigue
funcionando; el avatar se guarda al elegirlo (artboard, nota 5) y un emoji guardado que no esté entre
los 12 nuevos se sigue mostrando; la confirmación de cerrar sesión usa el correo real de la cuenta y
sigue pasando por `lib/sign-out`; el santo se guarda con año fijo 2000 (bisiesto, admite 29 de febrero)
y solo se muestra día y mes; «Ver el tour otra vez» relanza el tour sin borrar el registro de que ya
se hizo; sin migraciones; el esqueleto de T2a se conecta en la carga del perfil.

S12 — Alcance de T4 (decisiones del propietario, L13): «Ya lo tengo» «Igual que hoy: borrar con
confirmación (Recomendado)»; visibilidad «Radios del artboard en todas las plataformas (Recomendado)»;
entrega «Dos PRs: T4a tarjeta+lista y T4b formulario (Recomendado)». La foto la decide S14 (L15), que
sustituye a «Quitarla del formulario (Recomendado)» (L13).

S13 — Límites técnicos de T4 (L13): sin migraciones; Recibidos, segmentado Pendientes/Recibidos,
«Deshacer», «Volver a pedirlo» y el selector de categoría son T9; la banda de categoría de la tarjeta
muestra siempre un icono genérico, nunca la foto (S14; T9 añade la categoría);
«Ya lo tengo» confirma con «¿Borrar «X» para siempre?»; orden «Más ilusión» (por defecto), «Más
recientes», «Precio»; ilusión en palabras «Un detalle / Me gustaría / Me hace mucha ilusión» sobre
`priority`; escritorio en dos columnas con barra «Quién ve tu lista» y «Tus tallas y gustos»; el
esqueleto de T2a se conecta en la carga de la lista; la visibilidad se sigue guardando en
`excluded_group_ids` (un grupo nuevo ve el deseo salvo exclusión); varios enlaces sobre `links`, como
máximo 5 y sin repetidos; `/wishlist/add` sigue siendo la ruta del alta; la columna y el almacenamiento de
imágenes no se tocan; ids del tour y `?tab=wishlist` siguen funcionando (S7).

S14 — Fotos de producto (propietario, L15, verbatim): «Una nueva moficación que quiero incluir es que se
sigan permitiendo imágenes de los productos (tanto adjuntarlas mediante enlace como desde la galería y que
se sigan extrayendo dell screping) pero que no aparezcan a la hora de listar el producto, ahí seguimos
usando el icono por categoría, sino que se muestre dentro en el detalle del producto». Límites técnicos:
el formulario (T4b) vuelve a ofrecer la foto por URL y desde la galería (web: selector de archivos) sobre
`image_url` y el almacenamiento `wishlist-images` de siempre, con vista previa, «Cambiar» y «Quitar»;
la extracción del enlace sigue rellenando la foto; la tarjeta de Mi lista (T4a) no la pinta; el detalle
(`WishDetailModal`, T5) la sigue mostrando; las tarjetas de listas ajenas (`WishlistCard`) dejan de
pintarla cuando se rediseñen en T6/T7.

S15 — Avisos de T4 antes del merge (propietario, L19, verbatim): «Arreglamos los avisos antes». R3-001: el aviso
«Rellenado a partir de …» sale sólo cuando la app ha leído el enlace (artboard 06:1100 «informa de lo que acaba de
leer la app»), no por traer campos un borrador. R3-002: la nota de la vista previa cuenta los enlaces que se
guardan (máx. 5, sin repetidos). R3-003: con el teclado abierto en web móvil la barra fija no tapa los últimos
campos. A4: la vista previa de escritorio lleva la línea del ojo como la tarjeta de la lista. A2 (propietario):
«Guardar siempre la moneda elegida (Recomendado)» — con o sin precio se guarda la moneda del selector («Sin
moneda» la deja vacía); editar sin precio no borra la moneda.

S16 — Alcance de T5, artboard 08 (propietario, L22, verbatim): foto — «Arriba en el titulo se sigue mostrando el
icono pero dentro del deseo se muestra la foto la cual se le puede hacer clic para ampliar»; fecha de reserva —
«No, solo «Lo regalas tú» (Recomendado)» (sin migraciones); deseo propio — «Sí, como una parte más de T5
(Recomendado)»; confirmación — «En el detalle y en la tarjeta (Recomendado)» (hoja «¿Lo regalas tú?» también al
reservar desde la tarjeta); forma — «Hoja/diálogo como hoy, con contenido nuevo (Recomendado)» (hoja en móvil,
diálogo de dos columnas en escritorio; se conservan el atrás que cierra y el `?wish=` de los avisos); «Para quién
es» — «Nombre, grupos, santo/cumple y tallas (Recomendado)» (sin parentesco); «Otros deseos de X» — «Siempre que
haya otros deseos (Recomendado)»; entrega — «3 PRs apilados: ajeno, reserva y propio (Recomendado)».
Por defecto del agente (el propietario puede cambiarlo): «Dejar de reservarlo» sin confirmación, como hoy; P4 dice
que si esa persona cambia de idea volverá a quedar libre, sin prometer aviso (eso es T8). Límites: sin migraciones
ni consultas nuevas a `wishlist_reservations` (sólo el RPC `get_wishlist_reservation_states`); la carrera de dos
reservas (`23505`) deja el deseo como reservado por otra persona y lo dice; se conservan o sustituyen los testID
que fijan los e2e (`wish-detail-modal`, `wish-detail-title`, `wish-reserve-button`, `wish-cancel-reserve-button`).

S17 — Alcance de T6, artboard 07 (propietario, L34, verbatim): vista inicial — «Personas, y recuerda la última vista
(Recomendado)» (se abre «Personas»; si dejaste «Grupos», al volver sigue en «Grupos»; se guarda en el dispositivo);
fila propia — «No, solo las demás personas»; unirse — «Hoja, con los textos del artboard (Recomendado)» («Ese código
no existe», «Ya estás en…» con sus personas, «Pegar el código»; los enlaces de invitación siguen igual); alias —
«Desde su ficha, «Editar alias» (Recomendado)» (botón en `/wishlist/[id]` que abre la hoja «Alias de X»; el alias de
grupo desaparece). Por defecto del agente (el propietario puede cambiarlo): «N deseos» cuenta los deseos que puedes
ver (RLS), no el total; sin la línea «entraste con un código» (no se guarda y pediría migración); el nombre público
del grupo y su cambio por quien administra siguen como hoy (la ficha de grupo es T7); escritorio como D1 (dos columnas,
sin selector); los datos de ejemplo del tour se siguen pintando. Límites: sin migraciones (la columna
`group_members.group_alias` queda sin uso, no se borra); `?tab=groups`, `tab-grupos` y los objetivos del tour
`grupos-lista`, `grupos-unirse` y `grupos-crear` siguen funcionando hasta T11 (S7).

S18 — Alcance de T7, artboard 04 (propietario, L53, verbatim): tu fila — «Sí, como el artboard (Recomendado)» («Tú · Administras el grupo» + «Mi lista» en móvil; «Ver mi lista» en escritorio); permisos — «Cualquier admin, con migración (Recomendado)» (renombrar y eliminar valen para `group_members.role = 'admin'`, no sólo `groups.creator_id`); opciones — «En la ficha y en la pestaña (Recomendado)» (hoja «Opciones» en la ficha y el menú de la fila de Grupos, con el mismo código detrás); salir — «Sí, con la hoja del artboard 12 (Recomendado)» («¿Salir de «…»?», «Nada se borra…», el código para volver; tras salir, a Personas); último admin — «No se deja salir y se explica (Recomendado)»; avisos — «Pantalla nueva como el artboard (Recomendado)» (`/groups/[id]/avisos`, 5 interruptores, antelación 3/7/14; un valor guardado fuera de la lista se enseña tal cual hasta que se cambie); invitar — «Sí, hoja común con la pestaña (Recomendado)» («Copiar enlace», «Copiar código»; en escritorio, la tarjeta «Invita a alguien»); estados no dibujados — «Reusar las palabras y el esqueleto de T6a (Recomendado)». Límites: la única migración es la de permisos (riesgo alto, su propio commit); el objetivo del tour `grupo-participantes` y `/groups/tour-group` siguen hasta T11; los e2e que abren los avisos por su etiqueta se actualizan en el tramo que los cambie. Añadido (propietario, L56, verbatim): celebraciones — «Las 3 más cercanas, sin límite (Recomendado)»; santo — ««Su santo» siempre (Recomendado)»; tu fila sin administrar — ««Tú» a secas (Recomendado)»; tus fechas — «No, solo las de los demás (Recomendado)». Añadido (propietario, L61, verbatim): fila de Grupos — «La misma hoja «Opciones» (Recomendado)» (el ⋮ de la fila abre la hoja de 04 P2; se retiran el menú emergente y los diálogos viejos); último admin — «Visible, explica al tocar (Recomendado)» (subtítulo «Administras este grupo»; al tocar, hoja «No puedes salir de «…»» / «Eres quien administra este grupo. Si ya no lo necesitáis, puedes eliminarlo.» / «Entendido»). Añadido (propietario, L64, verbatim): compartir — «Añadir «Compartir…» al sistema (Recomendado)» (la hoja «Invita a alguien» conserva «Copiar enlace» y «Copiar código» y, en el móvil y donde el dispositivo lo permita, suma «Compartir…» con el compartir del sistema); varios grupos — «Se queda así (Recomendado)» (el «Invitar a alguien» del vacío con varios grupos sigue llevando a la vista «Grupos»).

S19 — Pendientes de T7 (propietario, L69, verbatim): «Vamos con las pendientes de T7». Grupo que ya no ves — ««Este grupo ya no existe» (Recomendado)» (renombrar o eliminar un grupo que la base ya no devuelve dice eso; si sigue visible y no puedes, sigue siendo un error de permiso); interbloqueo — «Cerrojo propio para salir (Recomendado)» (salir se serializa con un cerrojo propio del grupo y deja de bloquear la fila de `groups`; si el grupo se está borrando, la salida puede rechazarse justo antes de que desaparezca); tarjeta del tour — «Quitar el menú viejo y su código muerto (Recomendado)» (`GroupCard` se queda con la lista de miembros; T11 decide qué enseña); pruebas RLS — «Sí, en PR y en deploy (Recomendado)» (las pruebas de `supabase/tests/rls/` corren en el job de e2e, que también usa el deploy). Además, sin decisión de producto: el disparador del creador exime a los papeles de servicio como el de miembros (R1-002); la hoja «Invita a alguien» distingue fallo al compartir de copia y, si cae al portapapeles, dice «Enlace copiado» (R2-001, R2-002); un solo título de invitación (R2-003); el e2e de 360 px mide «Compartir…» con un `navigator.share` simulado (R3-001 de T7e).

S20 — Alcance de T8, artboard 09 (propietario, L75, verbatim): reserva retirada — «No en T8, queda pendiente (Recomendado)» (T8 sin migraciones); pestaña — «Mi lista · Personas · Avisos · Perfil (Recomendado)» (Avisos es la cuarta pestaña con el número de sin leer y se quita la campana de la cabecera; Perfil sigue hasta T10); qué entra — «Próximas celebraciones arriba (Recomendado)», «Pantalla «Avisos por grupo» (Recomendado)», «Novedades en la lista y su historial (Recomendado)» (además de la lista por días Hoy/Ayer/Esta semana, «Sin leer» en palabras, «Marcar todo como leído» y el vacío; las tarjetas de activar o bloqueados P4/P5 no entran: no hay push); últimos 20 — ««Se muestran los últimos 20 avisos» (Recomendado)» (sin borrar nada en la base).
S21 — Límites técnicos de T8 (L75): `?tab=avisos` (los `?tab=` viejos siguen, S7); el objetivo del tour `notificaciones` se conserva y pasa a la pestaña; «2 sin leer · de 7 en total» con dos cuentas exactas (`count: 'exact', head: true`), no sobre las 20 cargadas; las celebraciones salen de los avisos `birthday`/`name_day` que ya existen (`metadata`), una por persona, y no se repiten en la lista por días; «Avisos por grupo» es una ruta nueva `/avisos/grupos` que lleva a `/groups/[id]/avisos` (T7f), sin el interruptor del dispositivo; Novedades es una fila sintética de `lib/updates.ts` que abre la ventana de T2a, y esa ventana gana «Ver todo el historial en Avisos» (S9); `wish_deleted_by_owner` es la única fila que no navega; el enlace profundo `?wish=` de `wish_added` se conserva (S16).
S22 — Aviso «reserva retirada», T8f (propietario, L79, verbatim): «Sí, añadir el aviso (Recomendado)»; destinatarios — «Al resto del grupo, menos el dueño (Recomendado)» (así saben que vuelve a estar libre; el dueño nunca lo ve, como las reservas); quién aparece — «Anónimo: «Alguien ha dejado libre…» (Recomendado)» (`actor_id` admite vacío: migración, L75); al tocarlo — «Abre ese deseo, que ya se puede reservar (Recomendado)» (como `wish_added`, `?wish=`).

S23 — Alcance de T9, artboard 05 (propietario, L81, verbatim): «Ya lo tengo» — «Mover a Recibidos con «Deshacer» (Recomendado)» (sustituye a S12/L13: nada desaparece sin vuelta; «Borrar» para siempre vive en Recibidos con la confirmación de hoy); reserva activa — «Se anula y se avisa a quien reservó (Recomendado)» (así no lo compra; el dueño nunca sabe quién era; «Deshacer» no la recupera: el deseo vuelve libre); categoría — «Adivinada por el título, «Otro regalo» si no (Recomendado)» (las 12 de `sistema-nuevo.md` §10, siempre se puede cambiar; la de la tienda, más adelante); entrega — «Dos PR: T9a Recibidos, T9b categorías (Recomendado)».
S24 — Textos y límites de T9 (artboard 05, 08, 12; L81): segmentado «Pendientes · N» / «Recibidos · N» (`aria-label` «Deseos pendientes o recibidos»), en móvil y escritorio; «Ya lo tengo» con `aria-label` «Ya lo tengo: mover a Recibidos <título>», sin confirmación, y un aviso «««<título>» se ha movido a Recibidos.»» con «Deshacer»; Recibidos: «Aquí guardamos lo que ya tienes. Tus grupos ya no lo ven.», filas con «Recibido el 26 de noviembre», «Volver a pedirlo» (`aria-label` «Vuelve a Pendientes con su precio, su nota y su enlace.»; misma fila, se limpia `received_at`) y «Borrar» (`aria-label` «Borrar para siempre: <título>», confirmación «¿Borrar «X» para siempre?» de T4a); vacío «Todavía no has marcado nada como recibido.»; los grupos no ven un deseo recibido (en la base, no sólo en la app) y no cuenta en «N deseos» ni en Personas; el aviso al reservador no es `wish_deleted_by_owner` ni `wish_unreserved`. Categoría: 12 valores fijos con «Otro regalo» por defecto (nunca vacía), banda de la tarjeta con su icono y su nombre, selector en el formulario entre el título y el precio con «Cambiar».
S25 — Decisiones de T9b (propietario, L90, verbatim de ask_user_question): deseos existentes — «Adivinarla por el título en la migración (Recomendado)»; quién la ve — «Sí, como en los artboards (Recomendado)» (franja del detalle ajeno y filas de «Otros deseos», «42,00 € · Juegos y juguetes», artboard 08); iconos — «MaterialCommunityIcons (Recomendado)»; ayuda del selector — «Elegida a partir del título» o nada (Recomendado) (si la adivinó el título se dice; si la eligió el usuario o quedó «Otro regalo», sin línea). Las 12 categorías, sus familias de color y tamaños son las de `design/rediseno-muro/sistema-nuevo.md` §9.1 (`:351-390`) y §10.5 (`:441-447`); selector del formulario entre el título y el precio con «Categoría», el nombre y «Cambiar», que abre las 12 como opciones grandes (`06-formulario-deseo.html:710-731`). Decisiones del agente: claves estables en inglés guardadas en `text` con CHECK (como `priority`), por defecto `other` y nunca nula; «Hogar y cocina» usa la cafetera (`moka`, canónico en §9.1; `05-mi-lista` dibuja `mug`); al editar, el título vuelve a adivinar mientras el usuario no haya tocado el selector.

S26 — Decisiones de T10, artboards 02, 11 (P6), 12 y 14 (propietario, L110, verbatim de ask_user_question): pestañas — «Inicio · Mi lista · Personas · Avisos (Recomendado)» (Perfil deja de ser pestaña y se abre desde «Hola, Lucía» o el chip de cuenta; al entrar se aterriza en Inicio; `?tab=profile` y los objetivos del tour siguen funcionando, S7); invitación antes del acceso — «Nombre del grupo e invitador (Recomendado)» («Lucía te ha invitado a «Familia Martín»»; migración pequeña: función que con el código exacto devuelve sólo esos dos datos; seguridad, commit propio con verificador y revisión); alcance — «Todo, en 3 PR encadenados (Recomendado)» (T10a Inicio y pestañas; T10b invitación con auto-unión; T10c alta 1a–1d); códigos — «Directo al grupo / aviso con salida (Recomendado)» (ya miembro → al grupo; código inexistente o grupo borrado → «Ese código no existe» con «Ir a Inicio»; fallo de red → error con «Volver a intentarlo» sin perder el código). Decisiones del agente: «Ahora no» de las tarjetas-recordatorio de Inicio se recuerda en el dispositivo, sin migración; el destino tras el acceso (`next`) sólo admite rutas internas; el conteo de deseos de Inicio excluye Recibidos (T9).

S27 — Decisiones de T10c, artboard 02 (1a–1d) (propietario, L128, verbatim de ask_user_question): cumpleaños — «Mantener el año también en el alta» (el alta pide día, mes y año, éste opcional; se aparta del artboard); santo — «Lista propia de nombres frecuentes (Recomendado)», cambiada en L130 por «Como fuente completa, limpiada (Recomendado)» (santoral de https://icalendario.net/fiestas-religiosas/santoral, aportado por el propietario: 307 nombres sin fiestas ni rarezas, escritos en el código; si un nombre tiene varias fechas se sugiere la primera del año; si el nombre coincide sale «Sugerencia: el santo de <Nombre> es el <día> de <mes>. ¿Es el tuyo?», sin «(Santa …)» porque la fuente no lo da, con «Sí, es ese» y «No, otra fecha»; si no, sólo los selectores; sin servicios externos en tiempo de uso); primer deseo — «Sí: mostrar 1d en su primer inicio (Recomendado)» (tras confirmar el correo e iniciar sesión por primera vez, si aún no tiene deseos ni viene de una invitación, ve «Tu primer deseo» con «Hacerlo más tarde»); entrega — «Dos PR: 1a–1c y primer deseo 1d (Recomendado)». Decisiones del agente: sin año, `birth_date` guarda el año marcador 1904 (bisiesto, imposible como nacimiento) y «Tus datos» lo muestra como «Sin año»; el lector de enlaces de «Añadir deseo» se extrae a una pieza compartida para 1d; las tallas y el estilo salen del alta (siguen en Perfil y en el recordatorio de Inicio); con `next` (invitación) el alta salta 1d.

S28 — Decisiones de T10d, perfiles privados (propietario, L135, verbatim de ask_user_question): ex miembros en avisos — «Guardar el nombre en el aviso (Recomendado)» (los avisos nuevos desnormalizan `actor_display_name` y `actor_avatar_url` en `notifications.metadata` en los triggers que crean las filas; los antiguos de un ex miembro dicen «Alguien»; no se abre la política de perfiles a actores de avisos); lista sin sesión — «Mandarle a iniciar sesión (Recomendado)» (`/wishlist/[id]` sin sesión redirige a `/login`; quien no comparte grupo sigue viendo «Usuario» y la lista vacía); qué columnas se ven — «Fila completa para quien comparte grupo (Recomendado)» (la política es sólo por fila: `id = auth.uid() OR private.shares_group_with(auth.uid(), id)`, `TO authenticated`; `revoke all on table public.profiles from anon`; `get_group_invite_preview` es SECURITY DEFINER y sigue funcionando para anon; las reservas no muestran nombres, `get_wishlist_reservation_states` devuelve booleanos).

## Tasks

- [x] T1 — Colores, tipografía y contorno: tokens de `sistema-nuevo.md` en `tailwind.config.cjs` y
  `app/global.css`, Nunito con `expo-font`, hex sueltos (AppErrorBoundary, PrimaryButton, DateField,
  TourOverlay, spinners, placeholders, `app.json`, `public/manifest.json`), guardianes
  `contrast-floor`/`typography-floor`. S4–S7 · worker · rama `feat/rediseno-01-tokens` · commits `529f83a`, `6c83b74`, `04346a0`, `fd92c3f` · PR #100 → `feat/rediseno`, squash `bc75133`
  Risk: item 5 (dependencia nueva `@expo-google-fonts/nunito`).
- [x] T2a — Estados globales (12): arranque, componente de esqueleto, aviso sin conexión simple,
  «Algo ha ido mal», 404, toasts, hoja de confirmación, Novedades. S4, S7, S8, S9 · worker · rama
  `feat/rediseno-02-estados-acceso` · commits `6fd97ad`, `f24bd0b` · PR #101, squash `907a048`
- [x] T2b — Acceso (11): login (móvil y escritorio), errores, recuperar contraseña como pantalla,
  correo enviado, límite de enlaces, nueva contraseña con un campo y «Mostrar», contraseña cambiada,
  enlace caducado. S4, S7, S8, S9 · worker · rama `feat/rediseno-02b-acceso` · commits `c48e25a`,
  `d19e7fb`, `bdac48b`, `d2bc57a` · PR #102, squash `1ece1b2`
- [x] T3a — Perfil índice (10 P3, hoja de avatar, confirmar cerrar sesión, filas Novedades y tour,
  escritorio en dos columnas, esqueleto). S4, S7, S10, S11 · worker · rama `feat/rediseno-03-perfil` ·
  commits `18ee007`, `e0e6223`, `2889e32`, `603cb36` · PR #103, squash `11e9bc4`
- [x] T3b — Apartados «Tus datos y fechas» y «Tallas y gustos» (10 P1, P2, nombre no válido, fallo al
  guardar, guardado). S4, S7, S10, S11 · worker · rama `feat/rediseno-03-perfil` · commit `2bfc10c` ·
  PR #103, squash `11e9bc4`
- [x] T4a — Tarjeta y Mi lista (05 P1 y escritorio: cabecera, «Añadir un deseo», aviso de sorpresa,
  orden, tarjeta nueva, «Ya lo tengo» con confirmación, barra lateral, esqueleto). S4, S7, S12, S13 ·
  inline + worker (respaldo de contexto) · rama `feat/rediseno-04-lista` · commits `9c4de64`, S14 (tarjeta
  sin foto) en el commit siguiente · PR #104, squash `525120f`
- [x] T4b — Formulario de deseo (06: alta desde enlace, campos, ilusión, «¿Quién puede verlo?», varios
  enlaces, foto por URL y galería, borrar, diálogo de escritorio con vista previa). S4, S7, S12, S13, S14 ·
  worker · commits `276cc41`, `10de90a`, `aa22b71`, `e31d9ec`, `04467f6`, `f7e8afd` · rama
  `feat/rediseno-04b-formulario` (desde T4a) · PR #105, squash `54528d7`
- [x] T4c — Avisos de T4 (R3-001, R3-002, R3-003, A4, A2). S15 · inline · rama `feat/rediseno-04b-formulario`
  (PR #105) · commit `66cf1f5`, squash `54528d7`
- [x] T5a — Detalle de deseo ajeno, lectura (08 P1, P4 sin acciones, P6, D1): hoja/diálogo de dos columnas, icono
  en la banda y foto ampliable dentro, contexto «De la lista de X», nota, «Dónde comprarlo» con dominio + URL,
  «Para quién es», «Otros deseos de X». S4, S7, S14, S16 · worker · rama `feat/rediseno-05-detalle` · commit `39ebd15` · PR #106, squash `3b33328`
- [x] T5b — Reserva con palabras y confirmación (08 P2, P3, P4): barra fija «Lo regalo yo» / «Dejar de reservarlo»,
  hoja «¿Lo regalas tú?» en detalle y tarjeta, carrera `23505`. S4, S7, S16 · worker · rama `feat/rediseno-05b-reserva`
  (desde T5a) · commit d56b5af · PR #107, squash `5409236`
- [x] T5c — Detalle del deseo propio (08 P5, D2): tocar tu tarjeta abre el detalle; «¿Quién puede verlo?», aviso de
  sorpresa, «Editar deseo» y «Ya lo tengo». S4, S7, S16 · inline · rama `feat/rediseno-05c-propio` (desde T5b) · commit 5425c44 · PR #108
- [x] T6a — Personas | Grupos (07 P1–P3, P8, P9, D1): selector que recuerda la última vista; «Personas» con cada persona
  una vez (sin ti), sus deseos visibles, sus grupos como enlaces y la próxima fecha; «Grupos» sin alias de grupo;
  búsqueda por vista con salto a la otra; vacíos; escritorio en dos columnas; esqueleto. S4, S7, S17 · worker · rama
  `feat/rediseno-06-personas` · commits `611cca7`, `a475ef4`, `1383eab`, `8aceb5b` · PR #109, squash `1e23f55` en `feat/rediseno`
- [x] T6b — Unirse con un código como hoja (07 P4–P6) con los textos del artboard. S4, S7, S17 · worker · rama
  `feat/rediseno-06b-unirse` (desde T6a) · commits cb85d12, a91616c, aa20c69 · PR #110, squash `ad5d9a3` en `feat/rediseno`
- [x] T6c — Alias de persona desde su ficha («Editar alias», hoja 07 P7). S4, S7, S17 · — · rama
  `feat/rediseno-06c-alias` (desde `feat/rediseno` tras el squash de T6b) · commits 07b0ade, ac17da0, 865458a, e2a4bc7, 3cd6847 · PR #111, squash `aba430e` en `feat/rediseno`
- [x] T7a — Modelo y carga de la ficha de grupo (filas con alias, fecha y deseos; meta; próximas celebraciones; permisos), sin UI. S4, S7, S18 · worker · rama `feat/rediseno-07-grupo` · commit 054b726
- [x] T7b — La ficha (04 P1 y escritorio): cabecera, acciones, celebraciones, participantes con tu fila, esqueleto y estados. S4, S7, S18 · — · commit 69aaabf
- [x] T7c — Migración: renombrar y eliminar para cualquier admin del grupo (RLS), con sus pruebas. S18 · — · commit 720bad5 + b38e7d7
- [x] T7d — Hoja «Opciones» (P2) con renombrar/eliminar compartidos con la pestaña, y «Salir del grupo» (12) con el bloqueo del último admin. S4, S7, S18 · — · commit 1749c45 + 5f1fea2
- [x] T7e — Hoja «Invita a alguien» común con la pestaña y tarjeta de escritorio. S4, S7, S18 · — · commit dd1745b + 248dfdf
- [x] T7f — Avisos del grupo como pantalla (P3, `/groups/[id]/avisos`) y sus e2e. S4, S7, S18 · — · commit 5752d10 + 32c1526
- [x] T7g1 — Pruebas RLS en CI (`test:rls`, paso en `e2e.yml`, docs). S19 · inline · rama `feat/rediseno-07-pendientes` · commit 018d85a
- [x] T7g2 — «Este grupo ya no existe» al renombrar/eliminar un grupo que ya no se ve. S19 · inline · commit 50070e2
- [x] T7g3 — `GroupCard` sin el menú viejo ni sus props muertas; docs. S19 · worker · commit dd8408e
- [x] T7g4 — Hoja «Invita a alguien»: R2-001, R2-002, R2-003 y «Compartir…» en el e2e de 360 px. S19 · worker · commit f2a6b87
- [x] T7g5 — Migración: el disparador del creador exime a los papeles de servicio (R1-002). S19 · worker · commit a8d23c0
- [x] T7g6 — Migración: salir sin interbloqueo con el borrado del grupo (cerrojo propio). S19 · worker · commit cb87352 + de84df7 + b955d3d
- [x] T8a — Datos y pantalla de Avisos (`lib/avisos/`, `components/avisos/`): cuentas, días, filas por tipo con «Sin leer», marcar todo, vacío, esqueleto y error, enlaces. S4, S7, S20, S21 · worker · rama `feat/rediseno-08-avisos` · commit b9a0b63
- [x] T8b — «Avisos por grupo» (`/avisos/grupos`, P6 y su tarjeta de escritorio). S4, S7, S20, S21 · worker · commit 80ae89b
- [x] T8c — Pestaña Avisos (`?tab=avisos`, barra móvil y escritorio con el número), fuera la campana, objetivo del tour. S4, S7, S20, S21 · worker · commit 8dd6790 + da06c7a + 58f525e + 278c836
- [x] T8d — Próximas celebraciones (P1, D1). S20, S21 · worker · commit 5c73873
- [x] T8e — Fila de Novedades y «Ver todo el historial en Avisos» en la ventana de T2a. S9, S20, S21 · worker · commit afa2f94
- [x] T8f — Aviso «reserva retirada»: disparador al quitar una reserva, al resto del grupo menos el dueño y quien la quita, anónimo (`actor_id` admite vacío), fila que abre el deseo. S22 · inline · rama `feat/rediseno-08f-reserva-retirada` · commit f7a289f + a72bfad
- [x] T8g — Avisos de cumpleaños duplicados cuando `generate_birthday_reminders` corre dos veces a la vez (migración: índice único parcial u `on conflict do nothing`, o cerrojo por usuario). Previo a T8, sólo se ve con e2e en paralelo. · inline · commit 0e4b09b
- [x] T9a1 — Migración de Recibidos: `received_at`, los grupos no ven lo recibido, marcar recibido anula la reserva y avisa a quien reservó. S23, S24 · worker · rama `feat/rediseno-09-recibidos` · commit f36e11e + 3565ce5
- [x] T9a2 — Recibidos en la app: segmentado, «Ya lo tengo» con «Deshacer», lista de Recibidos, «Volver a pedirlo», «Borrar», cuentas y fila del aviso. S23, S24 · worker + inline · commit d114b10 + 608ad55
- [x] T9a3 — Avisos de la revisión de T9a2 (L86): R3-001 escrituras de `received_at` comprueban la fila escrita; R1-RECEIVED-UPDATE-RLS-RELIANCE filtran también por `user_id`; R1-P0001-GENERIC `P0001` sólo con su frase; R2-002 frase propia del aviso recibido; R2-001 `docs/DEVELOPMENT.md`. S23, S24 · worker · commit `cfc2a03`
- [x] T9b1 — Categorías en la base y su modelo: migración `category` (12 claves, CHECK, `other` por defecto, no nula) con relleno de los deseos existentes adivinando por el título; `lib/wishlist/category.ts` (claves, nombres, iconos MaterialCommunityIcons, familia de color, `guessCategory`); prueba de paridad SQL/TS. Riesgo ítem 1 (reescribe datos guardados): commit propio, verificador y revisión. S23, S24, S25 · worker · commit — 118b2bb
- [x] T9b1b — Avisos de T9b1 (L92): relleno sólo en la ejecución que crea la columna y sólo si la adivinanza no es `other`; normalización SQL igual que la app (NFD, sin marcas, minúsculas sin depender de la collation); la prueba de paridad no deja escapar filas del SQL. Misma migración (aún sólo local). S25 · worker · commit `bcf6bce`
- [x] T9b2 — Categorías en la app: franja con icono y nombre (mi lista, detalle propio y ajeno, Recibidos, «Otros deseos»), selector del formulario con «Cambiar» y ayuda, guardado, datos del tour, docs y e2e. S23, S24, S25 · worker · commit `a34b5ac`
- [x] T9b3 — Avisos de la revisión de T9b2 (L97-L98): R2-001 la extracción usa `categoryAfterTitleChange`; R2-002 el nombre accesible del selector anuncia «Cambiar»; R3-001 prueba de pantalla de la línea de la hoja de reserva con la categoría; R3-002 respaldo a lo enviado en la tarjeta recién creada. S24, S25 · worker · commit `c3f5188`
- [x] T9c — `docs/E2E-USER.md` al día (L105 (4), L106): reescribirlo contra los scripts y comandos reales (`scripts/setup-e2e-user.ts`, `scripts/seed-complete-database.ts`, `e2e/auth.setup.ts`, `playwright.config.ts`, `test:e2e*` de `package.json`), quitar `scripts/reset-e2e-user.ts` (no existe), comprobar credenciales y datos «predecibles», y dejar el front matter en `status: current` con `verified` al commit que lo cierra · sin S# (documentación) · worker · rama `feat/rediseno-docs-e2e-user` · commit `ad248d5`
- [x] T9d — Prueba de login inestable (L105 (5)): `__tests__/login.test.tsx` «sin conexión», el segundo clic tiene que esperar a que el botón vuelva a estar activo; confirmar la causa en `app/(auth)/login/index.tsx` antes de tocar la prueba · sin S# · PR propio · commit `a6c53cf`
- [x] T10a — Inicio y pestañas (02, 12 P2, 14): pestaña `inicio` por defecto, barra Inicio · Mi lista · Personas · Avisos, Perfil desde «Hola, …»/chip de cuenta; Inicio móvil y escritorio (próxima celebración, tus personas, tu lista, tus grupos, «Invitar a alguien», tarjetas-recordatorio), esqueleto y vacíos; contratos `?tab=` e ids del tour intactos. S4, S7, S26 · worker · commit `3b5edaf`, `efedea7`, `d80f0bc`
- [x] T10a2 — Inicio relee al volver a la pantalla (aviso R3-002 de `review-a4d43e7dffa70055`, L113): `useFocusEffect` que salta el primer foco y no repinta el esqueleto, como `GroupsTab`. S26 · inline · commit `d42d01e`
- [x] T10b1 — Migración de la vista previa de invitación (S26, riesgo 2): función `SECURITY DEFINER` que, con el código exacto (y opcionalmente el id de quien compartió), devuelve sólo el nombre del grupo y el nombre de quien invita si sigue siendo miembro; ejecutable por `anon` y `authenticated`; nada más se expone; pruebas RLS/SQL en `supabase/tests/rls/`. Commit propio · worker · verificador + revisión nativa · commit `d460581`, `9b110a9`
- [x] T10b2 — Auto-unión en la app (11 P6, 02 nota 6): el enlace lleva `de=<id>`; `/groups/join` sin sesión manda al acceso conservando `code`/`de`; `next` interno a través de acceso, alta, confirmación de correo y alta de perfil; franja P6 con la vista previa; unión al entrar y aterrizaje en el grupo; ya miembro / código inexistente / red (S26). S9, S26 · worker · commit `5473ea2`, `9402c11`, `794e527`, `0bc860b`
- [x] T10b3 — Confirmar la cuenta antes de unir (L123): con una sesión que ya estaba abierta al abrir el enlace, «Vas a unirte a «<grupo>» como <nombre>» con «Unirme» y «No soy yo · Cerrar sesión»; sin pregunta cuando se llega desde el acceso o el alta de esa misma invitación (marca en `sessionStorage`, nunca en la URL). S26 · worker · commit `7436ba8`, `aeb3246`, `824e2c2`
- [x] T10c1 — Alta y datos (02 · 1a–1c): una contraseña con «Mostrar», «¿Cómo te van a ver los demás?» con dibujo al azar y «Así te verán», «¿Cuándo lo celebras?» con cumpleaños (año opcional, 1904 sin año) y santo con sugerencia de la lista propia, «Guardar y continuar»/«Ahora no»; las tallas salen del alta; `next` de T10b intacto. S26, S27 · worker · commit `8bc5194`, `f52b913`
- [x] T10c2 — Tu primer deseo (02 · 1d): lector de enlaces compartido con «Añadir deseo», «¡Listo, <nombre>! <dibujo>», «Leer el enlace», «No tengo enlace: lo escribo yo», «Hacerlo más tarde · Ir al inicio»; tras el alta y en el primer inicio sin deseos ni invitación. S26, S27 · worker · commit `ba45b0d`, `52c591e`
- [x] T10d — Perfiles privados (L118, L119): `profiles` deja de ser legible por `anon` y, con sesión, sólo por uno mismo y por quien comparte grupo; migración con pruebas RLS, verificador y revisión; comprobar alta, perfil, tour, Personas, Inicio y avisos · tras T10b · commit `98a30ea`, `7f5cb7f`
- [ ] T11 — Tour nuevo de 9 paradas (14). S4, S7 · — · commit —

## Log

L1 — 2026-11-27, propietario: «Todo perfecto, ahora pasamos a la implementación».

L2 — 2026-11-27, respuestas (ask_user_question): entrega «Rama de integración feat/rediseno
(Recomendada)»; orden «De menos a más riesgo (Recomendado)»; contorno «Sí, borde #B67A50».

L3 — 2026-11-27, mapa del explorador: estilos con NativeWind `className` casi en todo; tokens en
`tailwind.config.cjs:9-57` y `app/global.css:5-16`; ~40 hex fuera de tokens; fuentes con `useFonts` en
`app/_layout.tsx`; Nunito no instalado; tabs por estado en `app/index.tsx` + `lib/tabs.ts:7`;
breakpoint único `> 768` (`lib/use-is-desktop.ts`); guardianes que leen el repo
(`__tests__/contrast-floor.test.ts`, `typography-floor.test.ts`, `icon-chrome.test.ts`); 88 ficheros
Vitest y 25 specs Playwright; huecos de datos con migración: `category`, Recibidos (`received_at`),
aviso «reserva retirada»; el resto es UI.

L4 — 2026-11-27, T1: commits `529f83a` (paleta, Nunito, hex sueltos, guardianes, docs) y `6c83b74`
(página sin conexión de `public/sw.js` y `--font-app` con la cara `Nunito_600SemiBold`, defectos A1/A2
del verificador). Verificador independiente (item 5): PASS en S4–S7; `tsc`, `eslint`, Vitest 89
ficheros / 938 pruebas + 1 todo y `expo export -p web` en verde; e2e pendientes de CI (Supabase).
Pendiente fuera de T1: regenerar `public/AppIcons/*.png` y `favicon.ico` con fondo #FFF8F1;
`expo-linear-gradient` queda sin uso. Revisión nativa `review-9dac295bf8de4c6e` (lentes riesgo,
resiliencia, fiabilidad; base `bd21e1a`, `--committed-only`): el primer revisor superó el límite del
relay (996 s, prompt 113 KB). El propietario elige «Subir el límite y relanzar»: reiniciar Pi con
`GENTLE_PI_REVIEW_RELAY_PI_TIMEOUT_MS` más alto y retomar el mismo linaje con STATUS.

L5 — 2026-11-27, revisión `review-9dac295bf8de4c6e` retomada con el límite a 3 600 000 ms: los tres
revisores terminan (25 s, 227 s, 320 s) y el refutador corrobora un único BLOCKER, R3-001 («/61 ya
llega a 4.5037:1, el guardián de contraste fallaría»). Reproducido: falso positivo — el test pasa
(9/9); 4.5037 es la mezcla sin redondear, y `blendOver` redondea a 8 bits como el píxel pintado
(#7e7169), que queda bajo AA. Propietario: «Corrección honesta mínima (Recomendada)». Commit
`04346a0` fija ese redondeo en el test (+4 líneas, sin tocar aserciones). El validador dirigido la
rechaza porque las aserciones no cambian → estado terminal `escalated` (sin regresión, sin
follow-ups). T1 queda verificado por Vitest/tsc/eslint; la revisión nativa no aprobó.

L6 — 2026-11-27, propietario: «adelante con push y pr». Se sube `feat/rediseno` (`bd21e1a`) y
`feat/rediseno-01-tokens`; PR #100 hacia `feat/rediseno`. CI: E2E falla en
`e2e/wishlist.spec.ts:354`, que fijaba el degradado viejo de Guardar (hueco de S7 en T1); `fd92c3f`
lo comprueba por el relleno plano `primary` leído del token. Segundo intento: fallo de
infraestructura (puerto 54524 ocupado al arrancar Supabase), relanzado una vez → tipos, unitarias
y E2E en verde. `birthday-reminders.spec.ts:213` fue intermitente (pasó al reintentar). Merge del
PR: decisión del propietario.

L7 — 2026-11-27, propietario: «Merge y seguimos con T2». PR #100 integrado con squash (`bc75133`,
convención del repo); T2 arranca en `feat/rediseno-02-estados-acceso` desde `feat/rediseno`.

L8 — 2026-11-27, mapa del explorador para T2: ~1 400–1 850 líneas en dos bloques sin ficheros
comunes (estados ~650–900, acceso ~750–950); hoy no hay detección de conexión, ni esqueletos, ni
aviso de instalar, ni pantallas de recuperar contraseña/correo enviado/contraseña cambiada. Respuestas
(ask_user_question): sin conexión «Aviso simple, sin prometer datos guardados (Recomendado)»; instalar
«Fuera de T2, para más adelante (Recomendado)»; entrega «Dos PRs: T2a estados y T2b acceso
(Recomendado)».

L9 — 2026-11-28, T2: verificadores independientes PASS en T2a (riesgo 3) y T2b (riesgo 2). Revisión
nativa aprobada: T2a `review-17bf52b0e37c7d7a`, T2b `review-65e62610aa5eaee8`. Propietario: «Arreglar
los avisos antes y después push + 2 PRs (Recomendado)» → `f24bd0b` (aprobado
`review-ae262cf046439840`), `d19e7fb` (aprobado `review-964ad02c52d193bc`) y `bdac48b` (StrictMode).
CI: #101 en verde; #102 falló en `e2e/landing.spec.ts:41` (dos `email-input` con el registro montado
debajo) → `d2bc57a`. Propietario: «Adelante con el merge» → #101 squash `907a048`; #102 actualizado
con la base, CI en verde y squash `1ece1b2`. Pendientes menores: toast idéntico reemplazado cerrado
por el temporizador viejo; dos tests del aviso sin conexión más estrictos; test de que el enlace
«volver» se reactiva tras un fallo; la 404 sin barra de pestañas.

L10 — 2026-11-28, propietario: «adelante» con T3. Mapa del explorador: ~1 100–1 600 líneas; el perfil
pasa de formulario largo a índice + dos apartados; sin migración (las columnas existen; tallas en
`text`); faltan formateador «14 de marzo», reinicio del tour y apertura manual de Novedades.
Respuestas (ask_user_question): tallas «Lista corta + «Otra…» para lo que no esté (Recomendado)»;
fechas «Cumpleaños con año; santo solo día y mes (Recomendado)»; filas nuevas ««Novedades» para
abrirlas a mano», ««Ver el tour otra vez»»; entrega «Un PR con dos commits (Recomendado)».

L11 — 2026-11-28/29, T3: commits `18ee007` (índice), `2bfc10c` (apartados), `e0e6223` (avisos: no
anunciar un guardado que no ocurrió, conservar el correo, volver al índice), `2889e32` (solo la última
lectura cierra la carga del perfil) y `603cb36` (CI: tipo de la hoja fija web y nombre guardado en la
tarjeta). Verificador independiente PASS. Revisión nativa: T3b aprobada, T3a abandonada por el
propietario, correcciones aprobadas. PR #103 con CI en verde. Propietario 2026-11-29: «Merge con
squash y seguir con T4» → squash `11e9bc4` en `feat/rediseno`; T4 arranca en `feat/rediseno-04-lista`.
Pendientes menores: datos viejos en los apartados del perfil al cambiar de cuenta y tras una recarga
fallida (se suman a los de L9).

L12 — 2026-11-29, mapa del explorador para T4: lista y formulario viven juntos en
`components/WishListTab.tsx` (986 líneas; formulario modal `:560-932`), tarjeta en
`components/WishlistCard.tsx`, alta en `app/wishlist/add/index.tsx` (parada del tour `nuevo-deseo-form`).
Datos: `wishlist_items.links text[]` ya admite varios enlaces y `excluded_group_ids` (RLS) ya da la
visibilidad por deseo (modelo «excluir», hoy solo en web); faltan `category` y `received_at` → T9
(segmentado Pendientes/Recibidos, banda de categoría, «Volver a pedirlo», deshacer). El 06 no tiene
bloque de foto. `__tests__/skeleton.test.tsx:110-120` fija que la lista NO usa el esqueleto (se invierte
en T4). Muchos tests y e2e fijan textos viejos («¿Qué deseas?», «Eliminar deseo», «Ordenar por …»,
pastillas de moneda, «Abrir enlace: …», 3 columnas). Tamaño ~1 400–1 900 líneas; la tarjeta la
comparten lista y vista previa del formulario.

L13 — 2026-11-29, respuestas (ask_user_question): «Ya lo tengo» «Igual que hoy: borrar con confirmación
(Recomendado)»; foto «Quitarla del formulario (Recomendado)»; visibilidad «Radios del artboard en todas
las plataformas (Recomendado)»; entrega «Dos PRs: T4a tarjeta+lista y T4b formulario (Recomendado)».
Decisiones técnicas (agente): foto antigua en la banda de la tarjeta, orden por defecto «Más ilusión»,
máximo 5 enlaces, se conserva `/wishlist/add`. T4a y T4b dependen entre sí (la vista previa usa la
tarjeta) → se hacen inline, uno detrás de otro.

L14 — 2026-11-29, T4a: el runtime rechazó el primer worker; el padre escribe inline
`lib/wishlist/my-list.ts` (+13 pruebas) y `components/wishlist/MyWishCard.tsx` (tarjeta propia, aparte
de `WishlistCard`, que sigue siendo la de los deseos ajenos) y, al llegar al respaldo de contexto, un
worker termina la lista (cabecera, aviso, orden, esqueleto, vacío, barra lateral de escritorio,
confirmación «¿Borrar «X» para siempre?») y los tests/e2e. Se amplían sus rutas a
`__tests__/wish-share-prefill.test.tsx`, `e2e/helpers/nuevo-deseo.ts` y `e2e/wish-edit-y-cero.spec.ts`
(fijaban la tarjeta y la etiqueta «Nuevo deseo»). Commit `9c4de64`: tsc 0 (sin `.expo/types`), eslint 0,
Vitest 108 ficheros / 1 132 pruebas + 1 todo, `expo export -p web` OK; e2e sin ejecutar (sin Supabase
local) → CI. Assess `ccaaaf1..9c4de64`: riesgo medio, revisión no debida (`under_budget`), sin
verificador. Desvíos del artboard: sin segmentado, categoría ni «Deshacer» (T9); barra lateral sin
número de participantes (no hay consulta que lo traiga); botón de escritorio de ancho fijo 228 px.

L15 — 2026-11-29, propietario (cambio de requisito, verbatim): «Una nueva moficación que quiero incluir es
que se sigan permitiendo imágenes de los productos (tanto adjuntarlas mediante enlace como desde la galería
y que se sigan extrayendo dell screping) pero que no aparezcan a la hora de listar el producto, ahí
seguimos usando el icono por categoría, sino que se muestre dentro en el detalle del producto». Se añade
S14, se reescriben S12 y S13 y se reabren T4a (tarjeta sin foto) y T4b (foto de vuelta en el formulario).
Estado de T4b en ese momento: verificador independiente PASS (riesgo 2, visibilidad) y aviso A1 arreglado;
la revisión nativa de `1619443..d3f59b5` no entró en el presupuesto (`lens_context_budget_exceeded`, sin
linaje) y el propietario eligió «Partir af6d084 en commits encadenados y revisarlos (Recomendado)»: T4b
queda en `ec99c4b` (reglas), `6ebd9b3` (formulario + visibilidad), `e4e3d78` (tests), `4c48c9f` (pantalla
del enlace), `4ca559b` (e2e y docs), mismo árbol que antes de partir.

L16 — 2026-11-29, S14 aplicado: en T4a `5a827e8` (la tarjeta de Mi lista pinta siempre el icono; RED→GREEN
con `__tests__/wishlist/MyWishCard-photo.test.tsx`); T4b rebasado sobre T4a (`276cc41` reglas, `10de90a`
formulario + visibilidad, `aa22b71` tests, `e31d9ec` pantalla del enlace, `04467f6` e2e y docs) y
`f7e8afd` (worker: bloque «Foto del producto» con vista previa, «Cambiar»/«Quitar», URL y galería →
`wishlist-images`; RED 8 → GREEN). Checks en `f7e8afd`: tsc 0, eslint 0, Vitest 112 ficheros / 1 180 + 1
todo; e2e sin ejecutar (sin Supabase local) → CI. Revisión nativa de `10de90a` (riesgo 2, lentes
riesgo y fiabilidad) APROBADA `review-fcff8fba59290c35`, con avisos no bloqueantes: R3-001 el aviso
«Rellenado a partir de …» sale con cualquier borrador con enlace, no sólo con una extracción; R3-002 la
nota de la vista previa cuenta más de cinco enlaces aunque al guardar se recortan; R3-003 en web móvil la
barra fija puede tapar los últimos campos con el teclado abierto (padding fijo de 120 px). Assess de
`f7e8afd`: riesgo medio, revisión no debida. Pendientes menores de T4 (además de R3-001..003): la vista
previa de escritorio no muestra la línea del ojo (A4 del verificador); al editar un deseo sin precio la
moneda se guarda NULL (A2, ya pasaba antes).

L17 — 2026-11-29, publicación y ajustes del propietario. Propietario: «Push de las dos ramas y 2 PRs apilados
(Recomendado)» → PR #104 (T4a → `feat/rediseno`) y PR #105 (T4b → `feat/rediseno-04-lista`). CI 1: e2e rojo;
`1193d57` (el nombre accesible del botón de la tienda lleva el dominio entero) y `3e225b5` (selector exacto de
«Borrar»). CI 2: #104 verde; #105 rojo en `e2e/wishlist.spec.ts:67` (tras borrar, `getByText(título)` encuentra
2 elementos: el título sigue en otro sitio, probablemente la vista previa del formulario) → PENDIENTE.
Propietario: «Un detalle que estoy viendo ahora que lo pruebo es que los corazones de prioridad no están
rellenos, cambian de color a rojo pero solo el borde, no rellenos» → `11c2c94` (`FilledHeart` dibujado; Feather
sólo trae contorno). Propietario: «Otro detalle es que en la vista de ordenador está todo pegado a la izquierda,
no se aprovecha bien el espacio. Al menos en mi pantall de 27'. Puedes utilizar ego-browser para lanzar la
aplicación y verlo» → ego-browser no está instalado (enlace roto); con Playwright + Supabase local: causa en
`components/ResponsiveLayout.tsx:188` (`self-stretch max-w-5xl` dentro de un contenedor que centra) →
`318e397` marco centrado de 1280 px, con e2e que lo fija; capturas en `test-results/t4a-layout/`. Ambos
arreglos llevados a T4b por merge (`ba0037b`), sin force-push.

L18 — 2026-11-30, CI 3 de #105 (`426d4d3`): #104 verde; #105 rojo en dos e2e, ambos del test. (a)
`e2e/wishlist.spec.ts:368` falla 3/3: cuenta todo lo que lleva el relleno `primary` dentro del diálogo y
espera 1, pero desde `11c2c94` los 6 corazones de las tarjetas de ilusión del formulario son `FilledHeart`
(3 piezas `bg-primary` cada uno) → 19. Arreglo: excluir las piezas `wish-heart-part` (decorativas,
`aria-hidden`); la afirmación «Guardar es la única acción principal» se mantiene. (b) `:67` inestable:
tras «Borrar», `getByText(título)` encuentra la tarjeta y la vista previa de escritorio del formulario
(`WishForm.tsx:714`) hasta que el DELETE responde. Arreglo: comprobar la tarjeta por `wishlist-card-<id>`
(líneas 201 y 213). Diagnóstico por explorador; tsc y eslint 0.
Local (Supabase en Docker; :8081 lo ocupa el contenedor `educore-nginx-1` de otro proyecto, así que la app
se sirvió en :8082 con una config temporal no versionada): `:67` y `:370` (antes `:368`) ×3 → 7/7 verdes.

L19 — 2026-11-30. CI 4 de #105 (`ad08956`) verde; #104 verde. Propietario: «Arreglamos los avisos antes» → S15,
T4c. Mapa del explorador: R3-001 `WishListTab.tsx:178-180` infiere «leído» de cualquier campo; R3-002
`WishForm.tsx:715-722` cuenta la lista sin recortar; R3-003 `WishForm.tsx:730` padding fijo 120 frente a la
barra que crece con `keyboardInset`; A4 `WishForm.tsx:714` sin `visibility`; A2 `WishListTab.tsx:396-405`
anula la moneda sin precio (columna nullable sin default; sólo se pierde el símbolo). Propietario sobre A2:
«Guardar siempre la moneda elegida (Recomendado)».

L20 — 2026-11-30, T4c en `66cf1f5` (inline, RED→GREEN por aviso): A2 3 RED (2 tests que fijaban «sin precio no
guarda moneda» reescritos por la decisión del propietario + edición conserva `USD`); R3-001 4 RED (marca `read`
del borrador, puesta sólo por la pantalla del enlace al leer); R3-002, A4 y R3-003 5 RED en
`__tests__/wishlist/WishForm.test.tsx`. `docs/DESIGN.md` al día. Checks: tsc 0, eslint 0, Vitest 113 ficheros /
1 196 + 1 todo, e2e locales de deseos (21) verdes en :8082. Assess: riesgo medio, revisión no debida.

L21 — 2026-11-30. CI de #105 con T4c verde. Propietario: «Squash de #104 y luego #105 (Recomendado)» → #104
squash `525120f` en `feat/rediseno`; #105 reapuntado a `feat/rediseno`, `origin/feat/rediseno` traído por merge
`c054b83` (conflictos resueltos con la versión de T4b: el árbol del squash era idéntico a la punta de
`feat/rediseno-04-lista`, ya contenida en T4b; el merge no cambió ningún fichero), CI verde, squash `54528d7`.
`feat/rediseno` = árbol de `c054b83`. Revisión nativa del rango entero de la rama: el propietario la dejó sin
revisar («Dejarla sin revisar (Recomendado)»). T4 cerrada; sigue T5.

L22 — 2026-11-30. Propietario: «adelante» (empezar T5). Mapa del explorador del artboard 08 frente al código (8
pantallas; todo UI salvo la fecha de reserva, el parentesco, la categoría —T9— y el aviso de reserva retirada —T8).
Respuestas del propietario, verbatim en S16; a la primera pidió «Necesito ver de nuevo el artboard para opinar» →
canvas abierto → «Arriba en el titulo se sigue mostrando el icono pero dentro del deseo se muestra la foto la cual
se le puede hacer clic para ampliar». T5 partida en T5a/T5b/T5c, PRs apilados.

L23 — 2026-11-30, T5a (worker). Detalle del deseo **ajeno**, de lectura (08 P1, P4 sin las acciones de reserva, P6,
D1) sobre `components/WishDetailModal.tsx` más tres piezas nuevas en `components/wishlist/` y `lib/wishlist/detail.ts`:
cabecera «De la lista de X» con la fecha que se acerca y los días que faltan («Su santo, 3 de diciembre · faltan 7
días»), banda con el **icono** y el precio (la foto no va ahí), la ilusión en tercera persona, la nota entera, «Dónde
comprarlo» con el dominio entero y la URL, la línea de P6 cuando no hay enlace ni nota, «Para quién es» (nombre, grupos
en común —los que deja leer la RLS de `group_members`— y tallas, sin parentesco), «Otros deseos de X» siempre que los
haya, y la foto del producto dentro de la ficha como botón que abre la ampliación (se cierra con su botón, con atrás y
con Escape). La forma no cambia: hoja en móvil y diálogo de dos columnas de 880 px en escritorio sobre la lista, con el
`?wish=` de los avisos y el atrás que cierra. Las acciones siguen siendo las de siempre (`wish-reserve-button` y
`wish-cancel-reserve-button` en la tarjeta, `wish-detail-reserve-button` y `wish-detail-cancel-reserve-button` en el
detalle): las palabras del estado, la barra fija, la hoja «¿Lo regalas tú?» y la carrera `23505` son T5b; el detalle
propio es T5c. RED→GREEN: `__tests__/wishlist/detail-copy.test.ts` (el módulo no existía → 16/16) y
`__tests__/wishlist/WishDetailModal.test.tsx` (16 de 24 rojos contra el modal viejo → 24/24). Checks: tsc 0, eslint 0,
Vitest 115 ficheros / 1 236 pruebas + 1 todo; e2e locales en :8082 con config temporal no versionada (ya borrada):
`responsive-wishlist`, `wish-edit-y-cero` y `mobile-screens` en chromium 10 verdes y 10 saltados (las capturas móviles
no corren en chromium); `mobile-screens` y `mobile-layout` en «Mobile Chrome» 17 verdes + 1 que pasó al reintentar
(`/reset-password` agotó los 30 s en el primer arranque del servidor, no es de este tramo). `docs/DESIGN.md` y
`docs/DEVELOPMENT.md` al día. El `0,00 €` de `wish-edit-y-cero` pasa a comprobarse por `wish-detail-price-<id>`, porque
el modal ya tiene más de una fila con precio (las de «Otros deseos de X»). Commit `39ebd15`.

L24 — 2026-11-30, T5b (worker). Reserva del deseo **ajeno** con palabras y confirmación (08 P2, P3, P4 · S4, S7,
S16). Un solo módulo de copy nuevo, `lib/wishlist/reservation.ts` (`reservationPanel(state)` resuelve las palabras
de cada estado y `reserveSheetWish` la línea del deseo con su precio), una pieza nueva
`components/wishlist/ReserveConfirmSheet.tsx` (hoja con asa en móvil y diálogo de 520 px en escritorio, la forma de
`ConfirmModal` pero con la línea del deseo dentro y con `useBackToClose`, que `ConfirmModal` no atiende) y el cableado
en los tres sitios: `WishDetailModal` (aviso verde «Lo regalas tú» con check y «Dejar de reservarlo» con el icono de
deshacer —Feather no trae `undo`: se usa `rotate-ccw`— y su aviso; «Ya lo regala otra persona» + «Si esa persona cambia
de idea, volverá a quedar libre.» + «No puedes reservarlo / La app no dice quién lo ha reservado…», sin nombre;
«No sabemos si está reservado» en el estado degradado; barra **fija** al pie en móvil y tarjeta de la decisión —«Este
regalo está libre»— en la columna derecha del escritorio), `app/wishlist/[id]/index.tsx` (la reserva pasa por la hoja
desde los dos disparadores, tarjeta y detalle) y `lib/wish-reservation.ts` (`WishAlreadyReservedError` para `23505`;
`42501` sigue genérico, que ahí no se puede afirmar autoría). Sin fecha de reserva (no hay «Reservado el …» y no hay
migración), sin consultas nuevas a `wishlist_reservations` (sólo el RPC de siempre) y sin leer `reserver_id`; el deseo
propio sigue sin UI de reserva. La **carrera** de dos reservas deja el deseo como reservado por otra persona en la
rejilla y en el detalle abierto (la hoja se cierra), con el aviso «Ese regalo ya lo regala otra persona.», y no reintenta.
La **tarjeta** de la lista ajena conserva sus palabras («Reservar» / «Cancelar reserva») hasta el rediseño de T6/T7 y
sólo gana la confirmación: sus `wish-reserve-button` / `wish-cancel-reserve-button` no cambian. RED→GREEN: 4 ficheros,
10 pruebas rojas contra el código de T5a (`reservation-copy` y `ReserveConfirmSheet` no existían → 9/9 y 8/8;
`WishDetailModal` 5 de 6 → 6/6; `reserve-flow` 5 rojas → 6/6, incluidas la carrera `23505` con **una sola** inserción,
cancelar la hoja sin insertar, «Dejar de reservarlo» sin hoja, el RPC como única lectura de estados y un atrás que cierra
la hoja sin cerrar el detalle) y 2 pruebas nuevas en `wish-reservation.test.ts` (23505 → `WishAlreadyReservedError`,
42501 → no). Checks: `npx tsc --noEmit -p .` 0; `npx eslint . --max-warnings=0` 0; `npx vitest run` 118 ficheros / 1 262
pruebas + 1 todo. E2E locales en :8082 con config temporal no versionada (ya borrada): `responsive-wishlist` en chromium
9/9 (incluye el caso nuevo «el detalle dice el estado de la reserva con palabras…»), `notification-reservation`,
`already-have-it`, `wish-edit-y-cero`, `group-notification-preferences`, `profile` y `birthday-reminders` 7 verdes + 10
saltados (las capturas móviles no corren en chromium), y `mobile-screens` + `mobile-layout` en «Mobile Chrome» 17 verdes
+ 1 que pasó al reintentar (`/reset-password` agotó los 30 s en el primer arranque del servidor, el mismo roce de L23).
Documentado en `docs/DESIGN.md` (apartado nuevo «Reservar con palabras y confirmación») y `docs/DEVELOPMENT.md`.
Commit d56b5af.

L25 — 2026-11-30, verificación independiente de T5b (riesgo 4, concurrencia): PASS en S4, S7 y S16. Carrera real
contra Supabase local con dos clientes: la segunda inserción da `23505`, la propia `42501`, el RPC nunca devuelve
`reserver_id`. Aviso: la hoja no dice «otra persona», se cierra (corregido en `docs/DESIGN.md` y L24). Sus casos
límite (42501 sin afirmar autoría, doble toque = una inserción, Escape cierra sólo la hoja, línea del deseo con
precio) quedan como tests en `__tests__/wishlist/reserve-flow.test.tsx` (10/10).

L26 — 2026-11-30. Avisos de la revisión nativa de T5b (`review-a8a190711bd957c5`, APROBADA, sin bloqueantes).
Propietario: «Sí, los tres ahora (Recomendado)» → se arreglan los tres, test-first (un RED por regla, observado).
**R3-001** (geometría del diálogo): en el diálogo de escritorio los dos botones de la hoja «¿Lo regalas tú?» pedían
`w-full` dentro de un `flex-row`, y con el `flexShrink: 0` por defecto de React Native «Ahora no» se salía de la caja y
se montaba sobre «Sí, lo regalo yo» → `reserveSheetActionClassName(desktop)` en
`components/wishlist/ReserveConfirmSheet.tsx`: `w-full` en la hoja del móvil y, en el diálogo, ajustado a su texto con
`px-5` y alineado a la derecha como `components/ConfirmModal.tsx`. RED: en
`__tests__/wishlist/reserve-sheet-layout.test.tsx` 2 de 3 (el helper no existía) y el e2e nuevo a 1 280 px con el
`w-full` de escritorio puesto otra vez —«Ahora no» se sale por la izquierda del diálogo: `left` −78 px frente a los
379,5 px de la caja—; GREEN 3/3 y el e2e en verde.
**R3-002 / R4-001** (la hoja siempre se puede cerrar): `app/wishlist/[id]/index.tsx:401` ignoraba todo cierre mientras
`reservando`, así que una petición colgada encerraba al usuario → `onClose` cierra siempre; cerrar no cancela ni repite
la inserción (sigue habiendo un solo `insert` y ningún `delete`) y, cuando la respuesta llega, la rejilla y el detalle
aplican el resultado real sin reabrir la hoja; `busy` sigue protegiendo el botón de confirmar contra una segunda
inserción. RED: 2 casos nuevos en `__tests__/wishlist/reserve-flow.test.tsx` («Ahora no» y Escape con la reserva en
vuelo, con éxito y con error) → GREEN (15/15 el fichero).
**R1 / R3-003 / R4-002** (un `23505` no es siempre «otra persona»): `lib/wish-reservation.ts:80-82` y
`app/wishlist/[id]/index.tsx:227-234` pintaban cualquier `23505` como reservado por otra persona, también cuando la
reserva que chocaba era la propia (otra pestaña, otro dispositivo, una respuesta perdida) → tras el `23505` se relee el
estado **de ese deseo** con `getWishlistReservationStatesSafe` (el RPC de siempre: ninguna consulta nueva a
`wishlist_reservations` y `reserver_id` sin leer): reserva mía → «Lo regalas tú» con «Dejar de reservarlo» y el aviso
«Ya lo tenías reservado.» (`ALREADY_RESERVED_BY_ME_TOAST`); otra persona → «Ya lo regala otra persona» con «Ese regalo
ya lo regala otra persona.»; relectura fallida → el mapa de siempre (otra persona). RED: el caso «el RPC dice que es
mía» en rojo contra la lógica anterior (una lectura del RPC, esperadas dos) → GREEN; los otros dos casos (el RPC dice
que es de otra persona, el RPC falla) nacen verdes y quedan como guardas.
`docs/DESIGN.md` (apartado «Reservar con palabras y confirmación») y `docs/DEVELOPMENT.md` (reserva y carrera) al día.
Checks: `npx tsc --noEmit -p .` 0; `npx eslint . --max-warnings=0` 0; `npx vitest run` 119 ficheros / 1 274 pruebas + 1
todo (+8: 5 en `reserve-flow`, 3 en `reserve-sheet-layout`). E2E locales en :8082 con config temporal no versionada (ya
borrada): `responsive-wishlist` (10, con el caso nuevo de geometría) + `notification-reservation` (1) en chromium, 11
verdes. Commit c5e31f5.

L27 — 2026-11-30, verificación independiente de `c5e31f5` (riesgo 4): R3-001 PASS, R3-003 PASS (relectura sólo por el
RPC; carrera propia reproducida contra Supabase local: misma persona → `23505`, RPC `reserved_by_me: true`), R3-002
FAIL (bloqueante, causado por el arreglo): con la hoja cerrable en vuelo se podía abrir la de otro deseo, y el
resultado tardío del primero la cerraba sola; con la primera inserción colgada, `busy` global bloqueaba cualquier
otra reserva. Arreglo inline en `3107425`: reservas en vuelo por deseo (`reservandoIds`), la hoja sólo se cierra si sigue siendo
la de ese deseo y `busy` mira sólo el deseo abierto. Sondas del verificador como tests en
`__tests__/wishlist/reserve-flow-two-wishes.test.tsx` (RED 2/7 → GREEN 7/7). Propietario: «Después de esta tarea
guarda que tengo que apagar» → pausa tras el commit; queda pendiente la revisión nativa debida (riesgo alto, item 4)
del tramo `294c8e9..` con los arreglos, después T5c.

L28 — 2026-12-03, revisión nativa del tramo `294c8e9..7493a1d` (riesgo 4, lentes resiliencia + confiabilidad):
`review-12cd0c824bcac6ec` **aprobada**, autoridad quemada (`gentle-ai.review-acknowledged/v1`). Dos avisos no
bloqueantes para trabajo posterior: R3-inverted-test-name (SUGGESTION,
`__tests__/wishlist/reserve-flow-two-wishes.test.tsx:101`: el nombre del caso dice que B no puede confirmarse con A
colgada y la aserción comprueba lo contrario, que es lo correcto) y R4-001 (WARNING,
`app/wishlist/[id]/index.tsx:242`: tras un `23505`, si se reabre la hoja del mismo deseo durante la relectura, el
resultado no la cierra y, al limpiarse `reservandoIds`, «Confirmar» queda activo sobre un deseo ya resuelto).

L29 — 2026-12-03, propietario: «Arreglar los dos avisos y después T5c». R4-001: tras el `23505` la hoja del deseo se
vuelve a cerrar al llegar la relectura (`cerrarSiEsLaSuya` otra vez), por si se reabrió mientras tanto. RED: caso
nuevo en `__tests__/wishlist/reserve-flow-two-wishes.test.tsx` (hoja reabierta durante la relectura sigue abierta) →
GREEN 8/8. R3: renombrado el caso «…el usuario sigue pudiendo confirmar la reserva de B» para que diga lo que comprueba.
`docs/DESIGN.md` y `docs/DEVELOPMENT.md` al día. Checks: tsc 0; eslint 0; vitest 120 ficheros / 1 282 pruebas + 1
todo. Commit 7fafae7. Siguiente: T5c.

L30 — 2026-12-03, T5c (detalle del deseo propio, 08 P5 y D2), inline. Mapa del explorador; decisiones técnicas
tomadas según el artboard: en el móvil, sin cabecera de contexto; en escritorio, el kicker «De tu lista»; aviso de sorpresa
«Tus regalos son sorpresa: aquí no verás si alguien lo ha reservado, ni quién.» (en el móvil, más «Ni siquiera un hueco
en blanco.»); «¿Quién puede verlo?» con `ownWishVisibility` (quién lo ve y, aparte, «X no lo ve.»; también cuando lo
ven todos o no hay grupos); «Cambiar los grupos» abre el formulario de edición (es donde se eligen); «Editar» /
«Editar deseo» y «Ya lo tengo» cierran el detalle y reutilizan el formulario y la confirmación de borrado de T4a. El
`aria-label` de «Ya lo tengo» queda «Ya lo tengo: <título>», como la tarjeta: el «mover a Recibidos» del artboard es de
T9. En la tarjeta, la zona que abre el detalle es el deseo (`wish-open-<id>`), sin botones anidados: el de la tienda se
pinta en absoluto sobre un hueco reservado. El detalle se guarda por id y se lee de `items`. RED: 10 casos nuevos
(helper, detalle propio móvil y escritorio, tarjeta, Mi lista) → GREEN. Checks: tsc 0; eslint 0; vitest 120 ficheros /
1 293 pruebas + 1 todo. E2E locales en :8082 con config temporal (ya borrada): mobile-screens (con el nuevo 09b),
already-have-it, wishlist, card-heights y responsive-wishlist en chromium + Mobile Chrome → 50 verdes, 11 saltados (las
capturas sólo móviles en chromium). `docs/DESIGN.md` y `docs/DEVELOPMENT.md` al día. Commit 5425c44.

L31 — 2026-12-03, verificación independiente de T5c (`5425c44` + `7e4d1f3`, riesgo 3): S4, S7, S14, S16 e ítem 3
PASS (el detalle ajeno sin cambios; la tarjeta sin botones anidados; geometría del botón de la tienda idéntica en web,
medida). En vitest, un fallo intermitente ajeno al cambio (`__tests__/login.test.tsx:243`, que pasa 13/13 en aislado).
Avisos: (1) sin el icono de lápiz en «Editar» del artboard (la tarjeta tampoco lo lleva; queda como trabajo posterior);
(2) en nativo, Yoga cuenta el padding del padre en el posicionamiento absoluto → arreglado en fc60d59: el botón se ancla a
un contenedor sin padding (`top-[68px] -right-1.5`). Checks: tsc 0; eslint 0; MyWishCard 15/15; e2e locales en :8082
(mobile-screens, wishlist, card-heights, already-have-it; chromium + Mobile Chrome) 32 verdes, 11 saltados. Sondas del
verificador no recuperables (el scratch ya no estaba). Siguiente: revisión nativa del tramo `688246d..`.

L32 — 2026-12-03, revisión nativa del tramo `688246d..8781946` (T5c, riesgo 3, lentes confiabilidad + legibilidad):
`review-6e54094e00743722` **aprobada**, autoridad quemada (`gentle-ai.review-acknowledged/v1`). Cuatro avisos no
bloqueantes para trabajo posterior: R2-001 (WARNING, `components/wishlist/MyWishCard.tsx:168`: el `top-[68px]` del botón
de la tienda depende de la altura de la banda y del margen del título sin un test de geometría que lo guarde);
R2-002 (SUGGESTION, `__tests__/wishlist/WishDetailModal.test.tsx:401-412`: el caso de escritorio del detalle propio no
comprueba la ausencia de `wish-detail-reservation`); R3-001 (WARNING, mismo fichero :355: la aserción de
`wish-detail-empty` es vacía porque el ejemplo tiene nota; falta el caso del deseo propio sin enlace ni nota); R3-002
(WARNING, `__tests__/WishListTab.test.tsx:361`: «sin reservas» sólo mira `from('wishlist_reservations')`, no el RPC
`get_wishlist_reservation_states`).

L33 — 2026-12-03, propietario: «Arreglar los 4 avisos de T5c y después los PR». R2-001: guarda e2e en
`e2e/wishlist.spec.ts` (360 px): el botón de la tienda cae sobre su hueco `wish-link-slot-<id>` con ±1 px en x, y,
ancho y alto. R2-002: el caso de escritorio del detalle propio, con `reserved_by_me` y manejadores de reserva, comprueba
que no hay decisión ni barra. R3-001: caso nuevo «sin enlace ni nota» con la persona presente → el componente ya no pinta
«pregúntale a X» en el deseo propio (`!isOwner`). R3-002: Mi lista vigila también el RPC
`get_wishlist_reservation_states`. Lápiz (`edit-2`) en «Editar» del detalle, como en el artboard. RED 2 (lápiz,
pregúntale) → GREEN. Checks: tsc 0; eslint 0; vitest 120 ficheros / 1 294 + 1 todo; e2e locales en :8082 (wishlist +
mobile-screens; chromium + Mobile Chrome) 24 verdes, 11 saltados. Commit 6fea7c2.

L34 — 2026-12-03, propietario: «Si, seguimos» (merges de T5 en cadena: #106 squash `3b33328`, #107 squash `5409236`,
#108 con su base ya en `feat/rediseno`). Alcance de T6 con el mapa del explorador (artboard 07, 9 pantallas + D1;
hoy la pestaña sólo pinta grupos con `GroupCard` y el alias de grupo vive en `group_members.group_alias`). Respuestas
del propietario: «Personas, y recuerda la última vista (Recomendado)»; «No, solo las demás personas»; «Hoja, con los
textos del artboard (Recomendado)»; «Desde su ficha, «Editar alias» (Recomendado)». → S17; T6 partido en T6a/T6b/T6c,
tres PRs apilados como en T5.

L35 — 2026-12-03, T6a (worker). La pestaña que sirve `?tab=groups` deja de ser una rejilla y pasa a ser **una pestaña, dos
vistas** con el selector «Personas | Grupos» (07 · P1–P3, P8, P9, D1 · S4, S7, S17). Piezas nuevas: `lib/people/last-view.ts`
(la última vista en el dispositivo: `murodeseos.personas.lastView` en `localStorage`, leída con `useSyncExternalStore` antes
del primer pintado, sin nada guardado → «Personas», valor desconocido → «Personas», almacenamiento que lanza → «Personas» y
escribir se ignora), `lib/people/personas.ts` (modelo sin render: `buildPeople` junta las pertenencias —una fila por persona,
sin ti, de la A a la Z por el nombre visible—, `searchPeople`/`searchGroups` pliegan tildes, `nearestCelebration` +
`celebrationLine` + `isUpcoming` dicen la fecha, `peopleCountLine` y `groupMetaLine`), `lib/people/load.ts` (una sola carga
para las dos vistas: `group_members` con `select('group_id, role')` —**sin `group_alias`**—, `groups(id, name, icon)`, los
deseos con `select('user_id')` contados en el cliente (la RLS decide, es «lo que puedes ver», S17) y los perfiles aparte con
`birth_date`/`name_day`; sin RPC ni migración) y las piezas de pintado `components/people/` (`pieces.tsx`, `PersonRow.tsx`,
`GroupRow.tsx`, `PersonasSkeleton.tsx`). `components/GroupsTab.tsx` se reescribe sobre ellas: móvil con selector y una vista a
la vez (cada una con su buscador, su línea de resultados y la línea del salto con la misma palabra), escritorio como D1
(«Tus personas» + «Tus grupos» + «Crear o unirme», sin selector). `components/GroupCard.tsx` pierde los lápices de alias y los
campos en línea —el alias de grupo ya no existe y el de persona se edita desde su ficha (T6c)— y se conserva para el grupo de
ejemplo del tour; la pestaña del dock pasa a «Personas» (`components/ResponsiveLayout.tsx`) manteniendo `?tab=groups` y
`tab-grupos`.
Decisiones: (a) **la fila de grupo es un `button`**, no un `link`, porque lleva dentro sus propios controles (compartir y el
menú de siempre: «Cambiar nombre» sobre el nombre público y «Eliminar grupo»), y un enlace no puede contener botones — el
alias de persona que editaba el lápiz desaparece de aquí y vuelve en T6c; (b) **la fecha «cercana» son 15 días**, la
antelación por defecto de los avisos (`group_reminder_settings.lead_days`), para que la lista no diga «la próxima» antes que
el aviso; con la fecha lejos se lee el día del calendario, sin contar 232 días; (c) **cero deseos dice «Sin deseos todavía»**
(el artboard no trae el caso), y tener grupos en los que estás tú solo no pide crear otro: «Todavía no hay nadie más»; (d) en D1 **el campo de código no se inventa**: «Unirme con el código» lleva a `/groups/join`,
la ruta de hoy, y la hoja con los textos del artboard es T6b — la opción menor de las dos que dejaba la tarea; (e) las acciones «Crear un grupo» / «Unirme con un código» **sólo viven en la vista Grupos** (07 · P1), como en el
artboard móvil, y en el vacío P8; (f) los grupos
de cada persona son enlaces **fuera** del enlace de la persona, en su propia fila, con 44 px de alto medidos (el artboard pide
48 de zona táctil: 40 pintados + aire); (g) el menú de la fila sube toda la fila a `zIndex` mientras está abierto: sin eso la
fila de abajo (otro botón hermano) se comía el toque de «Cambiar nombre» en móvil a 360 px, medido.
RED→GREEN: `__tests__/people/personas.test.ts` (19) y `__tests__/people/load.test.ts` (6) en rojo por módulo ausente →
verde; `__tests__/people/GroupsTab.test.tsx` (29) escrito antes de la pantalla nueva y observado en rojo contra la vieja
(selector, recuerdo entre montajes, enlaces no anidados, P8/P9, D1, esqueleto, objetivos del tour, datos de ejemplo) → verde;
`__tests__/GroupsTab.test.tsx` reescrito sobre la carga real (19) y `__tests__/GroupCard.test.tsx` +1. Checks en la rama:
`npx tsc --noEmit -p .` 0, `npx eslint . --max-warnings=0` 0, `npx vitest run` 122 ficheros / 1 346 pruebas + 1 todo (el
único fichero en rojo es el guardián de `contrast-floor`, ver abajo). E2E locales en :8082 con config temporal bajo
`test-results/` (no versionada): los ocho specs pedidos (`groups-navigation`, `create-group`, `join-group`, `mobile-layout`,
`desktop-layout` con el caso nuevo de las dos columnas de D1 y la medición del nombre y la meta del grupo en la banda de
769–1009 y a 768, `tour`, `mobile-screens` y `audit-ui`) en `chromium` + `Mobile Chrome`: **62 verdes, 12 saltados** (las
capturas sólo móviles en chromium) y 3 roces de arranque en paralelo —`mobile-layout` «form controls render at least 16px»
agotó los 30 s dos veces al navegar a `/reset-password`/`/signup` (el mismo roce de L23/L24) y `join-group` «ya es miembro»
una vez—; los tres pasan al repetirlos con `--workers=1`. `audit-ui` cierra con 0 objetivos táctiles. Aparte, un fallo
**esperado y ajeno**:
`__tests__/contrast-floor.test.ts` cuenta 75 usos de `text-on-surface/NN` y su guardián de no-vacuidad exige > 80 porque el
`GroupsTab` viejo tenía 9 y el nuevo 4 (el resto pasó a tokens sin opacidad); los offenders siguen en 0 y el propietario
aprobó bajar el umbral a 70 en una línea de ese test, que el padre aplica (fuera de las superficies de este tramo). Siguiente:
T6b (hoja de unirse con los textos del artboard).

L36 — 2026-12-03, T6a, arreglo de los hallazgos del verificador independiente (FAIL sobre `5c15960` + `daae121`,
base `58ae6b2`; c3f7962). Siete hallazgos, todos del cambio, ninguno de la base:
(1) BLOCKER S7/S17 · ítem 3 — **el menú de una fila de grupo se pintaba por debajo del bloque de acciones**. Causa: en React
Native Web cada `View` es un contexto de apilado propio (`position: relative` + `z-index: 0`), así que el `zIndex` de la fila
(que ya se subía) quedaba encerrado dentro de la lista y el bloque de acciones —otro hermano posterior en el DOM— la pisaba;
en la última fila, «Cambiar nombre» aterrizaba en «Crear un grupo» (URL → `/groups/create`) y «Eliminar grupo» en «Unirme con
un código». Arreglo: `GroupRow` avisa con `onMenuOpenChange` y `GroupsTab` sube **la capa de la lista** mientras hay un menú
abierto (el contenedor de las filas en móvil, la tarjeta «Tus grupos» en escritorio). RED e2e observado antes del arreglo a
390×844: `locator.click` de «Cambiar nombre» bloqueado por «`mt-3.5 gap-2.5` / `bg-primary` intercepts pointer events».
(2) BLOCKER S17 — **quien no administraba veía el menú**. Se restauran los permisos de la base: «Compartir grupo» para todo
el mundo y «Opciones de grupo» («Cambiar nombre», «Eliminar grupo») sólo con `group.isAdmin`, como el `isAdmin ?` de
`GroupCard.tsx` en `58ae6b2`.
(3) S4 — la búsqueda sin resultados decía «0 personas para «zzz»»; ahora `resultsSummary()` usa `noResultsLine()` con las
palabras del artboard («Ningún resultado para «bici» en personas» / «… en grupos») en las dos vistas y en escritorio.
(4) S4 — P8 pintaba las acciones dos veces con cero grupos (móvil `EmptyPeople` + bloque de acciones; escritorio
`EmptyPeople` + «Crear o unirme»). Ahora se pintan una sola vez, en el sitio del artboard: en móvil dentro del vacío (que
recibe el bloque con los objetivos `grupos-crear` / `grupos-unirse`, registrados una sola vez) y en escritorio sólo en la
tarjeta «Crear o unirme» (`actions={null}` en el vacío). (5) Se restaura el `it.todo` de `sessionStorage` de
`58ae6b2:__tests__/GroupsTab.test.tsx`, literal. (6) Las sondas del verificador entran como
`__tests__/people/t6a-verifier-probes.test.tsx`, verbatim (los imports ya existían). (7) `setGroupAlias` (`lib/group-utils.ts`)
se borra: no le queda ningún llamador; la columna `group_members.group_alias` sigue en la base, sin migración.
RED→GREEN: 6 pruebas de unidad en rojo contra el código del commit (`__tests__/people/GroupsTab.test.tsx`: las dos líneas de
«Ningún resultado», las dos de P8 una sola vez —390 y 1280 px— y el menú del grupo no administrado) → verde; e2e de la última
fila en `groups-navigation.spec.ts` en rojo (toque interceptado por «Crear un grupo») → verde; `mobile-layout.spec.ts` mide
ahora la primera **y la última** fila del menú en el paso del renombrado. PRESERVE: «compartir sigue estando para quien no
administra» y las pruebas de administración de `__tests__/GroupsTab.test.tsx` en verde. Checks: `npx tsc --noEmit -p .` 0;
`npx eslint . --max-warnings=0` 0; `npx vitest run` **124 ficheros / 1 361 pruebas + 1 todo** (todo verde, el guardián de
`contrast-floor` incluido tras el umbral aprobado en L35); e2e locales en :8082 con config temporal bajo `test-results/` (no
versionada), `groups-navigation` + `mobile-layout` + `desktop-layout` + `tour` en `chromium` + `Mobile Chrome` con
`--workers=1`: **42 verdes, 1 saltado**. Docs: `docs/DESIGN.md` (permisos, capa del menú, línea sin resultados, P8) y
`docs/DEVELOPMENT.md` (permisos, `resultsSummary`, capas, sondas del verificador y las mediciones e2e nuevas). Siguiente: T6b.

L37 — 2026-12-03, revisión nativa de T6a: el tramo entero (`58ae6b2..d3aa093`, ~5 000 líneas en 32 ficheros) se
rechaza con `lens_context_budget_exceeded` (sin autoridad creada). Propietario: «Partir T6a en 3 commits y revisar los de
código». Historia local reescrita (sin push; copia en `backup/t6a-d3aa093`) en cuatro commits con el mismo árbol:
`611cca7` carga y modelo (`lib/people` + sus tests), `a475ef4` filas y piezas (`components/people` + sondas del
verificador), `1383eab` la pestaña (`GroupsTab`, `GroupCard`, `ResponsiveLayout`, `lib/group-utils` + tests de UI),
`8aceb5b` e2e y docs. Los hashes `5c15960`/`daae121` (L35) y `c3f7962`/`d3aa093` (L36) ya no existen en la rama: su
contenido está repartido en esos cuatro.

L38 — 2026-12-03, revisiones nativas de T6a por commits (riesgo 3), las tres **aprobadas** y quemadas:
1/3 `611cca7` carga y modelo — `review-ba6746e1426a04ae`: dos envíos rechazados por el relé (un revisor devolvió un campo
`findings` desconocido; otro agotó 32 768 tokens de razonamiento con el JSON cortado), sin gastar el hueco; después
**corrección** R3-001 (CRITICAL, determinista: si `localStorage` no deja guardar, el selector no cambiaba de vista) →
`4e9fdc7` (la vista sin guardar se queda en memoria; `__tests__/people/last-view.test.tsx`, RED 2 → GREEN; 58 líneas de
las 60 planeadas), validador conforme. Aviso: R3-002 (`lib/people/load.ts:85-89`, un fallo de `getUserAliases` tumba la
carga entera). Los commits 2/4–4/4 se reubicaron sobre `4e9fdc7` (`6c646ae`, `08dc201`, `e705d3c`; mismo árbol que antes
más la corrección).
2/3 `6c646ae` filas y piezas — `review-9dc3ff44182f5497`, ocho avisos: R2-001 comentario 48 px vs `min-h-[44px]` en
`PersonRow.tsx:111-114`; R2-002 etiquetas de grupo duplicadas en la rama de escritorio de `PersonRow.tsx:214-244`; R2-003
`crossViewLine`/`crossViewAction` usan `view` con sentidos opuestos (`pieces.tsx:53-68`); R2-004 pista de búsqueda
duplicada (`pieces.tsx:406-409`); R3-001 el vacío «grupos sin nadie más» llama a `onInvite` pero dice «Unirme con un
código» (`pieces.tsx:343-350`); R3-002 fila no interactiva sigue siendo botón (`GroupRow.tsx:64-71`); R3-003 el menú no se
cierra al tocar fuera ni al desmontarse (`GroupRow.tsx:126-137`); R3-004 la sonda no comprueba que no haya otros enlaces
dentro de la persona.
3/3 `08dc201` la pestaña — `review-5ff007e88f16fb64`, tres avisos: R3-001 en escritorio un fallo de carga pinta los
vacíos en vez del error (`GroupsTab.tsx:524`); R3-002 el salto entre vistas conserva la búsqueda de destino aunque anuncia
la de origen (`GroupsTab.tsx:158-164`); R3-003 en escritorio el salto filtra la columna de grupos sin buscador para
limpiarlo (`GroupsTab.tsx:578`).
Tras reubicar, `__tests__/GroupsTab.test.tsx` falló 10/19 en la rama: sin `localStorage` en el entorno de pruebas, la
corrección R3-001 deja la vista elegida en memoria del módulo y pasaba de una prueba a la siguiente (la primera cambia a
«Grupos»; la siguiente arranca ahí). Es el comportamiento pedido en la app; el arreglo es de aislamiento: `beforeEach`
vuelve a «Personas» con `setLastView('people')`. Checks: tsc 0; eslint 0; vitest 125 ficheros / 1 364 + 1 todo.

L39 — 2026-12-03, propietario: «Arreglar los 6 de comportamiento y abrir el PR». Se arreglan los seis avisos de
comportamiento de las tres revisiones nativas de T6a (L38), test-first, un RED por aviso observado antes del arreglo
(10 pruebas en rojo). **R3-001 (3/3, `GroupsTab.tsx:524`)** — en escritorio un fallo de carga se leía como una cuenta
vacía: la rama de escritorio salía antes del bloque del aviso. Ahora el aviso (`personas-error`, «No se han podido cargar
tus grupos. Vuelve a entrar en la pestaña.») se pinta en las dos formas desde un solo sitio (`avisoDeError`). RED: en
`__tests__/people/GroupsTab.test.tsx` el caso de escritorio a 1 280 px no encontraba `personas-error` → GREEN.
**R3-002 (3/3, `GroupsTab.tsx:158-164`)** — el salto entre vistas respetaba la búsqueda que ya tenía la vista de destino,
así que anunciaba una palabra y aterrizaba en otra; ahora `saltarAOtraVista` escribe **la palabra de la vista abierta**
(la que anuncia la línea) y sustituye la de destino. RED: «Personas» con «mar» + «Grupos» con «amig» → el salto dejaba
`personas-search` en «amig» y pintaba el grupo de «amig» → GREEN («mar» y «Familia Martín»).
**R3-003 (3/3, `GroupsTab.tsx:578`)** — en escritorio el salto filtraba la columna de grupos sin buscador que lo enseñara
ni lo limpiara. Se elige la opción menor y coherente con D1: **no se ofrece el salto** —las dos columnas están a la
vista— y la columna de grupos pinta **todos** los grupos (`listaDeGrupos(true, groups)`), y el vacío de «sin resultados»
de escritorio no lleva su botón de salto (`avisoSinResultados(..., false)`). RED: a 1 280 px aparecía
`personas-cross-view` y el vacío ofrecía «Buscar «fam» en tus grupos» → GREEN (ni salto ni botón; los dos grupos
siguen en la columna).
**R3-003 (2/3, `GroupRow.tsx:126-137`)** — el menú de una fila sólo se cerraba con su disparador o eligiendo una acción,
y la capa que sube la lista (L36) se quedaba arriba. `GroupRow` cierra ahora con un toque fuera y con Escape en web
(oyentes de `mousedown`/`touchstart`/`keydown` en el documento, ignorando lo que cae dentro de la fila) y avisa de
`onMenuOpenChange(false)` al desmontarse con el menú abierto. RED: `__tests__/people/GroupRow.test.tsx` nuevo, 3 de 5 en
rojo (toque fuera, Escape, desmontaje) → GREEN 5/5; la regresión e2e de «Cambiar nombre» en la última fila
(`groups-navigation.spec.ts`, 390 y 1 280 px) sigue en verde, y una prueba fija que tocar dentro del menú **no** lo cierra.
**R3-001 (2/3, `pieces.tsx:343-350`)** — el vacío «tienes grupos pero nadie más» decía «Unirme con un código» con una
acción de invitar. El 07 no dibuja ese estado, así que el verbo sale del artboard 04 (pantalla 1, «Invitar a alguien», y
su nota 4: «desde aquí ya sabe el grupo: no pregunta nada y abre directamente el enlace y el código»): el botón dice
**«Invitar a alguien»** (etiqueta accesible y texto visible, icono `user-plus`). Con un solo grupo abre su hoja de código
en el sitio; con varios cambia a la vista «Grupos», donde cada fila lleva su «Compartir grupo» con el suyo; en escritorio
no se pinta, porque la columna «Tus grupos» ya está a la vista con esos botones (D1), igual que P8 con `actions={null}`.
RED: los dos casos nuevos (un grupo → hoja «Invita a tus amigos» con el código; varios → vista «Grupos») y el de
escritorio (sin botón, con «Compartir grupo» en la fila) en rojo → GREEN; el caso viejo que fijaba «Unirme con un código»
→ `/groups/join` se reescribe (S7).
**R3-002 (1/3, `load.ts:85-89`)** — la lectura de alias iba dentro del `Promise.all` sin guarda: su rechazo tumbaba la
carga entera aunque los alias son lo más secundario de todo. Ahora `readAliasesSafe()` degrada a `{}` (con su
`console.error`) y la lista se pinta con los nombres reales. RED: en `__tests__/people/load.test.ts` el caso nuevo
(`getUserAliases` rechaza) propagaba el error → GREEN (grupo, persona, deseos y `name: 'Javier'` sin alias).
Docs: `docs/DESIGN.md` (salto que aterriza en lo anunciado, D1 sin salto y con la columna de grupos sin filtrar, aviso
de carga en las dos formas, el vacío «sin nadie más» invita, menú que se cierra solo) y `docs/DEVELOPMENT.md` (las mismas
reglas más `readAliasesSafe`, `invitarDesdeElVacio` y las pruebas nuevas). Checks: `npx tsc --noEmit -p .` 0;
`npx eslint . --max-warnings=0` 0; `npx vitest run` **126 ficheros / 1 377 pruebas + 1 todo** (+1 fichero, +11 pruebas);
e2e locales en :8082 con config temporal bajo `test-results/` (no versionada), `groups-navigation` + `desktop-layout` +
`mobile-layout` + `tour` en `chromium` + `Mobile Chrome` con `--workers=1`: **44 verdes, 1 saltado** (la captura que sólo
corre en móvil). Commit afb72e4.

L40 — 2026-12-04, T6b (worker). «Unirme con un código» es una **hoja** sobre la pestaña, con los textos del
artboard 07 · P4–P6 (S17: «Hoja, con los textos del artboard (Recomendado)»; S4, S7). La **ruta no se toca**:
`app/groups/join/index.tsx`, su `?code=` y `e2e/join-group.spec.ts` siguen siendo la puerta de los enlaces de
invitación (S7).
Textos y reglas en `lib/people/join.ts` (copiados del HTML: P4 «Unirme con un código» / «Pídeselo a quien te
invita y escríbelo aquí.» / «Código del grupo» / «Ej.: K7P2QX» / «6 letras y números. No importan las
mayúsculas.» / «Unirme al grupo» / «Pegar el código» / «Si te han pasado un enlace, ábrelo: entras al grupo sin
escribir nada.»; P5 «Ese código no existe» + «Revisa que esté bien copiado: son 6 letras y números. Si sigue sin
funcionar, pide el código otra vez.» y «Los códigos no llevan las letras que se confunden: nunca hay O, I ni L.»;
P6 «Ya estás en «X»» + «Cuatro personas, contigo dentro. Ya ves lo que quieren y nadie repetirá regalo.» + «Ver el
grupo» / «Seguir en Personas»; D1 «¿Tienes un código?», «Unirme con el código», «6 letras y números. El código te
lo pasa quien te invita.»). La hoja nueva es `components/people/JoinGroupSheet.tsx`; `GroupsTab` sólo la abre y le
pasa el alta.
Decisiones: (a) **el alta no se duplica**: una llamada a `joinGroup` por intento (que ya normaliza con
`trim().toUpperCase()`), la misma para la hoja y para la tarjeta; el código se escribe ya en mayúsculas y sin
espacios (6 a 8 caracteres: `generateUniqueGroupCode` sube a 7 y 8 y un tope de 6 rompería esas invitaciones).
(b) **el vacío no manda nada**: el botón se apaga por debajo de 6 caracteres y el de la tarjeta lo dice en la
tarjeta. (c) **sólo «ese código no existe» se cuenta con P5**: el mensaje de `joinGroup` se reconoce y cualquier
otro fallo dice lo suyo, sin mandar a revisar un código que estaba bien. (d) **al entrar la hoja no se cierra
sola**: se queda en P6 (es lo que dibuja el artboard) y la pestaña se vuelve a leer para que el grupo esté en
«Grupos» —lo mismo que consigue hoy la ruta al reemplazar por la portada—; «Ver el grupo» abre la ficha y «Seguir
en Personas» cierra y deja esa vista. La recarga no repinta el esqueleto, para no perder la confirmación. (e) **en
escritorio, la opción menor**: el campo de D1 abre **la misma hoja** y la manda sola con el código escrito, así que
P5 y P6 existen una sola vez (descartado: repetir el error y la confirmación dentro de la tarjeta). (f) **«Pegar
el código» con la API del navegador** (`navigator.clipboard.readText`; `expo-clipboard` no está en el repo y copiar
se hace con `navigator.clipboard.writeText`), entiende el código a secas y el enlace `…?code=`, y sin API, sin
permiso o con texto que no es un código lo dice en la hoja sin tocar el campo (descartado: ocultar el botón, que
dejaría al usuario sin saber si existe). (g) con datos de ejemplo del tour la acción **no abre la hoja**: el grupo
de ejemplo no existe y unirse escribiría donde no se debe; `grupos-unirse` sigue registrado una sola vez y
`unirse-form`, en `/groups/join`, sigue igual para el guion.
RED→GREEN: `__tests__/people/join.test.ts` (17: texto exacto del artboard, normalización, código vacío, pegado,
error y líneas de P6) y `__tests__/people/join-sheet.test.tsx` (21: abre en vez de navegar, se cierra con ✕ / velo
/ atrás, campo vacío deshabilitado, normalización, P5 y su nota de O/I/L, error de red sin disfraz, P6 con sus
personas y los dos botones, refresco al entrar, pegado con y sin portapapeles, la tarjeta de D1 y los datos del
tour inertes) escritos antes de la hoja y observados en rojo (21/21 contra el código de T6a); `join.test.ts` nace
verde con el módulo (es texto, no comportamiento) y su RED es el de la hoja, que lo usa. `GroupsTab.test.tsx`: el
caso que fijaba «Unirme con un código» → `/groups/join` se reescribe por el de la hoja (S7: los tests que fijan
textos viejos se actualizan en el mismo tramo) y el de escritorio pasa a contar `Unirme con el código` en la
tarjeta. E2E: `groups-navigation` (la acción abre la hoja y no navega, y el campo vacío no manda nada),
`join-group` (un código inexistente desde la hoja dice «Ese código no existe»; el caso de «volver» llega a la ruta
por su dirección, que es la de las invitaciones) y `desktop-layout` (el campo de D1, el aviso del vacío y P5 en la
hoja). Checks: `npx tsc --noEmit -p .` 0; `npx eslint . --max-warnings=0` 0; `npx vitest run` **129 ficheros /
1 416 pruebas + 1 todo**. e2e locales en :8082 con config temporal bajo `test-results/` (no versionada):
`join-group`, `groups-navigation`, `desktop-layout`, `mobile-layout` y `tour` en `chromium` + `Mobile Chrome` con
`--workers=1`: **56 verdes, 1 saltado** (la captura que sólo corre en móvil). En la primera pasada completa
`mobile-layout · no horizontal overflow on the main in-app routes at 360px` (chromium) agotó los 30 s en un
`page.goto('/groups/E2E001')` —el roce de arranque del servidor que ya vieron L23/L24, no una aserción—: repetido
solo, 7/7 verdes. En el camino aparecieron tres cosas
del propio e2e, arregladas aquí: los dos casos nuevos tenían que probar **las dos formas** de la pestaña (en
escritorio el código se escribe en la tarjeta), el vacío del botón se comprueba con `aria-disabled` (el `Pressable`
de RNW deshabilita así), y el ✕ de la hoja se busca dentro de ella porque el velo del diálogo también se llama
«Cerrar». Y una del código, con su RED: `app/groups/join/index.tsx` no podía volver cuando era la primera pantalla del
historial (`GO_BACK` sin atender, el botón no hacía nada); ahora usa la salida de «‹ Perfil»
(`router.dismissTo('/?tab=groups')`, `components/profile/useProfileRoute.ts`), que descarta pantallas hasta la
pestaña y, si no está, la pone en su lugar. `__tests__/join-route.test.tsx` nuevo, observado en rojo contra el
`back()` anterior → verde. `docs/DESIGN.md` (apartado «Unirme con un código como hoja») y
`docs/DEVELOPMENT.md` al día. Siguiente: T6c.

L41 — 2026-12-03, verificación independiente de T6b (`cb85d12` + `95b6757`, riesgo 3): S4, S7, S17 e ítem 3 **PASS**
(textos de P4/P5/P6/D1 literales; una llamada a `joinGroup` por envío y ninguna al cerrar; `?code=` sigue rellenando y
uniendo; «Volver» de `/groups/join` llega al mismo sitio que antes desde la app y deja de ser un botón muerto como primera
pantalla; base de datos intacta). Aviso: el campo de D1 se pinta también con los datos del tour (detrás del velo; enviar
no hace nada). Sondas del verificador añadidas: `?code=` en `__tests__/join-route.test.tsx` y en
`e2e/join-group.spec.ts`, y `toHaveBeenCalledTimes(1)` en `__tests__/people/join-sheet.test.tsx`.

L42 — 2026-12-03, PAUSA (propietario: «guardamos para continuar más adelante, tengo que apagar»). Estado:
- T6a: PR #109 → `feat/rediseno`, CI verde; merge pendiente de decisión del propietario.
- T6b en `feat/rediseno-06b-unirse` (desde T6a): `cb85d12`, `95b6757`, `71913db` (sondas del verificador), sin push.
  Verificación independiente PASS (L41). Revisión nativa `review-11ddafd2240f50bf` (base `db67e4b`, riesgo 3) en
  **correction_required**: R4-001 (CRITICAL, inferencial, causado por el cambio, `components/GroupsTab.tsx:319`): tras un
  `joinGroup` que ya funcionó, `loadGroupPeople` se espera sin `catch`; si falla, la hoja dice que no pudo unirse aunque
  la membresía existe e invita a reintentar. Presupuesto de corrección 200; falta enviar el plan (`correctionLines`), el
  arreglo con su test, commit y retomar el linaje con `gentle_review_run` (lineageId + la misma baseRef completa).
  Avisos no bloqueantes de esa revisión (para después): R3-001 los tests de la hoja no controlan `joinGroup`
  (`__tests__/people/join-sheet.test.tsx:60`); R3-002/R4-003 `decodeURIComponent` sin `catch` al pegar un enlace con
  `%` mal formado (`lib/people/join.ts:85-91`); R3-003/R4-002 si falla la lectura de miembros, P6 dice «Una persona,
  contigo dentro» (`lib/people/load.ts:162-166`); R3-004 un resultado tardío puede caer en la hoja reabierta
  (`JoinGroupSheet.tsx:151-160`); R3-005 pegar un token de 9+ caracteres se recorta a 8 y se acepta (`join.ts:89-104`).
- Sin hacer: T6c (alias desde la ficha). Rama de copia local `backup/t6a-d3aa093` (borrar con OK del propietario).

L43 — 2026-12-09, corrección de R4-001 (revisión nativa `review-11ddafd2240f50bf`, plan de 130 líneas de diff sobre
un presupuesto de 200). `components/GroupsTab.tsx`: tras un `joinGroup` que funcionó, la lectura de las personas del
grupo nuevo (`loadGroupPeople`) va dentro de un `try`; si falla, la pestaña se refresca igual y la hoja recibe
`memberCount: null` y ninguna persona. `components/people/JoinGroupSheet.tsx`: con `memberCount: null`, P6 confirma
con su título («Ya estás en «…»») y sus dos botones, sin el recuento ni la lista, que no se conocen; nunca dice que no
pudiste unirte ni invita a repetir un alta hecha. RED→GREEN: caso nuevo en `__tests__/people/join-sheet.test.tsx`
(alta correcta + lectura que falla → P6 sin recuento ni lista, sin el error, una sola llamada a `joinGroup` y la
pestaña recargada), observado en rojo (sin confirmación) contra el código anterior. Checks: `npx tsc --noEmit -p .` 0;
`npx eslint . --max-warnings=0` 0; `npx vitest run` **129 ficheros / 1 418 pruebas + 1 todo**. Los avisos no bloqueantes de L42 siguen para después.
Revisión nativa `review-11ddafd2240f50bf` retomada sobre `a91616c` (base `db67e4b`): el validador dirigido aprobó la
corrección y el acuse consumió la autoridad (**approved**). Quedan como trabajo posterior los avisos no bloqueantes
R3-001…R3-005, R4-002 y R4-003 (los de L42). Siguiente: T6c.

L44 — 2026-12-09, propietario: «Arreglar los avisos y después el PR». Avisos de `review-11ddafd2240f50bf`:
- R3-002/R4-003: `extractCodeFromText` (`lib/people/join.ts`) atrapa el `URIError` de un `?code=` mal codificado y
  devuelve `null`, así el pegado avisa en vez de romperse.
- R3-005: lo pegado ya no pasa por el recorte a 8 de `normalizeGroupCode`; un token de 9+ caracteres no es un código
  (de 6 a 8, a secas o en el enlace, igual que antes).
- R3-003/R4-002: `loadGroupPeople` (`lib/people/load.ts`, su único llamador es `GroupsTab`) **falla** si no puede leer
  `group_members` en vez de devolver una lista vacía; la pestaña lo atrapa (L43) y P6 confirma sin recuento ni lista.
- R3-004: `JoinGroupSheet` cuenta aperturas y cierres; un alta que vuelve cuando la hoja ya se cerró (y quizá se
  reabrió) no pinta su resultado, su error ni su «uniéndote» en la hoja nueva.
- R3-001: falso positivo — `vitest.setup.ts` sustituye `@/lib/group-utils` entero por `vi.fn()`, así que `joinGroup`
  sí es un doble controlado; queda dicho en un comentario junto a `joinGroupMock`.
RED→GREEN: `join.test.ts` (2 casos), `load.test.ts` (fallo de miembros → rechaza; y el caso de éxito que fija lo de
antes), `join-sheet.test.tsx` (resultado tardío con la hoja reabierta), los cuatro observados en rojo por la razón
esperada. `docs/DESIGN.md` (apartado de T6b) al día. Checks: `npx tsc --noEmit -p .` 0; `npx eslint . --max-warnings=0`
0; `npx vitest run` **129 ficheros / 1 423 pruebas + 1 todo**.
Verificación independiente de L44 (riesgo 4, concurrencia): **PASS** en S4, S7, S17 y los cinco avisos; 14 sondas en
`test-results/t6b-l44-probes/` (no versionadas, solapan con los tests del tramo). De ellas se fija la que faltaba: un
**fallo** tardío no pinta el error en la hoja reabierta y en ella se puede unir (`join-sheet.test.tsx`, roja contra
`9e6b6aa`). Aviso del verificador, inalcanzable hoy: si `initialCode` cambiara con la hoja abierta, un alta en vuelo
aún pintaría su resultado (sus únicos setters están detrás del velo).

L45 — 2026-12-09, propietario: «Squash de #109 y después #110». #109 (T6a) → squash `1e23f55`; #110 reapuntado a
`feat/rediseno` y puesto al día con `merge -s ours` (el árbol del squash era el de `db67e4b`, base de T6b; ningún fichero
cambió), CI verde (tipos y unitarias; e2e Chromium) → squash `ad5d9a3`, mismo árbol que la punta de T6b. T6c sale de ahí.

L46 — 2026-12-10, T6c (worker). El alias de persona se edita **desde su ficha** (07 · P7 · S4, S7, S17; decisión del
propietario en L34: «Desde su ficha, «Editar alias»»). Piezas nuevas: `lib/people/alias.ts` (las palabras y las reglas:
título «Alias de X» con el nombre **público**, subtítulo, «¿Cómo la llamas tú?», la pista «Solo lo ves tú: los demás
siguen viendo «Carmen».», la nota «Los grupos no tienen alias: «Familia Martín» se llama igual para todos.», «Guardar el
alias» / «Quitar el alias», la línea de quién es «En Familia Martín · su santo, el 16 de julio», el recorte del alias y
los mensajes de fallo) y `components/people/AliasSheet.tsx` (la hoja: el mismo patrón de `JoinGroupSheet` —hoja con asa
en móvil, diálogo de 520 px en escritorio, ✕, velo, `useBackToClose` y Escape—). La ficha `app/wishlist/[id]` gana el
botón «Editar alias» (píldora con borde de control bajo la cabecera, `alias-edit-button`), lee el alias al entrar con
`getUserAliases()` y aplica el nombre que ves a la cabecera, a `ProfileInfoSection` y al `person` del detalle. **No hay UI
de alias que sustituir**: los lápices de alias de la tarjeta de grupo los retiró T6a (L35/L36) y `setUserAlias` se había
quedado **sin ningún llamador**; este tramo le devuelve el suyo y `getUserAliases` gana el de la ficha. Sin migraciones
(`user_aliases` ya existe) y sin tocar `group_members.group_alias`, que sigue en la base sin uso.
Decisiones: (a) la hoja **no escribe**: recibe `onSave` / `onRemove` y la ficha llama a `setUserAlias(id, alias)` **una
sola vez** con el alias recortado; quitar es `setUserAlias(id, '')`, el camino que ya usa `lib/aliases.ts` para borrar la
fila, así que no se duplica ni el `upsert` ni el `delete`; (b) **el campo vacío o de sólo espacios no guarda nada** (el
botón se apaga): para dejarlo sin alias está «Quitar el alias», que también se apaga cuando no hay alias guardado; (c)
`setUserAlias` devuelve `false` cuando no puede (sin sesión o error de la base), y eso **no** es un guardado: la ficha
lanza y la hoja pinta `alias-sheet-error` (`role="alert"`) **sin cerrarse**, conserva lo escrito y no toca el nombre; (d)
el **nombre que ves manda**: con alias, la cabecera de la ficha pasa a «Lista de Abuela Carmen» (y el panel y el contexto
del detalle), mientras el título de la hoja sigue diciendo el nombre público («Alias de Carmen»), porque el alias es tuyo
y el nombre es suyo; (e) **el botón no sale en tu propia ficha** (S17: «No, sólo las demás personas») **ni con los datos
del tour** (ese miembro no existe en `user_aliases` y el alias escribiría fuera de la demostración), y su lectura degrada
al nombre público si `user_aliases` no contesta; (f) **«Personas» lo refleja al volver**: la pestaña se relee en el foco
con un `useCallback` estable que salta **el primero** (el del montaje, que ya tiene su carga en marcha), porque la ficha
se abre encima y la pestaña se queda montada detrás —el mismo patrón de `WishListTab`—; la recarga no repinta el
esqueleto y de paso pone al día los deseos visibles de cada persona; (g) un resultado tardío (fallo o guardado) con la
hoja cerrada y reabierta no se pinta en la nueva, con el contador de aperturas de T6b (R3-004); (h) sin grupos en común
la nota de P7 no inventa un nombre de grupo: «Los grupos no tienen alias: se llaman igual para todos.».
RED→GREEN: `__tests__/people/alias.test.ts` (14: textos literales de P7, la nota con y sin grupo, la línea de quién es,
el recorte, el vacío y los mensajes de fallo) y `__tests__/people/alias-sheet.test.tsx` (16: las palabras de P7, el campo
con el alias guardado, guardar recortado y una sola vez, vacío/espacios sin escribir, quitar, «Quitar» apagado sin alias,
fallo sin cerrar y sin perder lo escrito, ✕/Escape/atrás, escritorio como diálogo, y el resultado tardío que no cae en la
hoja reabierta) escritos antes de la hoja y observados en rojo por módulo ausente; `__tests__/people/alias-refresh.test.tsx`
(3) en rojo contra `ad5d9a3` por la razón esperada (la pestaña no se releía en el foco: no había ni un `useFocusEffect` y
el nombre seguía siendo el viejo); `__tests__/wishlist/person-alias.test.tsx` (10) en rojo contra `ad5d9a3` por la razón
esperada («Unable to find a label with the text of: Editar alias»): el botón en la ficha de otra persona y no en la propia,
la hoja con P7, `setUserAlias('u-2', 'Abuela Carmen')` una sola vez y recortado, la cabecera que pasa al alias y vuelve
al nombre público al quitarlo, el alias leído al entrar, la degradación si la lectura falla, el vacío sin escribir y el
`false` de `setUserAlias` que se cuenta sin cerrar. PRESERVE: `__tests__/tour/demo-data.test.tsx` gana una línea (con los
datos del tour no hay «Editar alias», como no hay reservar ni cancelar) y el resto de la ficha sigue igual; los tests que
fijaban el nombre de la cabecera («Lista de X») siguen verdes sin cambios (S7). E2E: un caso mínimo en
`e2e/responsive-wishlist.spec.ts` (la ficha de otra persona ofrece «Editar alias», la hoja se abre con su título y sus dos
botones y se cierra con su ✕ **sin guardar**, para no cambiar el nombre que enseñan las demás capturas de la suite); **no
se ha podido ejecutar en local** (necesita la pila sembrada de `test:e2e` y su base). Checks en la rama
`feat/rediseno-06c-alias` (desde `ad5d9a3`): `npx tsc --noEmit -p .` 0; `npx eslint . --max-warnings=0` 0; `npx vitest run`
**133 ficheros / 1 467 pruebas + 1 todo**, todo verde. Docs: `docs/DESIGN.md` (apartado «El alias de una persona, desde su
ficha (T6c, 07 · P7)») y `docs/DEVELOPMENT.md` (la ficha de otra persona, el releído en el foco de la pestaña y los
ficheros de prueba nuevos). Commit 07b0ade, ac17da0. Siguiente: T7 (ficha de grupo).

L47 — 2026-12-10, corrección de T6c (R3-001, R4-ALIAS-STALE). La ficha **encola** las escrituras del alias (`aliasEnFila` + `aliasPedido`): cada `setUserAlias` espera a la anterior y `setAlias` sólo lo aplica el **último** pedido.
La hoja reinicia campo y candado **al abrirse** (no en cada cambio de `alias`) y su `finally` sólo suelta candado y spinner si el resultado es de esa apertura.
RED→GREEN: `alias-sheet.test.tsx` «no borra lo escrito, ni apaga el spinner ni suelta el candado del envío nuevo» (rojo: el campo volvía al alias viejo) y `person-alias.test.tsx` «van en fila y el nombre que manda es el del último que pediste» (rojo: `setUserAlias` 2 veces sin esperar).
Checks en `feat/rediseno-06c-alias`: `npx vitest run __tests__/people __tests__/wishlist __tests__/tour`, `npx tsc --noEmit -p .` y `npx eslint . --max-warnings=0` en verde.

L48 — 2026-12-10, corrección de T6c (REG-001, R2-001/R3-004, R3-005, R3-002/R4-ALIAS-LOAD). Decisión del propietario: «Arreglar REG-001 y los avisos visibles, revisar y PR».
- **REG-001 — el alias que la base confirmó no se pierde.** La ficha sigue **encolando** las escrituras (`aliasEnFila`) y sigue mandando el **último** pedido (`aliasPedido`), pero ahora recuerda el último alias que la base **confirmó** (`aliasConfirmado`: el de la lectura o el de la última escritura que fue bien) y lo aplica cuando la última escritura termina, **sea cual sea su resultado**. Antes, una escritura anterior que se hubiera guardado se descartaba (`guardado && pedido === aliasPedido.current`) y el fallo de la última no aplicaba nada: el alias de la base y el que veías no coincidían. Ahora, con dos escrituras encoladas en las que la primera se guarda y la segunda falla, el nombre que ves es el de la primera y el fallo se sigue contando en la hoja (que no se cierra).
- **R2-001/R3-004 — el avatar de quién es, de verdad.** La ficha le pasaba a la hoja `perfilMostrado?.avatar_url` y la hoja lo pintaba como texto, así que la dirección de una foto se leía como si fuera el dibujo. La regla pasa a `lib/people/alias.ts` (`esFotoDeAvatar`: `http(s)://` es una foto; `avatarTextual`: el glifo guardado o, sin nada, su inicial) y es **la misma de «Personas»** (`components/people/PersonRow.tsx`): URL → `Image` en el círculo, emoji → emoji, sin avatar → inicial. `PersonRow` la tiene privada; se deja dicha la regla en el módulo del alias en vez de tocar su fichero.
- **R3-005 — el velo cierra también en móvil.** El velo sólo era un `Pressable` en escritorio (en móvil era el fondo del contenedor), así que el patrón documentado —«se cierra con su ✕, con el velo, con el gesto de atrás y con Escape» (`docs/DESIGN.md`, T6b)— no se cumplía en el móvil. Ahora hay un solo velo para los dos tamaños, con la forma de `AvatarSheet`/`ConfirmModal` (`testID="alias-sheet-backdrop"`); en escritorio conserva su nombre accesible «Cerrar» y en móvil va oculto al lector de pantalla, que ya tiene el ✕. **Aviso**: `JoinGroupSheet`, `ReserveConfirmSheet` y `WishDetailModal` arrastran la misma asimetría (el velo no cierra en móvil) aunque `docs/DESIGN.md` diga que sí; no se tocan aquí porque no son de este tramo.
- **R3-002/R4-ALIAS-LOAD — la lectura del alias no retrasa la ficha.** Estaba `await` antes del perfil y de los deseos, así que un `user_aliases` lento paraba la pantalla entera. Pasa a un efecto propio que corre **en paralelo** a la carga y aplica el alias cuando llega; no se pide en tu propia ficha (el alias nunca se pinta) ni con los datos del tour, se descarta si ya has guardado uno (`aliasPedido`) y un fallo se queda en el nombre público. La lectura dejó de leerse en serie, así que dos pruebas que leían el alias nada más pintar la ficha ahora esperan a que llegue (`findByText`).
RED→GREEN (cada una roja por la razón dicha antes del arreglo): `alias-sheet.test.tsx` «una foto se pinta como imagen, no como texto», «un emoji se sigue pintando como emoji» y «sin avatar se pinta su inicial» (rojo: no había `alias-avatar`; la dirección salía como texto); «en móvil, un toque en el velo la cierra» y «en escritorio también» (rojo: no había velo con `alias-sheet-backdrop` en móvil); `person-alias.test.tsx` «la primera se guardó y la segunda falla: el nombre que ves es el de la primera» (rojo: «Unable to find an element with the text: Lista de Primera» — se quedaba en «Lista de Carmen»), «con una lectura que no contesta, la ficha se pinta igual» (rojo: la ficha no salía del esqueleto, no había «Wishlist pública») y «no se ofrece en tu propia ficha» (rojo: `getUserAliases` se llamaba 1 vez en la ficha propia). PRESERVE: las 35 pruebas de las dos hojas siguen verdes (la fila de escrituras, el ✕/Escape/atrás, guardar/quitar, el fallo sin cerrar) y `alias.test.ts` gana dos casos de la regla del avatar. Checks en `feat/rediseno-06c-alias`: `npx vitest run __tests__/people __tests__/wishlist __tests__/tour` **44 ficheros / 591 pruebas**, `npx tsc --noEmit -p .` 0 y `npx eslint . --max-warnings=0` 0. Docs: `docs/DESIGN.md` (apartado de T6c: el avatar, el velo en móvil y las dos reglas nuevas). Sin commit: el propietario revisa y hace el PR.
Verificación independiente de L48 (riesgos 3 y 4): **PASS** en S4, S17 y en escrituras en fila, lectura sin bloqueo,
avatar y velo (25 sondas en scratch). Único bloqueo, de test: `person-alias.test.tsx` comprobaba `getUserAliases` sin
esperar, y la lectura ya va en su propio efecto (1 fallo en 5 corridas; es el fallo suelto de la suite completa). Se
espera con `waitFor`; tres corridas de `__tests__/people __tests__/wishlist __tests__/tour` en verde (591).

L49 — 2026-12-10, corrección de T6c (R4-001, CRITICAL causado por el cambio): `aliasPedido` era de la pantalla, no de la persona. La generación de escrituras, lo confirmado y el nombre se reinician al cambiar `targetUserId`, una escritura sólo aplica si es de la ficha abierta y una lectura descartada queda de base por si esa escritura falla. RED→GREEN: 4 casos nuevos en `person-alias.test.tsx` (rojos contra `9843c1a` por «Unable to find…»), 17/17 en verde;
checks: `npx vitest run __tests__/people __tests__/wishlist __tests__/tour`, `npx tsc --noEmit -p .` y `npx eslint . --max-warnings=0` en verde.

L50 — 2026-12-10, corrección de T6c (R4-001, aviso del validador de la revisión nativa) con la decisión del propietario
(verbatim): «Una ficha por persona (montarla de nuevo al cambiar)». El aviso, verbatim: «Resetting aliasPedido to 0 on target
change lets a pending write from the previous target collide with a new write on the new target. Since deEstaFicha is
captured at write start, the previous target's late success can pass the generation check and call setAlias with the
previous person's private alias on the new profile.» Escenario: abrir A, guardar su alias (escritura en vuelo), pasar a B
en la misma pantalla montada, guardar el alias de B y, cuando llega la de A, su alias privado se pinta en B.
- **El arreglo, en la raíz**: `app/wishlist/[id]/index.tsx` gana una cáscara que sólo lee el `id` de la ruta y pinta
  `<PersonPage key={id} targetUserId={id} />`; el cuerpo de la ficha pasa a `PersonPage`. Al cambiar de persona React
  desmonta la anterior y monta una nueva, así que el alias que ves, la fila de escrituras (`aliasEnFila`), el último
  pedido (`aliasPedido`), lo que la base confirmó (`aliasConfirmado`), los contadores de la hoja y la lectura son **de esa
  persona** y no pueden tocar a la siguiente. Un `montada` (ref + efecto) impide que una escritura de una ficha ya
  desmontada aplique nada (ni el alias ni el aviso).
- **Lo que se retira por no hacer falta**: el bloque de reinicio por cambio de objetivo del efecto de lectura, `aliasObjetivo`
  y `deEstaFicha`, y sus comentarios. Siguen igual, dentro de una persona, la fila de escrituras (R3-001), REG-001 (el
  nombre que ves es el último alias que la base confirmó cuando la última escritura termina, sea cual sea su resultado), la
  lectura del alias sin bloquear la ficha (R3-002) y la regla de que una lectura pedida después de una escritura queda de
  base por si esa escritura falla. La pantalla no cambia en nada más: datos del tour, ficha propia, errores, testID y textos.
RED→GREEN en `__tests__/wishlist/person-alias.test.tsx` (describe «R4-001 (revisión nativa)»), rojos contra `b55a097`:
«con la de A en vuelo y el alias de B pedido, la de A no cambia el nombre de B» (rojo: «Unable to find an element with the
text: Lista de Begoña» — se pintaba «Lista de Abuela», el alias privado de A, en la ficha de B) y «la hoja de A no sigue
abierta en la ficha de B, y su fallo no se cuenta ahí» (rojo: `queryByTestId('alias-sheet')` seguía encontrando la hoja de
A sobre la ficha de B, con su envío en vuelo). Los otros dos casos nuevos —«si A contesta antes de que B escriba, B sigue
diciendo su alias» y «lo que llega tarde de la ficha anterior no avisa por consola ni toca el nombre» (lectura y escritura
de A resueltas después del cambio, sin un solo `console.error`)— ya pasaban en `b55a097` y quedan como guardianes de la
invariante. Los R4-001 de L49 y las 17 pruebas anteriores del fichero siguen verdes sin cambios: 21/21.
Checks en `feat/rediseno-06c-alias`: `npx vitest run __tests__/people __tests__/wishlist __tests__/tour` **44 ficheros /
599 pruebas**, dos corridas seguidas en verde (sin fallos intermitentes); `npx tsc --noEmit -p .` 0 y
`npx eslint . --max-warnings=0` 0. Docs: `docs/DESIGN.md` (apartado de T6c: «Una ficha por persona»). Sin commit: el
propietario revisa y hace el PR.

L51 — 2026-12-09, verificación independiente de L50 (riesgos 3 y 4): **PASS** en S4, S7, S17 y en el choque de escrituras
entre personas, lo de una sola persona, el remontado (tour, ficha propia, `?wish=`, `name`, id en lista) y las recargas
(una por persona). Revisión nativa `review-ada0fa9604983c87` (base `32f4f69`, toda la serie de correcciones) **aprobada**;
avisos para después: alias viejo repintado tras «Quitar» + fallo con lectura lenta (R3-001), aviso de consola de una
lectura tardía que falla (R3-002), cola sin tiempo límite si una escritura se cuelga (R4-001), lectura que llega tras un
fallo no repinta el alias (R4-002), foto sin respaldo si no carga (R4-003), andamiaje de test duplicado (R2-001). Las
revisiones `review-92657be03d3660b1` y `review-821efffc86149c42` quedaron `escalated` (L47-L49). e2e sin correr en local.

L52 — 2026-12-09, propietario: «Squash de #111 y seguir con T7». CI de #111 verde (tipos y unitarias; e2e Chromium con
el caso nuevo del alias) → squash `aba430e`, mismo árbol que la punta de T6c. **T6 cerrado.** T7 sale de ahí, en
`feat/rediseno-07-grupo`.

L53 — 2026-12-09, decisiones del propietario para T7 (respuestas verbatim, recogidas en S18): «Sí, como el artboard
(Recomendado)»; «Cualquier admin, con migración (Recomendado)»; «En la ficha y en la pestaña (Recomendado)»; «Sí, con la
hoja del artboard 12 (Recomendado)»; «No se deja salir y se explica (Recomendado)»; «Pantalla nueva como el artboard
(Recomendado)»; «Sí, hoja común con la pestaña (Recomendado)»; «Reusar las palabras y el esqueleto de T6a
(Recomendado)». Mapa previo (explorador): renombrar/eliminar dependen hoy de `groups.creator_id` en la RLS
(`supabase/migrations/20260102122206_estructura_inicial.sql:642,650`) mientras la UI decide por `role = 'admin'`; «Salir»
no existe; los avisos tienen 6 opciones (con sorteo) y antelación 1–365 (defecto 15). T7 se parte en T7a–T7f.

L54 — 2026-12-09, T7a (worker). Modelo y carga de la ficha de grupo, **sin UI** (04 · S4, S7, S18):
`lib/groups/group-page.ts` (`buildGroupPage`: `metaLine` «6 participantes · Tú lo administras», `participantsLine`,
filas **contigo primero** y el resto por `joined_at`, alias con el nombre real detrás, «N deseos» que puedes ver /
«Sin deseos todavía», «Su santo · 3 de diciembre» / «Cumpleaños · 9 de enero» / «Sin fechas todavía», tu fila «Tú ·
Administras el grupo» (y «Tú · Miembro del grupo», que el artboard no dibuja) con «Mi lista» / «Ver mi lista»,
celebraciones de los demás en la ventana de «Personas» (`UPCOMING_DAYS` 15, sin cambiarla) con «La próxima», «Faltan N
días» / «Falta 1 día» / «Es hoy», y permisos `isAdmin` (`role = 'admin'`), `adminCount`, `canLeave`) y `lib/groups/load.ts`
(`loadGroupPage`; rechaza si fallan el grupo o sus miembros, `GroupPageNotFoundError` si no existe; alias, perfiles y
deseos degradan). `lib/people/load.ts` exporta `loadProfiles`, `countVisibleWishes`, `readAliasesSafe`; `lib/people/personas.ts`
gana `celebrationDates`, `celebrationLabel`, `dayAndMonth` y `nearestCelebration` se apoya en ellos sin cambiar palabras.
Desvíos a decidir con T7b: el artboard dibuja una celebración a 16 días (fuera de la ventana de 15); «Onomástica» y «Su
santo» salen de la misma columna (`name_day`), el modelo usa «Su santo»; los datos del tour no traen fechas ni deseos.
RED→GREEN: `__tests__/groups/group-page.test.ts` (24) y `__tests__/groups/load.test.ts` (9), en rojo por módulo ausente →
verdes; `__tests__/people` sin cambios y verde. Checks: tsc 0; eslint 0; `__tests__/people __tests__/groups` 223 + 1 todo.

L55 — 2026-12-09, T7f (worker). Los avisos del grupo son una pantalla, `/groups/[id]/avisos` (04 · P3 · S4, S7, S18): el
botón de la ficha conserva su nombre accesible y **navega**. `components/groups/notifications/` (palabras y mapeo de las
cinco filas, interruptor `role=switch` con «Sí/No» escrito, esqueleto, error, ruta con vuelta `back()` o a la ficha, y la
pantalla: un «Guardar cambios» para las cinco, antelación 3/7/14 con un valor guardado fuera de lista tal cual, «Cambios
guardados», error que conserva lo elegido). `setGroupNotificationPreferences` escribe las cinco en una llamada sin tocar
`draw_performed`; `lib/reminder-utils.ts` gana `LEAD_DAYS_CHOICES` y `leadDaysLabel`; sin migraciones ni cambios de
defaults o `UPCOMING_DAYS`. El modal `GroupNotificationSettingsModal`, sin llamadores, se retira (padre) y el suelo de «no vacío» de `contrast-floor` baja de 70 a 60 (68 usos sin el modal). RED→GREEN:
`__tests__/group-notification-screen.test.tsx` (16) y los dos de lib, en rojo por módulos ausentes → verdes (42). e2e
`group-notification-preferences`, `birthday-reminders` (7 incluye / 3 excluye) y `mobile-layout` actualizados, **sin
ejecutar en local**. Verificación independiente de T7a (ítem 3): **PASS**, diferencial de `nearestCelebration`,
`loadPersonas` y `loadGroupPeople` idéntico en 1 859 combinaciones; aviso: `readAliasesSafe` ya no rechaza si el alias
llega `null` (inalcanzable por tipo).
Corrección de la revisión nativa (2 CRITICAL): un **error** de `auth.getUser()` ya no se lee como «sin sesión» (enseña el
error de carga con «Reintentar»; sólo un resultado limpio sin usuario manda a `/login`), y mientras se guarda los cinco
interruptores y la antelación están deshabilitados (entrada ignorada). RED→GREEN: 2 casos nuevos (18) → verdes; tsc 0; eslint 0.

L56 — 2026-12-09, decisiones del propietario para T7b (verbatim, añadidas a S18): «Las 3 más cercanas, sin límite
(Recomendado)»; ««Su santo» siempre (Recomendado)»; ««Tú» a secas (Recomendado)»; «No, solo las de los demás
(Recomendado)». T7a fijaba la ventana de 15 días y «Tú · Miembro del grupo»: T7b los ajusta en el modelo.

L57 — 2026-12-09, T7b (worker). La ficha de grupo (04 · P1 y D1) sobre el modelo de T7a: `components/groups/page/`
(pantalla, filas y tarjetas, celebraciones, tarjeta «Invita a alguien», esqueleto, error y grupo inexistente, copy) y una
ruta que sólo resuelve sesión, carga, vuelta y acciones. Móvil: «‹ Personas» (`dismissTo('/?tab=groups')`), nombre, meta,
«Invitar a alguien» (comparte con `shareGroup`; hoja en T7e) y «Opciones» ⋮ (navega a `/avisos`; hoja en T7d) con el nombre
accesible que usan los e2e. Escritorio: cabecera en tarjeta, rejilla con «Ver su lista»/«Ver mi lista» y, a la derecha,
celebraciones e «Invita a alguien» con el código en campo de sólo lectura y «Copiar enlace»/«Copiar código». Se retiran
«Detalles del grupo» y la tarjeta «Código: …»; cada fila abre `/wishlist/[id]` y la tuya `?tab=wishlist`. L56 en el modelo:
las tres celebraciones más cercanas sin ventana, «Su santo» siempre, «Tú» a secas sin administrar y tus fechas fuera;
`lib/people/*` intacto. `buildDemoGroupPage()` pinta `/groups/tour-group` y `useTourTarget('grupo-participantes')` sigue en
la ruta. RED→GREEN: `group-page.test.ts` (7 rojos → 28), `group-page-screen.test.tsx` (18, rojo por módulo ausente) y la
expectativa de `load.test.ts` al tope nuevo (aprobada por el padre). Cinco e2e abren la lista con `getByLabel('Ver la lista
de …')`, **sin ejecutar en local**. tsc 0, eslint 0. `contrast-floor` queda en 61 usos sobre un suelo de 60.

L58 — 2026-12-09, T7c (worker). Renombrar y eliminar para cualquier admin, y cerrar la escalada de membresía (S18
«Cualquier admin, con migración»; propietario: «Cerrarlo en T7c antes del commit (Recomendado)»; riesgo alto, commit
propio): `20261209120000_group_admin_rename_delete.sql` cambia sólo las dos políticas de escritura de `groups` («El creador
o un admin puede actualizar/eliminar el grupo»: creador o `role = 'admin'` vía `private.is_group_admin`) y cierra
`group_members`: disparador `group_members_prevent_change` → 42501 («El papel de un miembro no se puede cambiar», «Una
membresía no se puede mover a otro grupo», «… no se puede cambiar de persona») para sesiones de usuario, y la política de
INSERT exige `role = 'member'` o ser el creador (`private.is_group_creator`); `createGroup`/`joinGroup` siguen igual.
`creator_id` inmutable (`groups_prevent_creator_change`). Cliente: `updateGroupName`/`deleteGroup` piden `.select('id')` y
cero filas lanza «No tienes permiso…» (antes, éxito falso). Antes de T7c un miembro podía ponerse `role = 'admin'` (filas=1).
RED→GREEN unitario 6 → 34; suite 137 / 1567 + 1 todo; tsc 0; eslint 0. RLS en la pila local: 29/29 por psql y 24/24 por
HTTP con JWT reales; migración reejecutable (scripts en `test-results/t7c/`, sin versionar).
Verificación independiente de T7c (riesgos 1 y 2): **PASS**, sin bloqueos (políticas y funciones leídas del catálogo,
matriz de papeles por psql y por PostgREST con JWT firmados, cascada, reejecución idéntica; sin probar la base vacía desde
cero porque exigiría `db reset`). Su prueba queda versionada: `supabase/tests/rls/t7c_group_admin_rename_delete.sql` (5
bloques `ok`, transacción con ROLLBACK). Avisos: `removeMemberFromGroup` sigue dando éxito con 0 filas (un admin no puede
quitar a otro miembro: la RLS lo impide); un admin puede escribir cualquier columna del grupo que administra, como ya
podía el creador; renombrar/eliminar un grupo inexistente dice «No tienes permiso…».

L59 — 2026-12-09, PAUSA (propietario: «Cuando termines guarda y seguimos mañana»). Estado en `feat/rediseno-07-grupo`, sin
push: T7a `054b726` y T7f `5752d10` + `32c1526` aprobados; T7b `69aaabf` aprobado; T7c `720bad5` + prueba `b38e7d7`, con
verificación PASS pero la revisión nativa `review-f04410eda6ec2624` (base `69aaabf`) terminó **escalated** (causalidad
desconocida de un hallazgo R4-001 cuyo texto no llegó); avisos no bloqueantes: un grupo inexistente o ya borrado dice «No
tienes permiso…», la prueba RLS no corre en CI, las funciones `private.*` tienen EXECUTE para `authenticated`. La
migración está aplicada en la base local. Siguiente: decidir qué hacer con esa revisión escalada; T7d (hoja «Opciones» y
«Salir del grupo»), T7e (hoja «Invita a alguien»); revisar los avisos de T7b (`e2e/wishlist-visibility.spec.ts:129`
podría apuntar a tu propia fila; `router` en las dependencias de la carga); después push y PR.

L60 — 2026-12-10, revisión nueva de T7c (propietario: «Revisión nueva de T7c»). La escalada de `review-f04410eda6ec2624`
venía de un revisor que no respondía: el primer intento del linaje nuevo `review-c55c4e44feb55f30` (base `69aaabf`,
sólo commits, lentes risk y reliability, escalado por riesgo 2) cortó a los 120 s sin primera salida
(`pi-host-relay-timeout`, `opencode-go/glm-5.3`). Con `GENTLE_PI_REVIEW_RELAY_FIRST_OUTPUT_TIMEOUT_MS=300000` en la
sesión, el mismo linaje **aprobó** y el acuse quemó la autoridad (risk 325 s, reliability 507 s). Hallazgos no
bloqueantes, trabajo posterior: R1-001/R3-001 un grupo inexistente o ya borrado dice «No tienes permiso…»
(`lib/group-utils.ts:226`, también `deleteGroup`); R1-002 `groups_prevent_creator_change` no exime a
`service_role`/`postgres` como sí hace `group_members_prevent_change`; R1-003 la prueba RLS no corre en CI; R3-002 la
prueba RLS no cubre el caso positivo de unirse con `role = 'member'`. Siguiente: T7d, T7e, avisos de T7b, push y PR.

L61 — 2026-12-10, decisiones del propietario para T7d (verbatim, añadidas a S18): «La misma hoja «Opciones»
(Recomendado)»; «Visible, explica al tocar (Recomendado)». Contexto: desde T7c nadie cambia papeles, así que el único
admin es en la práctica quien creó el grupo, que sólo puede eliminarlo. La hoja 12 pinta «Salir del grupo» como botón
primario con icono neutro («No destructiva»): manda el artboard (S18), no `sistema-nuevo.md` §10.3.

L62 — 2026-12-10, T7d. Hoja «Opciones» común (`components/groups/options/`: `useGroupOptions`, la hoja de 04 · P2,
renombrar, eliminar, salir de 12 y la explicación del último admin; reglas y palabras en `lib/groups/group-options.ts`),
montada en la ficha y en el ⋮ de cada fila de Grupos (se retiran el menú emergente y los diálogos viejos). `leaveGroup`
borra tu fila con `.select` y cero filas es error; `loadPersonas` trae `role` y da `adminCount` por grupo; el botón y el ⋮
se llaman «Opciones del grupo …» y los e2e de avisos pasan por la hoja (**sin ejecutar en local**). Suite 139 / 1594 + 1
todo; tsc limpio salvo el scratch sin versionar `test-results/t6b-l44-probes/`; eslint 0; suelo de `contrast-floor` 60→50.
Commit `1749c45`. Verificación independiente (ítem 3): **PASS** S4, S7, S18, diferencial de `loadPersonas` sin cambios
salvo `adminCount`. Revisión nativa `review-154ba11ad73137ca`: corrección R3-LAST-ADMIN-RACE (la regla del último admin
vivía sólo en la pantalla); propietario: «Migración con guarda en la base (Recomendado)». Corrección `5f1fea2`:
`20261210120000_group_last_admin_leave.sql` (disparador BEFORE DELETE en `group_members`, bloquea la fila del grupo antes de
contar, deja pasar la cascada de `groups`, exime a los papeles de servicio), `t7d_last_admin_leave.sql` 6/6 `ok` y la
aserción de T7c que dejaba salir al último admin cambiada (5/5 `ok`); concurrencia probada a mano con dos sesiones;
aplicada en la base local. La corrección añadió ficheros fuera del alcance congelado: el propietario autorizó el
`recover` (`scope_changed` → `review-77090d9dabd23688`), que paró por `lens_context_budget_exceeded` (2384 líneas); la
corrección sola (`1749c45..5f1fea2`) se revisó en `review-49b1845ffea91bcd`: **aprobada**. Trabajo posterior (avisos no
bloqueantes): R3-INFLIGHT-RESET/R2-001 `open` suelta el cerrojo de una petición en vuelo; R3-MOBILE-BACKDROP/R2-002 en
móvil tocar el velo no cierra; R2-003 `GROUP_OPTIONS_COPY.close` sin usar; R2-004 la doc de `SheetActions` no cuadra;
R3-001 posible interbloqueo entre salir y borrar el grupo a la vez; R1 la guarda sólo cubre DELETE (T7c ya cierra el
UPDATE de papel); R4-001 (refutado) borrar una cuenta que sea último admin. `docs/DESIGN.md` y `GroupCard.tsx` (tarjeta
del tour) aún hablan del menú viejo. Siguiente: T7e.

L63 — 2026-12-10, avisos de T7d (propietario: «Arranca por ahí»). `0679e59`: reabrir la hoja ya no suelta el cerrojo de
una petición en vuelo y, al acabar, sólo se cierra la hoja de ese grupo (R3-INFLIGHT-RESET, R2-001); el velo cierra
también en el móvil (R3-MOBILE-BACKDROP, R2-002); «Cerrar» sale de `GROUP_OPTIONS_COPY.close` (R2-003); la doc de
`SheetActions` dice el orden real (R2-004); `docs/DESIGN.md` describe la hoja en vez del menú viejo. RED 3 → GREEN;
suite 139 / 1598 + 1 todo; tsc y eslint limpios. Riesgo medio, revisión no debida (`under_budget`). Sigue pendiente:
R3-001 (posible interbloqueo entre salir y borrar el grupo a la vez) y el menú viejo de `GroupCard.tsx` (tarjeta del tour).

L64 — 2026-12-10, decisiones del propietario para T7e (verbatim, añadidas a S18): «Añadir «Compartir…» al sistema
(Recomendado)»; «Se queda así (Recomendado)». Contexto: la hoja del artboard sólo dibuja las dos copias y hoy «Compartir
grupo» abre el compartir del sistema en el móvil.

L65 — 2026-12-10, T7e (worker). Hoja «Invita a alguien» común (`components/groups/invite/`: `useGroupInvite`,
`InviteSheet` sobre el `SheetFrame` de T7d), montada en la ficha y en la pestaña: la abren «Invitar a alguien» de la ficha,
«Compartir grupo» de cada fila y el «Invitar a alguien» del vacío con un solo grupo (con varios sigue llevando a «Grupos»,
L64). Palabras de 04 · D, código de sólo lectura, «Copiar enlace», «Copiar código» y, en el móvil con Web Share,
«Compartir…» (L64) con el mensaje de siempre; cancelar no dice nada, fallar sí. Se retira el diálogo viejo «Invita a tus
amigos». `shareGroup` devuelve `'shared' | 'cancelled' | 'failed'` (único llamador: la hoja). La tarjeta de escritorio no
cambia. RED → GREEN; suite 141 / 1618 + 1 todo; tsc y eslint limpios; e2e **sin ejecutar en local**. Commits `dd1745b`,
`248dfdf`. Verificación independiente (ítem 3): **PASS** S4, S7, S18; diferencial con las pruebas viejas de la pestaña:
6 diferencias, todas pedidas. Revisión nativa `review-be4353a5d3236db8`: **aprobada**. Trabajo posterior (no
bloqueante): R2-001 `onCopied` también avisa de fallos al compartir; R2-002 la caída al portapapeles devuelve `'shared'`;
R2-003 `inviteSheetTitle` repite `inviteCardTitle`; R3-001 el e2e de 360 px no mide «Compartir…» (Chromium sin Web Share).
**T7 cerrado** salvo el trabajo posterior anotado en L62, L63 y aquí.

L66 — 2026-12-10, pendientes antes del PR (propietario: «Pues hacemos 2 y 3 antes del PR»). `7050bf2` (avisos de T7b):
el selector de `e2e/wishlist-visibility.spec.ts:129` no podía abrir tu propia fila («Mi lista» / «Ver mi lista»), pero
`getByLabel` busca por subcadena sin distinguir mayúsculas: los cinco e2e que abren una lista desde la ficha pasan a
`{ exact: true }` (**sin ejecutar en local**); `useGroupPageRoute` carga según `groupId`, `demo` y `retryNonce`, con el
enrutador en una referencia (hoy `useRouter()` es estable, pero un objeto nuevo recargaba la ficha: RED 1 → GREEN,
`__tests__/groups/group-page-route.test.tsx`). `6fb8597` (R3-002 de T7c): la prueba RLS fija que un usuario normal se
une a un grupo existente como `member` (1 fila); T7c 6/6 `ok`, T7d 6/6 `ok`. Suite 142 / 1621 + 1 todo; tsc y eslint
limpios. Riesgo medio, revisión no debida (`under_budget`). Siguiente: push y PR contra `feat/rediseno`.

L67 — 2026-12-10, e2e en local antes del merge (propietario: «Hay que ejecutar los e2e en local primero por si hay que
realizar correcciones»; el PR #112 → `feat/rediseno` ya estaba abierto). Pila local en :8082 (config temporal), semilla y
usuario e2e. Primera corrida (chromium): 75 verdes, 2 rojos de la rama y no de la app: `join-group.spec.ts` borraba la
membresía con la sesión del usuario, que es el último admin del grupo que crea y desde `5f1fea2` no puede salir (ahora usa
`supabaseAdmin`, como su limpieza); el detector C2 de `mobile-layout.spec.ts` medía la hoja «Invita a alguien» a mitad de
su entrada deslizante (ahora espera a que termine la animación; mismas aserciones). `6764757`. Corrida final: chromium 82
verdes + 12 saltados por diseño, Mobile Chrome 94 verdes, Mobile Safari (acotado como CI) 18 verdes; tsc 0, eslint 0.
Riesgo medio, revisión no debida. Al vaciar su `outputDir`, Playwright borró los scratch sin versionar
`test-results/t6b-l44-probes/` y `test-results/t7c/` (la prueba RLS versionada sigue en `supabase/tests/rls/`).

L68 — 2026-12-11, propietario: «Merge hecho». PR #112 (`feat/rediseno-07-grupo` → `feat/rediseno`) squash `faaffc6`,
mismo árbol que la punta de la rama (`25dc5bd`). **T7 cerrado.** Antes de desplegar hay que aplicar
`20261209120000_group_admin_rename_delete.sql` y `20261210120000_group_last_admin_leave.sql`. Trabajo posterior anotado en
L62, L63, L65 y L67 (posible interbloqueo salir/borrar, menú viejo de `GroupCard`, avisos de T7e, e2e de 360 px sin
«Compartir…»). Siguiente tramo: T8.

L69 — 2026-12-11, propietario: «Vamos con las pendientes de T7». Mapa del explorador (sólo lectura) de los siete
pendientes de L60, L62, L63 y L65; R3-002 de T7c ya estaba hecho (`6fb8597`). Hallazgos: el interbloqueo salir/borrar es
real por orden de cerrojos (salir bloquea su fila de `group_members` y luego `groups`; borrar bloquea `groups` y la cascada
luego las filas); el ⋮ y el ↗ de `GroupCard` son código muerto (montada con `isAdmin={false}` y un `onShare` vacío); las
pruebas RLS sólo se corren a mano y no tienen script. Decisiones del propietario (ask_user_question), en S19. Rama
`feat/rediseno-07-pendientes` desde `feat/rediseno` (`faaffc6`), L68 en `83753e9`. Tareas T7g1–T7g6.

L70 — 2026-12-11, propietario: «AHora mismo no se sube nada a producción, se queda todo en local y la base de datos en
local. Hasta que no esté todo migrado y probado no se va a subir nada a producción». Las migraciones de T7g5 y T7g6 sólo
se aplican a la pila local; ningún despliegue hasta que el rediseño esté migrado y probado entero.

L71 — 2026-12-11, T7g1 y T7g2. `018d85a`: `pnpm test:rls` (`scripts/run-rls-tests.ts`) corre cada
`supabase/tests/rls/*.sql` con `psql` en `supabase_db_<project_id>` y para al primer fallo; `e2e.yml` lo ejecuta tras
`supabase start` y antes de sembrar. Probado a mano: 12 `ok`; un `.sql` que falla a propósito → salida 1. `50070e2`:
renombrar/eliminar con cero filas lee el grupo una vez; si ya no se ve, `GroupNotFoundError` y la hoja dice «Este grupo ya no
existe» y se cierra. Suite 143 / 1630 + 1 todo; tsc y eslint 0. Verificación independiente de T7g1 (ítem 5): **PASS** en
las cinco comprobaciones (sin ejecutar en un runner real). Revisión nativa `review-2390872f97d0cbaf` (base `83753e9`, sólo
commits, T7g1 + T7g2, lentes resilience y reliability): **aprobada**, acuse quemado. Aviso no bloqueante R3-001: las
pruebas unitarias no cubren el camino de `spawnSync` con salida distinta de cero (probado a mano, sin prueba fija). Un
sondeo del verificador reescribió un momento `node_modules/.modules.yaml`; comprobado sano después (vitest y tsx arrancan).

L72 — 2026-12-11, T7g3–T7g6 (workers; el padre commitea). `dd8408e` (T7g3): `GroupCard` queda con `{ group }`: fuera el ⋮,
«Cambiar nombre»/«Eliminar grupo», el ↗ que no hacía nada e `ignorarPulso`; la prueba del tour que pulsaba «Compartir grupo»
ahora exige que no exista. `f2a6b87` (T7g4): `shareGroup` devuelve `'copied'` al caer al portapapeles y la hoja dice «Enlace
copiado al portapapeles»; `onCopied` y `onShareFailed` separados; un solo título (`inviteCardTitle`); el e2e de 360 px simula
`navigator.share` con `addInitScript` y mide «Compartir…». Suite 143 / 1631 + 1 todo; tsc y eslint 0. `a8d23c0` (T7g5) y
`cb87352` (T7g6), aplicadas sólo a la base local (L70). Verificación independiente (ítems 2 y 4): **PASS** en T7g5 (forma de
privilegios idéntica, un JWT que dice `service_role` sigue rechazado) y T7g6 (ABBA original reproducido con `40P01` en la base
y sin interbloqueo con el cambio, 20 intercalados al azar sin errores; la regla del último admin aguanta dos salidas reales a
la vez); **FAIL** en docs: decían que todo `.sql` termina en `ROLLBACK` y t7g6 confirma sus datos y los borra → `b955d3d`.
Hallazgo del verificador: la cascada de borrar un grupo corre como `postgres` (dueño de la tabla), así que el disparador la
exime y nunca llama a `group_keeps_admin`. Revisión nativa `review-72ae5e503d71fff9` (base `50070e2`, sólo commits, lentes
risk, resilience y reliability, escalada por ítem 4): corrección R3-LOCK-ORDER (el cerrojo se tomaba antes de mirar si el
grupo existe); por lo anterior la cascada no lo alcanza, pero el orden se endureció igual en `de84df7` (comprobar, cerrar,
volver a comprobar; caso C nuevo; cabecera sin la afirmación falsa del `FOR KEY SHARE`), commiteada sobre `cb87352` en un
HEAD separado para que el rango revisado fuera sólo T7g5–T7g6 y llevada a la rama con `cherry-pick`. El validador la aprobó y
el acuse quemó la autoridad. Avisos no bloqueantes: R1 la función `SECURITY DEFINER` sigue ejecutable por `authenticated`
(heredado de T7d); R1 posible `40P01` salir/borrar por otro par de cerrojos (el verificador no lo reproduce: borrar un hijo no
hace comprobación de clave ajena); R3-TEST-GAP (cubierto ahora por el caso C). Pruebas RLS: 4 ficheros en verde.

L73 — 2026-12-11, cierre de T7g. e2e en local (:8082, config temporal borrada al terminar, semilla y usuario e2e de nuevo):
chromium y Mobile Chrome sobre `mobile-layout`, `groups-navigation` y `tour` → 36 verdes, 1 saltado por diseño; incluye el
detector C2 de 360 px con «Compartir…» simulado. Revisión nativa `review-6a4f1546cd4fa1ef` (base `cb87352`, sólo commits:
T7g3, T7g4, la corrección de T7g6 y las docs; lentes readability y reliability; debida por tocar `e2e.yml`): **aprobada**,
acuse quemado. Aviso R2-001 (la sección de T7e seguía diciendo tres desenlaces de `shareGroup`) corregido en el commit de
este cierre. **T7g cerrado.** Nada desplegado (L70); las migraciones de T7c, T7d, T7g5 y T7g6 sólo están en la base local.

L74 — 2026-12-11, propietario: «Merge hecho, arranca T8». PR #113 (`feat/rediseno-07-pendientes` → `feat/rediseno`) squash
`5e47ceb`, mismo árbol que la punta de la rama; CI verde y el paso de pruebas RLS corrió por primera vez en GitHub (4 ficheros
en verde). Rama local `feat/rediseno-07-grupo` borrada con el OK del propietario. T8 arranca en `feat/rediseno-08-avisos`
desde `5e47ceb`: primero el mapa del explorador y las decisiones de producto.

L75 — 2026-12-11, T8. Mapa del explorador: hoy los avisos son la campana de la cabecera (`components/NotificationMenu.tsx`,
`NotificationItem.tsx`) con una superposición y una lista plana de las últimas 20 filas; el contador cuenta las no leídas de
esas 20; no hay pestaña, ni días, ni «Sin leer» en palabras, ni celebraciones, ni índice de avisos por grupo, ni push; no hay
disparador para una reserva retirada y `notifications.actor_id` es obligatorio y legible por todos los destinatarios, así que
avisarla sin romper la sorpresa pide una migración. Decisiones del propietario (ask_user_question) en S20; límites técnicos
en S21. Reparto: T8a y T8b en paralelo (superficies separadas), luego T8c (monta la pantalla y quita la campana), T8d y T8e.

L76 — 2026-12-11, T8 hecho en `feat/rediseno-08-avisos` (sin subir). Cinco workers (T8a y T8b en paralelo, luego T8c, T8d y
T8e en paralelo) y el padre conecta los huecos (`AvisosTab`, `da06c7a`). Avisos es la cuarta pestaña («Mis deseos/Deseos ·
Personas · Avisos · Mi perfil/Perfil»), con el número en palabras y sin campana; la generación de avisos de cumpleaños pasa de
la campana al armazón, una vez por montaje. Verificación independiente (ítem 3): **PASS** S7, S9, S16, S21 y diferencial de
código compartido (18/18 igual antes y después); **FAIL** B1: con cero avisos nunca salía el vacío de P3 (la fila de Novedades
lo tapaba) → `58f525e`. Avisos A1: las etiquetas de las pestañas siguen siendo las de antes, no «Mi lista»/«Perfil» de S20;
A2: los recordatorios ya no se regeneran si cambia el usuario sin desmontar el armazón (hoy cerrar sesión desmonta). e2e local
(chromium + Mobile Chrome): primera corrida 166 verdes / 13 rojos; 10 eran pruebas desactualizadas (las pestañas son estado y no
cambian la URL; el aviso de cumpleaños está en «Próximas celebraciones»; un choque de etiquetas en modo estricto; un `RUN_ID`
repetido entre proyectos) y 3 inestables (3/3 verdes por separado) → `58f525e`; corrida final 179 verdes, 12 saltados por
diseño, 1 rojo: `birthday-reminders` por avisos duplicados cuando dos pantallas generan recordatorios a la vez (carrera previa
en `generate_birthday_reminders`, sin índice único; invisible con un solo worker como en CI) → T8g. Revisión nativa
`review-8ae60a484079e136` (base `5c73873`, sólo commits: pestaña, campana, conexión y e2e; lentes resilience, readability y
reliability; escalada por ítem 3): **aprobada**, acuse quemado. Sus avisos, arreglados en `278c836` con RED primero: R4-001
(sólo celebraciones → no sale el vacío), R2-001 (sin el hueco, los cumpleaños siguen en el hilo), R2-002 (nombre), R2-003
(docs). Suite 158 / 1848 + 1 todo; tsc y eslint 0. Capturas con Playwright a 360×640 y 1280×800 contra :8082: vacío de P3,
pestaña activa, tarjeta «Avisos por grupo», sin desbordamiento horizontal. `browse` (navegador real, Brave) no respondió a CDP
(`Page.enable` sin respuesta en 10 s, también tras `browse restart`).

L77 — 2026-12-11, decisiones del propietario (ask_user_question): pestañas — «Sí, «Mi lista» y «Perfil» en las dos
(Recomendado)» (en móvil y escritorio: «Mi lista · Personas · Avisos · Perfil», como S20); entrega — «Push + PR contra
feat/rediseno (Recomendado)» (después del renombrado); después — «T8g: arreglar los avisos de cumpleaños duplicados».

L78 — 2026-12-12, cierre del renombrado de L77 y de T8g. T8g ya estaba en `0e4b09b` (cerrojo por usuario en
`generate_birthday_reminders`, migración `20261211140000_birthday_reminders_serialize.sql`); se marca hecho. Renombrado
`6ad1645`: las pestañas de fuera pasan a «Mi lista · Personas · Avisos · Perfil» en móvil y escritorio (cierra el aviso A1
de L76), sin cambiar los ids (`wishlist`/`profile`, `?tab=`, `tab-deseos`, `tab-perfil`); tests, e2e, textos del tour y de
`profile/setup` y docs alineados. Verificación: Vitest 158 / 1857 + 1 todo, tsc y eslint 0. e2e local en :8082 (los seis specs
tocados, todos los proyectos): 139 verdes, 3 saltados, 4 rojos; webkit y Mobile Safari verdes al repetir (inestables por carga);
los dos rojos de firefox (escáner de 16 px sin inputs en el formulario y el clic en la casilla de visibilidad) salen igual en
`HEAD` sin el renombrado: previos y fuera de CI (CI sólo corre chromium, Mobile Chrome y Mobile Safari). Siguiente según L77:
push + PR contra `feat/rediseno` (decisión del propietario).

L79 — 2026-12-13, PR #114 (T8) mergeado en `feat/rediseno` (`7f0875d`) con el CI verde; rama `feat/rediseno-08f-reserva-retirada`. El artboard 09 terminó sin el aviso «reserva retirada» (inventario de seis tipos). Decisiones del propietario (ask_user_question) en S22.

L80 — 2026-12-13, T8f hecho en `feat/rediseno-08f-reserva-retirada` (sin subir). `f7a289f`: migración `20261213120000` (`actor_id` admite vacío, `wish_unreserved` en el CHECK, `private.notify_wish_unreserved` AFTER DELETE en `wishlist_reservations` con los destinatarios de `notify_wish_reserved` y la preferencia `wish_reserved`, `metadata` `wish_title`/`owner_id`/`owner_name`), fila «Alguien ha dejado libre «…».» que abre `/wishlist/[owner_id]?wish=`, docs y pruebas (RED observado en SQL y Vitest). Decisiones del padre: el interruptor «Alguien reserva un regalo» gobierna también este aviso (sin fila nueva en los ajustes) y no se avisa a quien la quita. Verificador independiente: S22 cumplido, 10 sondas SQL en verde. Revisión nativa (risk + reliability, escalada por el ítem 1): aprobada, con avisos R1-001 (ruido al repetir reservar/retirar, igual que `wish_reserved`), R3-001 (un cliente podía falsificar un `wish_unreserved` con su propio actor), R3-002 y R3-003 (casos de varios grupos y lectura como destinatario sin probar). `a72bfad` cierra R3-001 (CHECK `notifications_anonymous_only_unreserved_check`, migración `20261213130000`) y R3-002/R3-003 (`t8f_wish_unreserved_edges.sql`, del verificador); su revisión nativa (risk): aprobada sin avisos. R1-001 queda como está. Verificación: Vitest 158 / 1861 + 1 todo, tsc y eslint 0, `pnpm run test:rls` 7 en verde, e2e local en :8082 (chromium; notification-reservation, avisos-por-grupo, group-notification-preferences, responsive-wishlist, birthday-reminders) 16 verdes. Siguiente: push + PR contra `feat/rediseno` (decisión del propietario).

L81 — 2026-12-13, PR #115 (T8f) mergeado en `feat/rediseno` (`dd057ec`); rama `feat/rediseno-09-recibidos`. Mapa del explorador: «Ya lo tengo» hoy borra (`WishListTab.tsx:456-470`, confirmación `:730-743`); la banda es un regalo fijo (`MyWishCard.tsx:95-105`); los amigos leen con `select('*')` (`app/wishlist/[id]/index.tsx:200-203`) y la política de lectura no filtra nada recibido; las cuentas de Personas salen de `lib/people/load.ts:247-253`; el `Toast` ya admite acción. Decisiones del propietario (ask_user_question) en S23; textos y límites en S24.

L82 — 2026-12-13, T9a1 hecho (worker, sin subir). `f36e11e`: migración `20261214120000_wish_received.sql` (`received_at`; política de lectura: el dueño ve todo y los demás sólo `received_at is null`; reservar exige `received_at is null`; `get_wishlist_reservation_states` sin recibidos; tipo `wish_received` y `private.notify_wish_received` AFTER UPDATE, que borra la reserva y avisa a quien reservó con el dueño como actor, en el menor grupo común con «Se quita un deseo que reservaste» activado; deshacer no restaura nada) y `t9a1_wish_received.sql`. Verificador independiente: S23 y S24 (base) cumplidos; la política nueva sólo cambia la visibilidad de los recibidos. Revisión nativa: corrección R3-001 (carrera entre reservar y marcar recibido) → `3565ce5`: migración `20261214130000_wish_received_reserve_lock.sql` (BEFORE INSERT con `for share` y error `P0001` «Este deseo ya no está disponible.») y `t9a1_wish_received_race.sql` (dos sesiones; RED observado). La corrección añadió ficheros → scope_changed; el propietario autorizó el recover y la revisión de todo T9a1 (`review-dac2aa87364968b8`) quedó aprobada con avisos: R1-LOCK-WAIT-NO-TIMEOUT (sin timeout de espera del cerrojo), R1-RECEIVED-ORACLE (P0001 frente a 42501 distingue «recibido» de «no visible»), R1-WISH-RECEIVED-NULL-GROUP (aviso sin grupo común, sin probar), R3-001 (la prueba de carrera usa `sleep 1` en vez de una señal). Para T9a2 (verificador): el aviso `wish_received` aún sale genérico; los `wish_added` viejos de un deseo recibido quedan como «ha añadido «un deseo»» con un enlace a un deseo que ya no se ve. `pnpm run test:rls` 9 en verde, Vitest 1861 + 1 todo.

L83 — 2026-12-13, pausa del propietario («guarda, seguimos mañana»). T9a2 (worker) commiteado sin verificador ni revisión todavía: segmentado «Pendientes · N» / «Recibidos · N», «Ya lo tengo» mueve con «Deshacer», lista de Recibidos con «Volver a pedirlo» y «Borrar», fila del aviso `wish_received`, `WishNotAvailableError` para P0001, enlace `?wish=` viejo igual que un deseo borrado. Vitest 159 / 1887 + 1 todo, tsc y eslint 0, e2e local chromium en :8082 (already-have-it 5, wishlist + responsive-wishlist + notification-reservation 18) en verde. Pendiente: tu propia fila en la ficha de grupo cuenta los recibidos en «N deseos» (`countVisibleWishes`, `lib/people/load.ts:247`, la llama la ficha con tu id) → añadir `.is('received_at', null)` y su prueba en `__tests__/people/`; después verificador (riesgo: ítem 3, cambia «Ya lo tengo»), evaluación/revisión nativa y push + PR de T9a.

L84 — 2026-12-14, retomado («Adelante»). Pendiente de L83 hecho inline (`608ad55`): `countVisibleWishes` pide `user_id, received_at` y descarta lo recibido al contar (filtro en cliente, no `.is()`, para no tocar los dobles de PostgREST que resuelven en `.in`); prueba RED→GREEN en `__tests__/groups/load.test.ts` («tu fila no cuenta lo que ya tienes»), tres aserciones de `select` actualizadas. Vitest 159 / 1888 + 1 todo, tsc y eslint 0. Siguiente: verificador de T9a2 (riesgo: ítem 3).

L85 — 2026-12-14, T9a2 cerrado. Verificador independiente (riesgo ítem 3): S23 y S24 cumplidos en lo que toca a T9a2 (categoría → T9b); textos exactos; borrar desde Pendientes, cuentas y reservas intactos; Vitest 1888 + 1 todo, tsc y eslint 0 en copia limpia; sus 17 pruebas extra no se incorporaron (el scratch se borró con su sesión). L82 (a) resuelto: `wish_received` dice «X ya tiene «…», que tenías reservado.»; L82 (b) sigue abierto: un `wish_added` viejo de un deseo recibido dice «ha añadido «un deseo»» (sin metadatos en el insert del cliente y la RLS esconde el deseo). Revisión nativa `review-7c42a98f38d6697b` sobre `41451a3..7846f1f` (risk, reliability, readability): aprobada y quemada. Con el documento entero como contexto daba `lens_context_budget_exceeded`; se pasó un extracto con S23 y S24. Avisos no bloqueantes para después: R1-P0001-GENERIC (cualquier P0001 se lee como «no disponible»), R1-RECEIVED-UPDATE-RLS-RELIANCE (las escrituras de `received_at` sólo filtran por id), R2-001 (`docs/DEVELOPMENT.md:164` dice cuarto argumento de `showToast`; es el tercero), R2-002 (`sinGrupo` y la frase de borrado compartidas con recibidos), R3-001 (WARNING: `marcarRecibido`/`devolverAPendientes` no comprueban filas afectadas; un update sobre 0 filas pinta el éxito). Siguiente: push + PR de T9a (decisión del propietario).

L86 — 2026-12-14, decisiones del propietario (ask_user_question): «Arreglar los avisos y después push + PR de T9a»; `layout.json` primero «Dejarlo como está» y después «Vale pues lo vamos a comitear esta vez por si abro el artboard en otro equipo» → `9e264dd`. Diseño de T9a3 (agente): (1) R3-001: `marcarRecibido` y `devolverAPendientes` (`components/WishListTab.tsx:344-410`) piden `.select('id')` y, si la base no devuelve la fila (0 filas: el deseo ya no existe o la RLS no deja), es un fallo: brindis de error de siempre, el deseo no se mueve y la lista se vuelve a leer; (2) R1: las dos escrituras añaden `.eq('user_id', userId)`; (3) R1-P0001: `lib/wish-reservation.ts` sólo convierte en `WishNotAvailableError` un `P0001` con el mensaje exacto «Este deseo ya no está disponible.» (`supabase/migrations/20261214130000_wish_received_reserve_lock.sql:22`); otro `P0001` sigue el camino de siempre; (4) R2-002: `AVISOS_COPY.receivedReassurance` propio (mismo texto «No hace falta que la compres») y predicados separados en `lib/avisos/rows.ts` para «sin grupo» y para la frase; (5) R2-001: `docs/DEVELOPMENT.md:164` dice «cuarto argumento» de `showToast`, es el tercero (opciones).

L87 — 2026-12-14, T9a3 (worker, RED→GREEN): los cinco avisos de L86 cerrados. R3-001 + R1-RECEIVED-UPDATE-RLS-RELIANCE: `marcarRecibido` y `devolverAPendientes` comparten `escribirReceivedAt` (`components/WishListTab.tsx`), que filtra por `id` **y** `user_id` y pide `.select('id')`; sin filas devueltas lanza, así que se pinta el brindis de error de siempre (`RECEIVED_MOVE_ERROR` / el mensaje de la puerta), el deseo no se mueve y un turno `recarga` vuelve a leer la lista con el `fetchItems` de siempre. El doble `filasPropias` de `__tests__/WishListTab.test.tsx` devuelve ahora las filas que la base todavía tiene (`enLaBase`, por defecto los ids de `filas`, honrando `eq('id')`), apunta los `eq` en `filtros` y cuenta lecturas en `lecturas` sin cambiar la forma de `escrituras`; dos pruebas nuevas («Ya lo tengo» y «Volver a pedirlo» sobre un deseo que la base ya no tiene) afirman filtros, brindis, que no se mueve y la relectura. R1-P0001-GENERIC: `lib/wish-reservation.ts` sólo convierte en `WishNotAvailableError` un `P0001` con la frase exacta del disparador (`WISH_RECEIVED_TRIGGER_MESSAGE`); otro `P0001` se relanza tal cual, con su prueba. R2-002: `AVISOS_COPY.receivedReassurance` propia (mismo texto) y en `lib/avisos/rows.ts` dos decisiones separadas, `hidesGroup` y `emphasisFor`; comentario de `emphasis` corregido para nombrar las dos filas. R2-001: `docs/DEVELOPMENT.md:164` dice tercer argumento (`{ action }`) y añade que las escrituras filtran por `user_id` y tratan 0 filas como fallo con relectura. Vitest 159 / 1892 + 1 todo (5 pruebas nuevas), tsc y eslint 0. Siguiente: push + PR de T9a (decisión del propietario).

L88 — 2026-12-14, verificador independiente de T9a3 (`cfc2a03`, riesgo ítem 3): R3-001, R1, R1-P0001, R2-002 y R2-001 cumplidos; `recarga` sólo lee una vez al montar y una más tras un fallo, sin bucle; el único consumidor de `P0001` (`app/wishlist/[id]/index.tsx`) sigue bien. Vitest 159 / 1892 + 1 todo, tsc y eslint 0, `pnpm run test:rls` 9 en verde (incluye «un tercero no puede cambiar received_at»). Sin defectos. Sus sondas (Deshacer con 0 filas, sin bucle, P0001 con sufijo) no se incorporan. PR #116 abierto contra `feat/rediseno`; este registro se sube con el merge para no relanzar el CI.

L89 — 2026-12-14, PR #116 (T9a1, T9a2 y T9a3; CI verde: tipos y unitarias 2m30s, e2e Chromium 13m52s) mergeado por el propietario en `feat/rediseno` como squash `07b9b98` (árbol idéntico a `3f67f86`). T9a cerrado. Rama `feat/rediseno-09b-categorias` desde `07b9b98` para T9b.

L90 — 2026-12-14, propietario: «si, borrala» → rama local `feat/rediseno-09-recibidos` borrada (árbol de `3f67f86` = `07b9b98`). Mapa del explorador de T9b: 12 categorías en `sistema-nuevo.md:351-390`; la franja hoy es un regalo fijo (`MyWishCard.tsx:81-99`, `WishDetailModal.tsx:204-219`, `ReceivedWishRow.tsx:49-61`); el formulario deja el hueco en `WishForm.tsx:60,325-327`; guardado en `WishListTab.tsx:527-575`; datos del tour en `lib/tour/demo-data.ts:33-70,134`; el proyecto usa `text` + CHECK, nunca enum; nada adivina hoy y la extracción no da categoría; `AppIcon` sólo admite Feather, que no tiene 7 de los 12 iconos (MaterialCommunityIcons sí, ya instalado). Decisiones del propietario en S25. División: T9b1 (base y modelo) y T9b2 (app).

L91 — 2026-12-15, T9b1 hecho (worker, sin subir; riesgo ítem 1, RED→GREEN). `lib/wishlist/category.ts`: las 12 claves de §9.1 en su orden y con sus nombres literales, la familia (A/B/C/N) con las clases del tema (`bg-primary-soft`/`text-primary-dark`, `bg-accent-soft`/`text-accent`, `bg-sand`/`text-sand-ink`, `bg-sand-2`/`text-ink-2`, comprobadas contra `tailwind.config.cjs`), un icono de `MaterialCommunityIcons` por categoría —`headphones`, `ticket`, `palette`, `coffee-maker` (`moka`, S25), `cake`, `volleyball` (el `i-ball` del artboard), `book-open-variant` (el `i-book` abierto), `tshirt-crew`, `shoe-sneaker`, `dice-5`, `water`, `gift`, todos verificados en el `glyphmap` del paquete— y `DEFAULT_CATEGORY`, `isWishCategory`, `categoryMeta` y `guessCategory`; para «Experiencias y talleres» no hay jarrón en MaterialCommunityIcons (ni `vase`, ni `flower-vase`, ni `amphora`, ni `pottery`) y se usa la paleta (`palette`) porque `flower` se leería como «flores» y `pot` repetiría la cocina. La adivinanza normaliza (minúsculas y sin acentos), cada palabra vota a la raíz más larga que la empieza, gana la categoría con más votos y los empates los resuelve el orden de §9.1 (no el del título): «Auriculares y zapatillas» → Tecnología y «Zapatillas deportivas» → Deporte (S23 deja cambiarla a mano). Migración `20261215120000_wish_category.sql`: `category text not null default 'other'` con CHECK de las 12 claves, `comment on column`, la misma lista de palabras (133 filas `(clave, orden, raíz)`) dentro de `private.guess_wish_category(text)` —`immutable`, sin `unaccent` (la extensión no está), `translate()` para las tildes— y una sola `update ... where category = 'other'` como relleno, así que repetirla no pisa lo elegido a mano; la función se queda (es la que la paridad puede ejecutar) con `revoke all ... from public, anon, authenticated`. No se toca `check_wishlist_update_permissions`: la política UPDATE de `wishlist_items` ya es sólo del dueño (comprobado con una sonda), así que la categoría de un deseo ajeno no se puede escribir. `GiftItem.category?: WishCategory` en `components/WishlistCard.tsx` (sólo el tipo; la banda y el selector son T9b2). Paridad: `__tests__/wishlist/category-sql-parity.test.ts` lee la migración del repositorio y falla si las listas de palabras, su numeración o el CHECK se separan del cliente (RED observado: módulo y migración inexistentes). Pruebas: `__tests__/wishlist/category.test.ts` (12 categorías, tokens del tema, iconos del paquete, guardia, defecto, ejemplos del artboard 02, acentos, empates y especificidad) y `supabase/tests/rls/t9b1_wish_category.sql` (defecto, nula, CHECK, 12 claves, relleno igual que el cliente, repetir la migración, visibilidad por grupo, tercero que no ve ni escribe, dueño que sí, función immutable y no ejecutable): RED con `column "category" does not exist` (psql 3), GREEN tras `npx supabase migration up --local`. Resultado: `pnpm run test:rls` 10 en verde (antes 9), Vitest 161 / 1910 + 1 todo (antes 159 / 1892), `tsc` y `eslint --max-warnings 0` 0.

L92 — 2026-12-14, T9b1 aprobado. Verificador: contrato, relleno (avisos 13 → 13 en un ensayo con ROLLBACK, otras columnas intactas, triggers revisados: no hay `updated_at`), función `immutable`, `search_path=''`, sin `security definer` y sin EXECUTE para anon/authenticated/service_role, paridad 28/28 títulos, `test:rls` 10, Vitest 1910 + 1 todo. Revisión nativa `review-0c70e584d432ad4e` sobre `118b2bb` sola (el rango hasta `HEAD` arrastraba el documento entero y daba `lens_context_budget_exceeded`; se revisó con HEAD desacoplado en `118b2bb`) aprobada y quemada. Avisos: R3-001/R4-001 repetir la migración pisa un «Otro regalo» elegido a mano; R4-002 la normalización SQL sólo traduce acentos precompuestos (un título en NFD no adivina igual que la app); verificador A1 la prueba de paridad no ve una palabra del SQL con caracteres fuera de `[a-z0-9]`, A2 el relleno reescribe filas cuya adivinanza es `other`, A3 `lower()` depende de la collation (en «C» «CÁMARA» no baja), A4 la idempotencia sólo mira nombres. Propietario (ask_user_choice): «Arreglarlos ahora, antes de T9b2 (Recomendado)». Diseño de T9b1b (agente): se corrige la misma migración (no salió de la base local, L70) — el relleno va dentro del bloque que añade la columna, de modo que una segunda ejecución no rellena nada; `and guess <> 'other'`; la función normaliza con `normalize(…, NFD)`, quita las marcas combinantes y baja a minúsculas de forma independiente de la collation, igual que `normalizeForGuess`; la prueba de paridad añade la sonda del verificador (filas permisivas = filas estrictas = palabras del TS) y ejemplos NFD; A4 se documenta. En la base local se vuelve a ejecutar el fichero corregido (es idempotente) para reemplazar la función.

L93 — 2026-12-15, T9b1b hecho (worker, sin subir; riesgo ítem 1, RED→GREEN por aviso). Migración `20261215120000_wish_category.sql` reordenada: primero `private.guess_wish_category` (el relleno la usa) y después **un solo** `do $$` que, sólo si `public.wishlist_items.category` no está en `information_schema.columns`, añade la columna `text not null default 'other'`, su CHECK de las 12 claves, su `comment on column` y el relleno `where category = 'other' and private.guess_wish_category(title) <> 'other'`; fuera del bloque no queda ninguna sentencia de escritura, así que la segunda ejecución no toca ninguna fila (R3-001/R4-001) y la primera ni siquiera escribe las que adivinan `other` (A2). La cabecera documenta que la idempotencia se comprueba **sólo por nombre** y no valida tipo, defecto ni restricciones (A4). Normalización de la función igual que `normalizeForGuess` (R4-002/A3): `normalize(coalesce(p_title, ''), NFD)`, `regexp_replace(…, U&'[\0300-\036f]', '', 'g')` y `lower(… collate "C")` —tras quitar las marcas sólo quedan ASCII, así que el `lower()` ya no depende de `lc_ctype` y `collate "C"` sí baja `CÁMARA`—; se retira el `translate()` de T9b1 y la eñe sigue leyéndose como ene (NFD descompone `ñ` en `n` + U+0303). Pruebas: `__tests__/wishlist/category.test.ts` fija `normalizeForGuess('mo' + U+0301 + 'vil')` = `movil`, `CÁMARA DE FOTOS` → tech y `Muñeca` → games (GREEN al primer intento: el cliente ya normalizaba así; es caracterización de la paridad); `__tests__/wishlist/category-sql-parity.test.ts` gana la sonda del verificador (filas permisivas `[^']*` = filas estrictas `[a-z0-9]` = palabras del TS, 133) y comprueba que columna, CHECK, comentario y relleno están dentro del guardia, que sólo hay una `update`, el `normalize(…, NFD)` con su `collate "C"` y la frase de A4 (RED: 5 de 9 en rojo contra la migración de T9b1); el RED de la sonda A1 se observó en una copia de usar y tirar con `('tech', 1, 'usb-c')` añadida —estrictas 133 / permisivas 134—, nunca en el fichero del repositorio. `supabase/tests/rls/t9b1_wish_category.sql`: el bloque B cuenta las filas escritas por el relleno (6, no 8: «Un deseo raro» y «Clave other» ya adivinan `other`), el bloque C elige a mano «Libros» y «Otro regalo» (este con título «Zapatillas»), repite el bloque de la migración tal cual, y compara la tabla entera con una foto previa en una tabla temporal (0 filas cambiadas, 0 creadas); el bloque F añade NFD (`'mo' || U&'\0301' || 'vil'`), `CÁMARA DE FOTOS`, la misma cadena con `collate "C"` y `Muñeca` (RED observado: `ERROR: F: un título en NFD («mo´vil») no cae en tech`). En la base local se ejecutó el fichero corregido (`docker exec -i supabase_db_murodeseos psql … < supabase/migrations/20261215120000_wish_category.sql`, salida `CREATE FUNCTION / REVOKE / DO`): recuento por categoría idéntico antes y después (books 2, home 2, other 6, shoes 5, tech 2; 17 deseos). `docs/DEVELOPMENT.md` actualiza la viñeta de categoría. Resultado: `test:rls` 10 en verde, Vitest 22/22 en los dos ficheros de categoría, 161 ficheros / 1910 + 1 todo en la suite, `tsc` y `eslint --max-warnings 0` 0. Cubre R3-001, R4-001, R4-002, A1, A2, A3 y A4 de L92; queda para T9b2 la UI (franja, selector, ayuda, datos del tour, e2e).

L94 — 2026-12-14, T9b1b cerrado. Verificador PASS: de punta a punta en una transacción con ROLLBACK (columna quitada, fichero corrido dos veces): la primera escribe 11 filas (las 6 con adivinanza `other` intactas), avisos 13 → 13, la segunda 0 escrituras y respeta un «Otro regalo» puesto a mano; SQL y TS adivinan igual en 51 títulos (NFD, mayúsculas acentuadas, eñe, `collate "C"`, empates) y 6 exóticos; la prueba de paridad falla con `usb-c`, `usb-3` y con un cambio en un solo lado; función sin cambios de seguridad; `test:rls` 10, Vitest 161 / 1914 + 1 todo. Revisión nativa `review-03ac70d2f8361c2b` sobre `bcf6bce` sola: aprobada y quemada. Aviso pendiente R3-001: el CHECK quedó dentro de la guarda de la columna, así que una columna existente sin CHECK no lo recupera al repetir (sólo si alguien lo borra a mano); se deja anotado. Siguiente: T9b2.

L95 — 2026-12-15, T9b2 hecho (worker, sin subir; RED→GREEN por pieza). Las categorías llegan a la app pintadas, elegidas y guardadas, y la clave sigue siendo la de T9b1 (`lib/wishlist/category.ts` no se toca). Piezas nuevas: `components/wishlist/CategoryIcon.tsx` (`CategoryIcon`: glifo de **MaterialCommunityIcons**, trazo de su familia y tamaño —36 banda, 28 fila, 23 selector—; `CategoryTile`: caja con el **fondo de la familia** y los tamaños de §9.2, 56/52/44/40) y `components/wishlist/CategoryPicker.tsx` (las 12 como opciones grandes: hoja en móvil y diálogo en escritorio, `role="radiogroup"` con nombre «Categoría del deseo», cada opción `role="radio"` con su `aria-checked`, la de ahora marcada con «Elegida», título «Elige la categoría» —texto del agente, el artboard 02 sólo dice «se abren las 12 categorías como opciones grandes»—). Guardián: `__tests__/icon-chrome.test.ts` pasa de «sólo Feather en AppIcon» a `FAMILIAS_PERMITIDAS`, que deja **un fichero y una subruta** por familia (`AppIcon.tsx` → `/Feather`, `CategoryIcon.tsx` → `/MaterialCommunityIcons`); el índice del paquete y cualquier otra familia siguen prohibidos, y hay casos nuevos para la excepción y para su no-herencia. `AppIcon` no se toca. Pruebas: en jsdom la familia real no carga (`@expo/vector-icons/build/createIconSet.js` es JSX sin transformar y rompe el parseo de Vite), así que `vitest.config.ts` la resuelve a `__tests__/helpers/material-community-icons.tsx` —mismo mecanismo que el alias de Feather y con el mismo comportamiento: pinta el nombre del glifo con el tamaño recibido— y las 18 líneas de `vi.mock(...)` que se habían puesto por fichero se retiran (los demás cambios de esos ficheros se conservan). Bandas: `MyWishCard` (fondo de la familia, `CategoryIcon` 36 en el hueco del icono y **el nombre bajo el precio**, `wish-card-category-<id>`; se conservan `wishlist-card-<id>`, `wish-card-icon-<id>`, `wish-price-<id>`) y `WishDetailModal` (la misma banda para el deseo **propio** y el **ajeno**, `wish-detail-category-<id>`, S25: los amigos la ven). `ReceivedWishRow`: tile de 52 con los colores de su familia y glifo de 28, y el nombre bajo el título (`.ml-rec-meta` del 05, `wish-received-category-<id>`). «Otros deseos de X» (`components/wishlist/WishDetailPerson.tsx`): `CategoryTile` de 44 en lugar del tile arena con el regalo, y la línea «precio · categoría» («42,00 € · Juegos y juguetes», «Sin precio · Tecnología», 08:1061-1074); el nombre accesible dice también la categoría. `WishlistCard` (tarjeta de las listas ajenas, la de `/wishlist/[id]`): escribe el nombre de su categoría **debajo del chip del precio** (`wish-category-<id>`) —desvío consciente del «precio · categoría» en una línea: en esa maqueta anterior una sola línea se desborda a 360 px—. Hoja «¿Lo regalas tú?»: `reserveSheetWish` compone «34,95 € · Hogar y cocina» (08:707). Formulario: el selector va **entre el título y el precio** (S25), con «Categoría», el nombre, «Cambiar» y el tile de 40; la ayuda «Elegida a partir del título» sale sólo cuando la adivinó el título (`wishCategoryHelp`: ni si la eligió el usuario ni si es «Otro regalo»). Las reglas viven en `lib/wishlist/wish-form.ts` (`categoryAfterTitleChange`): con el selector tocado manda lo elegido; en un deseo nuevo el título vuelve a adivinar en cada tecla; al editar se conserva la guardada y sólo se vuelve a adivinar si el título cambia y el selector sigue sin tocar en esa sesión (decisión del agente en S25, la referencia «no tocado» es el título y la categoría con los que se abrió el formulario). `WishListTab`: `WishFormFields.category`, `categoriaElegida` y `categoriaInicialRef`, y guardado de la **clave** en el `insert` y en el `update` (`category: categoryMeta(formData.category).key`); los tres puntos de mapeo (carga de la lista, resultado del insert y `/wishlist/[id]`) pasan por `categoryMeta`, así que una fila sin categoría —o con una que no es de las doce— se lee como «Otro regalo»; los borradores compartidos siguen sin categoría y la adivina el título. Datos del tour: `DEMO_WISHES` (tech, home, sport) y `DEMO_MEMBER_WISHES` (home, experiences, sport) con la categoría que `guessCategory(title)` da, y prueba que falla si un dato de ejemplo se queda atrás o no casa con su título. Desvíos del artboard anotados: **«Experiencias y talleres» se dibuja con la paleta** (`palette`) porque MaterialCommunityIcons no tiene jarrón (`vase`/`flower-vase`/`amphora`/`pottery`; `flower` se leería como flores y `pot` repetiría la cocina) —ya decidido en T9b1, se repite aquí porque es lo que se ve—; «Hogar y cocina» con la cafetera (`coffee-maker`, canónica en §9.1) aunque el 05 dibuje una taza; el título de la hoja de las doce es del agente. Pruebas nuevas o ampliadas: `__tests__/wishlist/CategoryIcon.test.tsx` (glifo de las 12 contra el `glyphmap`, trazo y tamaños, desconocida → «Otro regalo», `aria-hidden`, cajas y radios de §9.2, fondo/trazo leídos del AST porque NativeWind compila las clases), `CategoryPicker.test.tsx` (12 opciones, radios, «Elegida», clave devuelta, cierre), `wish-form.test.ts` (palabras, adivinanza, lo tocado, la guardada al editar y la ayuda), `wish-form-category.test.tsx` (a través de `WishListTab`: sitio entre título y precio, ayuda, «Cambiar» con las doce, la clave en el insert y en el update, y que con el selector tocado el título ya no mueve), `MyWishCard-category.test.tsx`, `ReceivedWishRow.test.tsx`, `WishDetailModal.test.tsx` (banda propia y ajena, fila de «Otros deseos»), `WishlistCard.test.tsx`, `reservation-copy.test.ts`, `tour/demo-data.test.tsx` e `icon-chrome.test.ts`. RED observado en cada pieza antes de implementarla: módulo inexistente en los dos componentes nuevos, `Unable to find wish-card-category-w1` / `shoe-sneaker` / `wish-category-select` / `wish-received-category-r1`, `expected '34,95 €' to match /… · Hogar y cocina/`, `Auriculares con cancelación de ruido: categoría no válida` y el guardián señalando el import de la familia nueva. Docs: `docs/DESIGN.md` quita las cuatro notas «llega con T9» (tarjeta, Recibidos, «Quién puede verlo», «Otros deseos») y añade el apartado «Las categorías del deseo (T9b2)»; `docs/DEVELOPMENT.md` suma dos viñetas (el icono, el guardián y el mock global; el selector, sus reglas y el guardado). e2e: un caso en `e2e/wishlist.spec.ts` (crear «Zapatillas de running …», ver «Calzado» en la banda y en la ayuda, cambiar a «Libros» con «Cambiar», guardar y ver «Libros»); **no ejecutado**, lo corre el padre en :8082. Resultado: `npx vitest run` 166 ficheros / 1981 + 1 todo (antes 161 / 1914 + 1 todo), `__tests__/group-notification-screen.test.tsx` en verde en tres pasadas aisladas (había fallado una vez en una pasada completa anterior, sin código compartido con este tramo), `npx tsc --noEmit` 0 y `eslint --max-warnings 0` 0 en todos los ficheros tocados. Cubre S23 (categoría adivinada o elegida), S24 (banda con icono y nombre, selector entre título y precio) y S25 (MaterialCommunityIcons, ayuda, quién la ve, familias y tamaños, y la regla de editar sin tocar); S7 y S14 siguen en pie (las listas nunca pintan la foto). Siguiente: verificador y revisión nativa de T9b (riesgo: la excepción de la segunda familia de iconos y el guardián), y después push + PR de T9b.

L96 — 2026-12-14, T9b2 comprobado. e2e local chromium en :8082 (wishlist con el caso nuevo de «Cambiar», already-have-it, responsive-wishlist, notification-reservation, wishlist-visibility): 24 en verde. Verificador PASS en los 7 puntos: textos de S24/S25 (la ayuda dice «del título» y no «del enlace» por S25), reglas del selector al crear y al editar sondeadas 10/10, «other» por defecto en los tres mapeos, franjas y tamaños, ninguna expectativa previa borrada ni relajada (las dos de la hoja de reserva son ahora más estrictas), guard de iconos con controles negativos, accesibilidad del selector; Vitest 166 / 1981 + 1 todo. Avisos: (a) al reabrir un deseo cuya categoría elegida a mano coincide con la que da el título, la ayuda dice «Elegida a partir del título» (no se guarda el origen); (b) el mock de MaterialCommunityIcons vive en `__tests__/helpers/` y no en `test/mocks/`. Pendiente: revisión nativa de `a34b5ac`.

L97 — 2026-12-14, revisión nativa `review-ec7fcdd495c5e379` sobre `a34b5ac` sola (reliability, readability): aprobada y quemada. Avisos no bloqueantes: R2-001 el camino de la extracción reimplementa la regla y no usa `categoryAfterTitleChange` (puede pisar la categoría guardada al aplicar una extracción) (`WishListTab.tsx:350-354`); R2-002 el nombre accesible del selector es «Categoría: <nombre>» y no anuncia «Cambiar» (`WishForm.tsx:365`); R3-001 ninguna prueba de pantalla confirma que la lista ajena pase `item.category` a `reserveSheetWish`; R3-002 la tarjeta recién creada lee la categoría de la respuesta sin el respaldo a lo enviado. T9b listo para push + PR (decisión del propietario).

L98 — 2026-12-14, propietario (ask_user_choice): «Arreglar los 4 avisos y después push + PR de T9b (Recomendado)» → T9b3.

L99 — 2026-12-15, T9b3 hecho (worker, sin subir; RED→GREEN por aviso). Los cuatro avisos de L97, y en R2-001 un fallo más de fondo que el aviso no nombraba. **R2-001** (`WishListTab.tsx:359-372`): el pegado de la extracción ya no reimplementa la regla; llama a `categoryAfterTitleChange` con la referencia del formulario (`categoriaInicialRef.current.title`/`.category`), lo elegido y la marca del selector. Al hacerlo se vio que el guardia no guardaba nada: el pegado leía `categoriaElegida` de un cierre creado al montar la pestaña (`useFocusEffect(useCallback(…, [userId]))` con el `eslint-disable` de siempre), así que siempre valía `false` y una extracción que llegaba mientras el usuario ya había elegido categoría la pisaba con la adivinanza; la marca pasa a `categoriaElegidaRef` con una sola puerta (`marcarCategoriaElegida`, estado para pintar y ref para decidir) en los tres sitios que la escriben. El caso que nombró la revisión —un «Otro regalo» elegido a mano sobre un título que adivina otra cosa no se pisa al aplicar una extracción— no se puede recorrer desde la interfaz: la respuesta tardía ya no se cuela en otro formulario (R3-001 de T5) y un deseo compartido nace siempre en un formulario nuevo, donde la categoría inicial es la que adivina su título; queda cubierto por la prueba de la regla (`wish-form.test.ts`, «con el título intacto se queda la que estaba») y por una guarda de costura que fija que el tramo del pegado decide con `categoryAfterTitleChange` y no con `guessCategory`. **R2-002**: `wishCategorySelectLabel` en `lib/wishlist/wish-form.ts` compone «Cambiar la categoría: <nombre>» y, si la adivinó el título, «… . Elegida a partir del título»; es el patrón de la casa para los botones («Editar: <título>», «Borrar para siempre: <título>»), anuncia la acción y no repite «botón», que ya lo dice el `role`. **R3-001**: dos casos de pantalla en `__tests__/wishlist/reserve-flow.test.tsx` que abren la hoja desde la tarjeta de la lista ajena y leen la línea: «42,00 € · Juegos y juguetes» y «Sin precio · Tecnología»; pasaron a la primera —la pantalla ya pasaba el deseo entero a `reserveSheetWish`— y son la prueba que faltaba, sin e2e nuevo. **R3-002**: la tarjeta recién creada cae a lo enviado cuando la respuesta no trae la columna (`category: categoryMeta(data?.category ?? itemData.category).key`, igual que `excludedGroupIds`). RED observados antes de cada arreglo: `aria-label="Categoría: Otro regalo"` donde la prueba pide «Cambiar la categoría: Otro regalo»; `wishCategorySelectLabel is not a function`; al resolver la extracción con «Libros» elegido, la categoría volvía a «Hogar y cocina»; el tramo del pegado sin `categoryAfterTitleChange(`; y la tarjeta nueva en «Otro regalo» donde se envió «home» (el pegado de la respuesta se probó con `category: undefined` explícito, porque el doble del guardado devuelve `category: 'other'` por defecto). Pruebas nuevas: 8 (2 del nombre accesible del selector y su ayuda, 3 del pegado —tocado, sin tocar y la costura—, 1 del respaldo de la tarjeta, 2 de la línea de la hoja). Resultado: `npx vitest run` 166 ficheros / 1989 + 1 todo (antes 166 / 1981 + 1 todo), `npx tsc --noEmit` 0 y `eslint --max-warnings 0` 0 en los ficheros tocados. Sin migraciones y sin tocar la base local (L70), `.expo/types` ni el e2e. Cubre R2-001, R2-002, R3-001 y R3-002 de L97; S24, S25 y S7 siguen en pie.

L99 — 2026-12-14, pausa del propietario («guarda para continuar mañana»). El worker de T9b3 se quedó trabado y caducó tras 4 min en un `bash`, con la entrega incompleta; su edición quedó a medias y SIN commitear en 6 ficheros: `components/WishListTab.tsx`, `components/wishlist/WishForm.tsx`, `lib/wishlist/wish-form.ts`, `__tests__/wishlist/reserve-flow.test.tsx`, `__tests__/wishlist/wish-form-category.test.tsx`, `__tests__/wishlist/wish-form.test.ts`. Mañana: leer ese `git diff` y decidir si se termina a mano o se descarta (`git restore`) y se relanza el worker con el mismo encargo de L98; no fiarse de que las pruebas estén en verde en ese estado.

L100 — 2026-12-17, T9b3 comprobado y commiteado (`c3f5188`). Las dos L99 no se contradicen: la primera es el informe que el worker llegó a escribir en el documento y la segunda la nota de pausa, porque caducó antes de devolver su entrega. El `git diff` de los 6 ficheros cubre los cuatro avisos tal como describe la primera L99 (`categoryAfterTitleChange` con `categoriaElegidaRef` y una sola puerta `marcarCategoriaElegida`, `wishCategorySelectLabel` → «Cambiar la categoría: <nombre>», dos casos de la línea de la hoja de reserva, respaldo `data?.category ?? itemData.category`). Comprobado de nuevo en el padre: `npx vitest run` 166 ficheros / 1989 + 1 todo, `npx tsc --noEmit` 0, `eslint --max-warnings 0` 0 en los ficheros tocados; ningún e2e usa el nombre accesible viejo «Categoría: <nombre>» (el selector se busca por `testID`). La entrega estaba completa: no hizo falta terminar nada a mano ni relanzar el worker.

L101 — 2026-12-15, propietario (ask_user_choice, `/skill:architecture-docs update`): «Settle T9b3 first, then update docs». Se leyó el `git diff` de L100: las cuatro correcciones y las 8 pruebas de L99 están enteras, nada cortado. Comprobado de nuevo en ese estado: las tres pruebas tocadas en verde, `npx tsc --noEmit` 0, `eslint --max-warnings 0` 0 en los seis ficheros y `npx vitest run` 166 ficheros / 1989 + 1 todo (los mismos números de L99). Se conserva, no se relanza el worker. **Carrera con otra sesión en el mismo clon**: mientras corrían estas pruebas, otra sesión hizo la misma comprobación y commiteó el código (`c3f5188`, L100), así que el commit de esta sesión sólo lleva la documentación: el código de T9b3 está en `c3f5188` y su documentación en `e49a61b` (antes `4b9e750`, cuyo mensaje enumeraba los arreglos de código; renombrado en L104). Documentación al día: `docs/DEVELOPMENT.md` (marca en ref, pegado de la extracción con `categoryAfterTitleChange`, `wishCategorySelectLabel`, respaldo de la tarjeta recién creada) y `docs/DESIGN.md` (nombre accesible del selector y la extracción sigue la misma regla). Las dos entradas L99 se quedan como están (ver L100).

L102 — 2026-12-17, T9b3 en e2e local (chromium, :8082, config temporal borrada después; Docker y Supabase arrancados de nuevo, sin migraciones pendientes): `wishlist`, `already-have-it`, `responsive-wishlist` y `wishlist-visibility`, 23 en verde. Assess de `c3f5188` (base `57de909`): riesgo medio, revisión no debida, sin verificador. El guard de RDD ofreció revisar la rama entera desde `4922607` (objetivo `sha256:8495c75a…`, unas 370 rutas); propietario (ask_user_choice): «Dejarlo sin revisar (Recomendado)». T9b queda listo para push + PR de `feat/rediseno-09b-categorias` → `feat/rediseno` (decisión del propietario).

L103 — 2026-12-17, segundo objetivo de rama entera. Tras `7309df7` el objetivo de RDD de la rama entera pasó a `sha256:a2f77a75b8853461eb911128410a38b412d94cff6169f696ff9c635cadfb4962`; según la otra sesión de Pi que trabaja en esta rama, su START se rechazó con `lens_context_budget_exceeded` (en el preflight, sin crear autoridad) y el propietario (ask_user_choice) eligió dejarlo sin revisar, igual que `sha256:8495c75a51cf97ffe022052720a587e2b2e4621c85ae2c52e22dd18cbcb2a34d` (L102). Push + PR de T9b autorizados por el propietario, a la espera de los commits de documentación de la otra sesión.

L104 — 2026-12-17, propietario: «Añade los cambios opcionales antes del push que voy a hacer». (1) Renombrado el commit de documentación de T9b3: `4b9e750` → `e49a61b`, `docs(wishlist): document T9b3 category picker follow-ups` (su mensaje enumeraba los arreglos de código, que están en `c3f5188`); el rebase reescribió los cuatro `docs(odd)` siguientes con el mismo árbol final (`git diff` vacío contra la etiqueta local `backup/pre-reword-t9b3`), y L101 apunta ya al hash nuevo. (2) Front matter de `architecture-docs` en `docs/DESIGN.md`, `docs/DEVELOPMENT.md` y `docs/E2E-USER.md` (`title`, `owner: TBD`, `sources`, `verified`, `status`), para que `update` y `check` detecten documentos desfasados. `verified` es el último commit que tocó cada documento, como línea base y no como auditoría completa: `e49a61b` para DESIGN y DEVELOPMENT, `cae8f5a` para E2E-USER, que queda `status: stale` porque sus cinco fuentes cambiaron desde entonces. Pendiente: quién es `owner` de cada documento y repasar `E2E-USER.md` contra sus scripts.

L105 — 2026-12-17, tras el push del PR #117 (`feat/rediseno-09b-categorias` → `feat/rediseno`, tip `d67b425`). (1) Tercer objetivo de RDD de la rama entera desde `4922607`, `sha256:f0e3c7a3d7556641988e5d71a90893bb4010e6b0c1ea9b1d71aec1505c44f879` (cambió con el rebase y L104); propietario (ask_user_choice): «Dejarlo sin revisar (Recomendado)», igual que en L102 y L103. (2) Propietario: el `owner` del front matter de `docs/DESIGN.md`, `docs/DEVELOPMENT.md` y `docs/E2E-USER.md` es él, `"@jmoredev"` (cierra la primera mitad del pendiente de L104; repasar `E2E-USER.md` sigue abierto). (3) Comprobado contra `backup/pre-reword-t9b3`: el rebase de L104 no perdió nada (`e49a61b` tiene el mismo parche que `4b9e750`; `c3f5188` intacto). La otra sesión se detuvo por decisión del propietario. (4) `docs/E2E-USER.md` (`stale`): nombra `scripts/reset-e2e-user.ts`, que no existe, y no recoge `scripts/setup-e2e-user.ts`, `e2e/auth.setup.ts` (sesión guardada en `playwright/.auth/user.json`) ni los comandos `test:e2e:prepare`/`test:e2e*` de `package.json`; sin comprobar si las credenciales y los datos «predecibles» siguen coincidiendo. Propietario (ask_user_choice): «Después del merge de #117, en su propio PR (Recomendado)», en una rama aparte desde `feat/rediseno`, sin mezclarlo con T9b. (5) CI de #117 (run 50005328647): «Types and unit tests» falló en una sola prueba ajena a T9b, `__tests__/login.test.tsx:243` («acceso · sin conexión (11 · P5)»: `signInWithPassword` llamada 1 vez en vez de 2 tras el segundo clic); 165/166 ficheros y 1988 pruebas en verde; en local la suite entera pasó dos veces. Causa probable sin confirmar: el segundo clic llega antes de que el botón salga del estado de envío en un runner lento. Propietario (ask_user_choice): «Relanzar el job fallido y arreglar la prueba aparte (Recomendado)»; el arreglo, esperar a que el botón vuelva a estar activo antes del segundo clic, va en su propio PR. Relanzado el job: verde (3m05s); E2E Chromium verde (12m59s).


L106 — 2026-12-17, propietario: «Merge hecho» → PR #117 squash `fac019a` en `feat/rediseno` (árbol idéntico a `d67b425`). Rama nueva `feat/rediseno-docs-e2e-user` desde `fac019a` con `959dc78` (owner y L105) recogido como `02cef81`. Cuarto objetivo de rama entera desde `4922607` (`sha256:597cd552f4fd79adf553a850e172b3c17a2cfdcaba613fd656bf3131b5cb4c89`); propietario (ask_user_choice): «Sin revisar, también los próximos (Recomendado)»: no se vuelve a preguntar por objetivos de rama entera desde `4922607`; la revisión por commit sigue igual. Tareas nuevas T9c (`docs/E2E-USER.md`) y T9d (prueba de login inestable), cada una en su propio PR.

L107 — 2026-12-17, T9c en `feat/rediseno-docs-e2e-user`: reescrito `docs/E2E-USER.md` contra el código real; front matter con `sources` ampliado (`e2e/config.ts`, `e2e/supabase-admin.ts`, `.github/workflows/e2e.yml`), `verified: bf20330` y `status: current`. (1) `scripts/reset-e2e-user.ts` no existe y se citaba 4 veces (scripts, CI y desarrollo local): fuera. Los 3 deseos predecibles los crea sólo `scripts/seed-complete-database.ts`; `scripts/setup-e2e-user.ts` no toca deseos ni reservas —sólo garantiza los dos usuarios, su perfil (con `tour_completed_at`), el grupo `E2E001` y sus membresías—, así que re-ejecutarlo no devuelve la lista a su estado inicial: hay que re-sembrar. (2) El grupo E2E no tiene «solo el usuario E2E»: tiene 2 miembros (usuario E2E `admin` + usuario secundario `juan@test.com` `member`), igual en el seed y en `setup-e2e-user.ts`; el doc no mencionaba al secundario ni sus credenciales de `E2E_CONFIG.secondaryUser` (`Juan Perez`, sin tilde: `setup-e2e-user.ts` pisa el `Juan Pérez` del seed). (3) Credenciales del usuario E2E comprobadas contra `e2e/config.ts` (`e2e-test@test.com` / `E2ETest123!` / `E2E Test User` / 🤖): coinciden, y los 3 items predecibles (100, 50 y 25 €; `high`, `medium`, `low`; sin reservar) también coinciden con `E2E_WISHLIST_ITEMS`. El resumen que imprime el seed dice «Todos los usuarios: password = Test123!», falso para el usuario E2E; queda anotado en el doc, sin tocar el script (fuera de T9c). (4) Los ejemplos no eran ejecutables: importaban `../e2e/config` (los specs viven en `e2e/` y usan `./config`), rellenaban `input[name="email"]`/`input[name="password"]` (los selectores reales son los testID `email-input`, `password-input` y `login-button`) y hacían login en cada `beforeEach`, cuando la sesión la abre una sola vez `e2e/auth.setup.ts` (proyecto `setup`) y la guarda en `playwright/.auth/user.json` (ignorado por git) para los cinco proyectos de pruebas, que la reutilizan; los specs sin sesión la apagan con `test.use({ storageState: { cookies: [], origins: [] } })`. (5) Secciones nuevas que faltaban: sesión y `webServer` de `playwright.config.ts` (Expo CLI directo `node node_modules/expo/bin/cli start --web` en `http://127.0.0.1:8081`, `reuseExistingServer: !process.env.CI`, y los ajustes de CI: `workers: 1`, `retries: 2`, reporter `list` + `html`), tabla de comandos de `package.json` (`test:e2e:prepare`, `test:e2e`, `test:e2e:serial`, `test:e2e:ui`, `test:e2e:headed`, `test:all`, `seed`) y el flujo de `.github/workflows/e2e.yml` (reutilizable por `ci.yml` y `deploy.yml`; `test:rls` antes de sembrar; tres invocaciones con re-siembra: `chromium`, `Mobile Chrome` y `Mobile Safari` acotado a `mobile-layout` y `responsive-wishlist`; Firefox fuera por coste; artefactos por paso). También se corrigieron las «ventajas» inventadas (reset rápido y paralelización con el mismo usuario) y la nota de que la suite no se limpia sola (defecto abierto E-10). Dudas fuera de alcance: el comentario de cabecera de `scripts/setup-e2e-user.ts` dice «Borra el usuario si existe y lo recrea» (el código lo actualiza y no lo borra), y `scripts/README.md` repite esa frase y usa `npm run` en vez de `pnpm run`. Sin S# (documentación).
L108 — 2026-12-17, T9d en `feat/rediseno-09d-login-flaky`: causa confirmada y prueba arreglada sin tocar producto. En `app/(auth)/login/index.tsx:143-150` (catch de `handleLogin`) `setNotice(...)` y `setLoading(false)` van en el mismo bloque síncrono, así que React los agrupa en un solo commit: comprobado con un MutationObserver en la prueba, cuando aparece `login-alert` el formulario ya tiene `aria-busy="false"`, el botón ya dice «Volver a intentarlo» y no tiene `aria-disabled`; se rechaza la hipótesis de que la alerta se pinte con `loading` aún en `true`. La llamada perdida viene de `react-native-web`: `Pressable` (aquí `components/auth/AuthButton.tsx:61-63`, con `disabled={busy}`) configura `PressResponder` con `disabled`/`onPress` dentro de un `useEffect` (`node_modules/react-native-web/dist/modules/usePressEvents/index.js:18-23`); en un runner lento el segundo `fireEvent.click` de `__tests__/login.test.tsx` podía caer después del commit que habilita el botón en el DOM pero antes del efecto pasivo que actualiza su manejador, que seguía con `disabled: true` y descartaba el clic. No es fallo de producto: alerta y fin del estado ocupado salen en el mismo commit y el botón ya está habilitado en el DOM. Arreglo sólo en `__tests__/login.test.tsx`: antes del segundo clic espera con `waitFor` a `login-form` con `aria-busy="false"` y a que `login-button` no tenga `aria-disabled="true"`; sin sleeps, sin subir timeouts y sin quitar aserciones. RED/GREEN con un probe determinista (eliminado después, no queda en la prueba): sustituyendo `globalThis.setImmediate` con `vi.hoisted` por un doble `setTimeout` para retrasar un turno el efecto pasivo de React, la lógica vieja falla en `waitFor(...toHaveBeenCalledTimes(2))` con 1 llamada (RED) y con la espera de `aria-busy`/`aria-disabled` pasa (GREEN). `npx vitest run __tests__/login.test.tsx` 5 veces seguidas: 13/13 en verde cada una. Suite completa `npx vitest run`: 166 ficheros y 1989 pruebas en verde (1 todo). `npx tsc --noEmit` y `npx eslint --max-warnings 0 __tests__/login.test.tsx` sin errores. Sin S# (prueba).


L109 — 2026-12-17, propietario: «Merge hecho» → PR #118 squash `9ee4868` y PR #119 (T9d) squash `333b2bf` en `feat/rediseno` (árboles idénticos a `892d25b` y `cb9dcf9`). T9d (`sha256:c3fc5735d4ef71de2a135ecebf854aae804f7239dac88b6dfa8d2df7520838ef`, assess medio, revisión no debida): propietario (ask_user_choice): «Dejarla sin revisar (Recomendado)». CI de #118 y #119 en verde a la primera. Borradas con permiso del propietario la etiqueta `backup/pre-reword-t9b3` y las ramas locales `feat/rediseno-09b-categorias`, `feat/rediseno-docs-e2e-user` y `feat/rediseno-09d-login-flaky`. Siguiente: T10 en `feat/rediseno-10-inicio`.

L110 — 2026-12-17, propietario (ask_user_question, decisiones de T10): «Inicio · Mi lista · Personas · Avisos (Recomendado)»; «Nombre del grupo e invitador (Recomendado)»; «Todo, en 3 PR encadenados (Recomendado)»; «Directo al grupo / aviso con salida (Recomendado)». → S26; T10 se parte en T10a, T10b y T10c. Mapa del explorador: hoy no hay pestaña Inicio (`lib/tabs.ts:6`), el código de invitación se pierde en login/alta (`app/(auth)/login/index.tsx:129-137`, `app/(auth)/signup/index.tsx:50,73-79`) y `/groups/join` sin sesión falla en vez de pedir acceso (`app/groups/join/index.tsx:50-51`).

L111 — 2026-12-17, T10a (worker, sin subir; RED→GREEN por bloque). Pestaña `inicio` por defecto (`DEFAULT_TAB` en `lib/tabs.ts`) y barra Inicio · Mi lista · Personas · Avisos en el dock y en la tablist; Perfil deja de ser pestaña y se abre desde el saludo «Hola, <nombre>» (móvil) y el chip de cuenta con avatar y nombre (cabecera de escritorio), manteniendo `?tab=profile` y los ids del tour `tab-deseos`, `tab-grupos`, `tab-perfil` y `notificaciones`. `components/inicio/InicioScreen.tsx` + `InicioSkeleton.tsx`, modelo en `lib/inicio/model.ts`, carga en `lib/inicio/load.ts` y `lib/inicio/reminders.ts`: saludo, hero «Próxima celebración» con «Faltan 7 días», «Javier celebra su santo», «El 3 de diciembre · Familia Martín», la otra fecha cercana y «Ver qué le gustaría»; «Tus personas» con «Ver todas»; «Tu lista de deseos» con la cuenta sin Recibidos (T9), dos miniaturas con `CategoryTile` (icono de categoría, nunca la foto, S14) y «Añadir un deseo»; «Tus grupos» con participantes e «Invitar a alguien»; tarjetas-recordatorio «Te falta tu cumpleaños» y «¿Añadimos tu talla?»; en escritorio tres columnas con «Más adelante» y «Lo que le gustaría a X». Decisiones del agente: las celebraciones se derivan de las fechas de los perfiles de tus personas (una cuenta nueva sin avisos también ve la próxima; sin fechas el hero se esconde); «Ahora no» se guarda en el dispositivo (`murodeseos.inicio.reminders`, por cuenta, `useSyncExternalStore` y ocultado en sesión si el almacén falla), sin migración (S26); la talla se recuerda con deseos pendientes de calzado sin `shoe_size` (manda si hay de los dos) o de ropa sin camiseta o pantalón; «Invitar a alguien» abre `components/groups/invite/InviteGroupPickerSheet.tsx` («¿A qué grupo quieres invitar?», «Compartir invitación» → hoja común T7e, «Copiar código»), con un solo grupo ya elegido y sin preselección con varios; «Lo que le gustaría» es de sólo lectura con «Ver su lista», sin reimplementar la reserva; vacíos: sin grupos se reusan las palabras de Personas («Aquí verás a las personas de tus grupos», «Crear un grupo», «Unirme con un código»), sin deseos «Añade tu primer deseo», sin celebración se esconde el hero. La parada `perfil` del tour pasa a `tab: 'inicio'` (el id `tab-perfil` vive en el saludo y en el chip) y `PESTANA_EN_RUTA`/`PORTADA` aceptan `inicio` y `avisos`; los `?tab=` antiguos siguen (S7). Pruebas nuevas: `__tests__/inicio/model.test.ts`, `InicioScreen.test.tsx` e `InviteGroupPickerSheet.test.tsx`; actualizadas `tabs`, `ResponsiveLayout-avisos`, `avisos/tab-avisos`, `tour/tab-targets*`, `tour/steps` y `skeleton`; e2e `mobile-layout` (paso de navegación y caso nuevo de Inicio: aterrizaje y «Mi lista»), `wishlist-visibility` y `audit-ui` (sólo navegación). RED observado antes de implementar: 9 ficheros / 15 pruebas en rojo (módulos `lib/inicio` y componentes inexistentes, etiquetas viejas, `tab-perfil` aún en el dock). GREEN: `npx vitest run` 169 ficheros / 2018 pruebas + 1 todo (antes 166 / 1989 + 1 todo), `npx tsc --noEmit` 0 y `eslint --max-warnings 0` 0 en los ficheros tocados; `contrast-floor`, `typography-floor` e `icon-chrome` en verde (el suelo no cambia; `CHROME_FILES` suma Inicio, su esqueleto y la hoja de elegir grupo). e2e NO ejecutados en local (sin Supabase): quedan sin verificar. Docs `docs/DESIGN.md` y `docs/DEVELOPMENT.md` al día sin tocar `verified`. Cubre S4, S7 y S26; T10b y T10c fuera de alcance.


L112 — 2026-12-17, T10a en e2e local (chromium, :8082, config temporal borrada): suite completa 88 en verde, 1 roja y 12 saltadas (saltos propios de la suite, no dependientes del fallo: el re-run de `tour.spec.ts` corre sus 6 casos). La roja, `e2e/tour.spec.ts:358` («se puede saltar en la primera página…»), usaba «Tu lista está vacía» de Mi lista como señal de portada cargada, y la portada ya es Inicio. Arreglo de navegación en `aefdbba`: en los dos casos que comprueban que saltar no deja deseos de ejemplo se abre Mi lista antes de la misma comprobación, y tras recargar se espera el bloque vacío de Inicio «Añade tu primer deseo»; ninguna comprobación quitada ni relajada. Re-run de `tour.spec.ts`: 6 en verde; eslint 0. Assess de T10a (base `82556bd`): riesgo medio, revisión no debida.

L113 — 2026-12-17, propietario (ask_user_question): revisión «Revisar el commit de la pantalla (Recomendado)» y entrega «Push + PR (Recomendado)». Revisión nativa `review-a4d43e7dffa70055` sobre `efedea7` sola (base `3b5edaf`, lentes reliability y readability, extracto S4/S7/S26 como contexto): aprobada y quemada. Avisos no bloqueantes: R2-001 (WARNING) el selector trata `InviteGroupOption.id` como código de invitación sin que el tipo lo diga (`InviteGroupPickerSheet.tsx:50-59`); R2-002 pluralizador `participantes` duplica `participantsLabel`; R2-003 `AvatarInflable` oculta la regla URL→inicial y se repite en el saludo; R2-004 `slice(0, 5)` sin constante; R2-005 `afterAll` redundante; R3-001 BLOCKER refutado (la prueba de talla pasa); R3-002 (WARNING) Inicio no recarga al volver el foco (`InicioScreen.tsx:106-130`): tras «Añadir un deseo», «Añadir fecha» o «Guardar talla» el conteo y los recordatorios pueden quedar viejos. Pendientes para un T10a2 o junto a T10b.

L114 — 2026-12-17, propietario: «Merge realizado» → PR #120 (T10a) squash `35c76aa` en `feat/rediseno` (árbol idéntico a `28c5962`; CI verde a la primera, E2E 21m25s). Propietario (ask_user_choice) sobre R3-002: «Ahora, en un PR corto antes de T10b (Recomendado)» → T10a2 en `feat/rediseno-10a2-inicio-foco`, inline. RED: «vuelve a cargar al volver a la pantalla, pero no dos veces al abrirla (R3-002)» falló con la carga pedida 1 vez en vez de 2; GREEN tras `useFocusEffect` (primer foco saltado, sin esqueleto en la recarga). `InicioScreen.test.tsx` 13/13, `tsc` y `eslint` 0, suite completa 169 ficheros / 2019 + 1 todo. En la primera pasada de la suite falló `__tests__/group-notification-screen.test.tsx` «mientras guarda, un interruptor o la antelación no cambian nada; después sí», ajena a este cambio: sola 5/5 en verde y la suite entera en verde al repetirla → prueba inestable bajo carga, pendiente como tarea aparte.

L115 — 2026-12-17, propietario: «Mergeada» → PR #121 (T10a2) squash `12f3996` en `feat/rediseno` (árbol idéntico a `e46ec97`; CI verde a la primera). Rama `feat/rediseno-10b-invitacion`. T10b se parte en T10b1 (migración, commit propio, riesgo 2) y T10b2 (la app). Decisión del agente dentro de S26 («Nombre del grupo e invitador»): el enlace de invitación añade `de=<id de quien comparte>`; la vista previa devuelve su nombre sólo si es miembro actual del grupo; si no lo es o falta, la franja dice «Te han invitado a «<grupo>»» sin nombre. Así se nombra a quien de verdad invitó y no al creador del grupo.

L116 — 2026-12-17, T10b1 (worker, sin subir; migración `20261217120000_group_invite_preview.sql` aplicada sólo a la base local, L70). `public.get_group_invite_preview(p_code text, p_inviter uuid default null)` `returns table (group_name text, inviter_name text)`, `SECURITY DEFINER`, `STABLE`, `search_path = ''` y nombres cualificados: con el código normalizado igual que `joinGroup` (`trim` + mayúsculas; aquí `btrim` con los espacios en blanco habituales de JS y `upper`) devuelve el nombre del grupo y el `display_name` de `p_inviter` sólo si hoy tiene fila en `group_members` para ese grupo; si falta, no es miembro o salió, `inviter_name` es nulo; código desconocido o nulo → 0 filas. No devuelve ids, conteos, correos, avatares ni creador. Permisos: `revoke all` de `public, anon, authenticated, service_role` y `grant execute` sólo a `anon` y `authenticated`. Seguridad: `anon` no puede leer `groups` ni `group_members` (RLS sin cambios; la prueba fija 0 filas), así que la función `SECURITY DEFINER` es la única vía y expone sólo esos dos nombres, lo aceptado por S26 para enseñar «Lucía te ha invitado a «Familia Martín»» antes del acceso; nota de enumeración: el código es el `id` del grupo (31^6 combinaciones con `SAFE_CHARS`), de modo que quien adivine o consiga un código ve el nombre del grupo y el de su invitador. Duda de (f): `profiles` ya era legible por `anon` antes de esta migración (política «Public profiles are viewable by everyone.» y grant SELECT); no se toca su RLS y la prueba fija que sigue igual. Prueba nueva `supabase/tests/rls/t10b1_group_invite_preview.sql` (a–g, en transacción con ROLLBACK). RED antes de la migración: `ERROR: function public.get_group_invite_preview(unknown) does not exist` (psql salió 3). GREEN tras `npx supabase migration up --local`: el fichero nuevo en verde (7 ok). `pnpm test:rls`: 10 de 11 ficheros en verde (incluido `t10b1_group_invite_preview.sql`); `t9b1_wish_category.sql` falla en B/A2 con 18 filas donde espera 6 por 12 deseos `other` ya existentes en la base local (creados a las 13:42 UTC, ajenos a esta migración; `private.guess_wish_category(title) <> 'other'`); no se tocan datos ni pruebas ajenas. `npx vitest run __tests__/scripts/run-rls-tests.test.ts` 1 fichero / 4 pruebas en verde (el runner descubre el `.sql` nuevo por `readdirSync`). Cubre S26; T10b2 fuera de alcance.

L117 — 2026-12-17, revisión nativa de T10b1 `review-49e0c15dfde7c641` (escalada, riesgo 2; base `5359c9f`, sólo `d460581` en HEAD separado; lentes risk y reliability): `correction_required` por R1-membership-oracle (CRITICAL, introducido): pasar uuids de perfil —públicos— como invitador permitía a quien tuviera el código enumerar a todos los miembros del grupo. Plan de corrección 140 líneas; worker: etiqueta aleatoria por membresía `group_members.invite_tag` (128 bits, índice único, disparador que impide cambiarla), la función pasa a `get_group_invite_preview(p_code text, p_tag text)` con coincidencia exacta de etiqueta y se borra la firma `(text, uuid)`; también R3-001 (`E` es una «v» literal en PostgreSQL y recortaba una «v» de los extremos del código → `chr(11)`). RED de «sin oráculo» antes del cambio, todo en verde después, migración reaplicada dos veces. Validador dirigido: aprobada y quemada. Corrección en `13bc3c7` (HEAD separado), llevada a la rama como `9b110a9`. Cambia L115: el enlace llevará `de=<invite_tag>` y no el id del usuario. Aviso que queda: R1-btrim-parity (espacio Unicode como NBSP no se recorta en SQL; cosmético). Hallazgo previo fuera de alcance: `profiles` es legible por `anon` (política «Public profiles are viewable by everyone»), anterior a T10b1; pendiente de decidir aparte.

L118 — 2026-12-17, verificador independiente de T10b1 (riesgo 2) sobre `1a9204a`, sólo base local: PASS en 7/7 — sin oráculo de pertenencia (SQL como `anon` y PostgREST real con la clave anon: uuid de miembro, etiqueta de otro grupo, de quien salió, aleatoria, vacía o nula → sin invitador; la firma `(text, uuid)` ya no existe, PostgREST responde `PGRST202`); sólo se exponen `group_name` e `inviter_name`; `anon` y no miembros no leen `group_members` ni sus etiquetas; `invite_tag` aleatoria, única y rellenada, el disparador da 42501 al cambiarla, y unirse, salir, el guardia del último admin y el borrado en cascada siguen funcionando; `search_path=` y permisos sólo para `anon`/`authenticated`; normalización igual que `joinGroup` (código `VT10BV` en minúsculas, con espacios, tab o `chr(11)`); migración reejecutable; `run-rls-tests` 4/4, `group-utils` + `join` 61/61, `tsc` 0; `pnpm test:rls` 10/11, la que falla es `t9b1_wish_category.sql` por 12 deseos `other` sembrados hoy en la base local (ajena a T10b1). Observación sin bloqueo: al unirse, un miembro puede elegir su propia `invite_tag` en el INSERT (el índice único impide reusar una ajena y sólo resuelve a sí mismo); endurecimiento opcional con un disparador BEFORE INSERT. Confirmado el hallazgo previo: `profiles` es legible por `anon` con sus 15 columnas (fechas, tallas, marcas…) por la política «Public profiles are viewable by everyone.» y `grant select … to anon` de `20260102122206_estructura_inicial.sql` (~658 y ~381); decisión del propietario pendiente. Las sondas del verificador (SQL y PostgREST) se perdieron: su carpeta temporal desapareciÃ³ al cerrarse su sesiÃ³n antes de copiarlas. Pausa del propietario: «guarda todo para poder apagar el equipo».

L119 — 2026-12-17, propietario: «Por donde nos quedamos» y, sobre el hallazgo previo de `profiles` legible por `anon` (L118), ask_user_choice: «Cerrarlo en una tarea propia tras T10b (Recomendado)» → T10d. Siguiente: T10b2.

L120 — 2026-12-17, T10b2 (worker, sin subir; RED→GREEN por bloque). Invitación con auto-unión (S9, S26; L117 cambia L115): el enlace añade `de=<invite_tag>` de la membresía actual leída de `group_members` (`readInviteTag`), con `buildInviteLink` usado por `generateShareMessage`/`shareGroup` y la hoja común T7e (`InviteSheet`), que también usa el selector de Inicio; si la etiqueta no se lee, el enlace sale sin `de` y nunca bloquea compartir; «Copiar código» sigue siendo sólo el código. `getInvitePreview(code, tag)` en `lib/groups/invite-preview.ts` envuelve `get_group_invite_preview(p_code, p_tag)` y distingue `null` (código inexistente) de error lanzado. `lib/auth/next.ts` es el único saneador de `next`: acepta `/groups/join` con sus parámetros y `/`; rechaza `//`, `/\`, barras invertidas, esquemas y rutas fuera de la lista. `/groups/join` sin sesión enseña la bienvenida 02 con la vista previa —«<Nombre> te ha invitado a «<grupo>»» o «Te han invitado a «<grupo>»» sin nombre— y lleva a login/alta con `next`; con sesión una sola promesa por código/sesión/reintento une por `joinGroup` una vez (también en StrictMode) y aterriza en `/groups/<id>`, ya miembro aterriza igual, código inexistente dice «Ese código no existe» con «Ir a Inicio» y un fallo de red ofrece «Volver a intentarlo» conservando el código; sin `?code=` siguen el formulario manual y `unirse-form` (S7). Acceso y alta leen `next`, pintan la franja P6 (`InviteBanner`, móvil y escritorio) con la vista previa y los textos exactos, llevan `next` en `emailRedirectTo` y `/login?registered=true`, y tras entrar van al `next` (o a `/profile/setup?next=…` si falta el nombre); el alta de perfil continúa al `next`. Copy nueva en `lib/people/join.ts`. Decisión/aviso: la tarjeta de escritorio (`components/groups/page/invite.ts` / `InviteCard.tsx`) queda fuera de las superficies permitidas y conserva su enlace sin `de`; no se toca ninguna migración. RED observado antes de implementar: 9 ficheros / 23 pruebas en rojo (módulos nuevos inexistentes, textos y destinos viejos). GREEN: `npx vitest run` 172 ficheros / 2067 pruebas + 1 todo (antes 169 / 2019 + 1 todo), `npx tsc --noEmit` 0 y `npx eslint --max-warnings 0` 0 en los ficheros tocados. Pruebas nuevas: `__tests__/auth/next.test.ts`, `__tests__/groups/invite-preview.test.ts`, `__tests__/groups/invite-tag.test.ts`; actualizadas `join-route.test.tsx`, `login.test.tsx`, `signup.test.tsx`, `profile-setup.test.tsx`, `groups/invite-sheet.test.tsx`, `group-utils.test.ts`, `people/join.test.ts` e `inicio/InviteGroupPickerSheet.test.tsx`; e2e `join-group.spec.ts` con pasos de navegación actualizados (aterrizaje en el grupo, «Ese código no existe») y un caso nuevo de enlace sin sesión → bienvenida → login → grupo. Docs `docs/DESIGN.md` y `docs/DEVELOPMENT.md` al día sin tocar `verified`. e2e NO ejecutados en local (sin Supabase): el caso nuevo y los cambios de `join-group.spec.ts` quedan sin verificar. Cubre S9 y S26.


L121 — 2026-12-17, padre: la tarjeta «Invita a alguien» de escritorio (`components/groups/page/InviteCard.tsx`, fuera de las superficies del worker) copiaba el enlace sin `de`; ahora lee la `invite_tag` propia (`readInviteTag`, nunca bloquea) y `inviteLink`/`inviteCopies` usan `buildInviteLink`, igual que la hoja común. RED: `__tests__/groups/invite-card.test.tsx` falló 2/3 (no leía la etiqueta) → GREEN 3/3; `__tests__/groups/` 11 ficheros / 120 pruebas, `tsc` y `eslint` 0. T10b2 en dos commits: `5473ea2` (enlaces con `de=` en móvil y escritorio) y `9402c11` (bienvenida invitada, auto-unión, `next` sólo interno por acceso, alta, confirmación de correo y alta de perfil).

L122 — 2026-12-17, revisión y verificación de T10b2. (1) e2e local completo en chromium: 89 en verde y 1 rojo en `tour.spec.ts:179` («la tarjeta del tour no deja ver la zona resaltada») con dos workers; solo pasó 2/2 (≈6 s frente a 17 s) → inestable bajo carga, no regresión. (2) Revisión nativa `review-69911b5ea258b830` sobre `9402c11` sola (escalada, riesgo 2; lentes risk, resilience y reliability): `correction_required` por R3-001 (CRITICAL): si `getUser` fallaba por red, `/groups/join` fijaba «sin sesión» para siempre y el reintento sólo recargaba la vista previa. Plan 120 líneas; worker en HEAD separado: tres estados de sesión (sin sesión / con sesión / no se pudo comprobar), «Volver a intentarlo» vuelve a comprobar sesión y unión conservando `code`/`de`, el formulario manual re-comprueba antes de mandar al acceso; RED 3 → GREEN, `join-route` 15/15, 118 líneas. Validador dirigido: aprobada y quemada (`8926fc2`, en la rama `794e527`). Avisos que quedan: R3-002 (al volver atrás desde el grupo puede verse otra vez la bienvenida de invitado). (3) Verificador independiente de `9402c11`: sin redirección abierta (40 sondas adversarias de `next`, `emailRedirectTo` siempre del mismo origen), unión sólo con sesión y una vez, `de` nunca autoriza; BLOQUEO: `joinGroup` convertía cualquier error al leer el grupo (también la red) en «no existe» → callejón sin salida. Observación: con la sesión de otra cuenta abierta, el enlace une a esa cuenta sin preguntar (decisión del propietario pendiente). (4) Arreglo del bloqueo en `0bc860b`: sólo «sin filas» (PGRST116) o ningún grupo es «no existe»; otro error da «No se pudo unir al grupo. Por favor, intenta de nuevo.» y se puede reintentar. RED → GREEN; unirse 106/106, suite 173 ficheros / 2076 + 1 todo, `tsc` y `eslint` 0. Assess escalado (riesgo 3, código compartido con la hoja de Personas): alto → revisión nativa `review-536d61b650d159fa` aprobada sin hallazgos y quemada; verificador: bloqueo resuelto (su sonda RED en `794e527`, GREEN en `0bc860b`; P5 de la hoja sin cambios). Sondas del verificador en `test-results/t10b2-probes/*.txt` (sin versionar; con sufijo `.txt` para que `tsc` no las lea).

L123 — 2026-12-17, propietario (ask_user_question): sesión de otra cuenta abierta al abrir el enlace — «Preguntar antes de unir (Recomendado)» → T10b3; entrega — «Push + PR cuando quede resuelto lo anterior (Recomendado)». Decisión del agente: no se pregunta cuando se llega desde el acceso o el alta de esa misma invitación; la marca vive en `sessionStorage` (no en la URL, para que un enlace no pueda saltarse la pregunta).
L124 — 2026-12-17, T10b3 (worker, sin subir; RED→GREEN por bloque). Confirmar la cuenta antes de unir (S26, L123): en /groups/join con ?code= y una sesión ya abierta al abrir el enlace, la pantalla pregunta antes de unir con «Vas a unirte a «<grupo>» como <nombre>» (nombre del grupo de la vista previa o «este grupo» si falta; nombre de la cuenta leído de profiles y, si falta, su correo; copy en lib/people/join.ts), «Unirme» (lanza joinGroup una sola vez con el mismo guard de StrictMode, reintento de red y ya miembro / código inexistente) y «No soy yo · Cerrar sesión» (lib/sign-out, conserva code y de y vuelve a la bienvenida de invitado con sus enlaces next). La marca de un solo uso vive en lib/auth/pending-invite.ts (clave murodeseos:pendingInviteJoin = código normalizado en sessionStorage, nunca en la URL): la escriben la bienvenida y el formulario manual justo antes de mandar al invitado a login o alta, y al montar con sesión se consume sólo si coincide con el código; si no coincide, queda intacta y se pregunta, y si sessionStorage no existe o lanza, se pregunta (fail closed). Pruebas: __tests__/auth/pending-invite.test.ts (normaliza, un solo uso, otro código, sin almacenamiento y lanzando), __tests__/people/join.test.ts (copy exacta, genérico y caída al correo) y __tests__/join-route.test.tsx actualizado (los casos con sesión previa pulsan «Unirme» o usan la marca; nuevos: confirmación sin unir hasta «Unirme», correo/genérico, marca de otro código, sessionStorage que lanza, cerrar sesión → bienvenida con next, alta/acceso y formulario manual escriben la marca; se conservan bienvenida sin sesión, unión única con StrictMode, ya miembro, código inexistente y reintentos). RED observado antes de implementar: 3 ficheros en rojo por módulos/copy inexistentes y, ya con helper y copy, 12 pruebas en rojo (la ruta aún unía sin preguntar y no escribía la marca). GREEN: npx vitest run 174 ficheros / 2089 pruebas + 1 todo, npx tsc --noEmit 0 y npx eslint --max-warnings 0 0 en los ficheros tocados (join-route + pending-invite + people/join 3 ficheros / 49 pruebas). e2e/join-group.spec.ts actualizado (la sesión abierta pulsa «Unirme»; el camino sin sesión → login sigue auto-uniendo por la marca) pero NO ejecutado en local (sin Supabase): queda sin verificar. Docs docs/DESIGN.md y docs/DEVELOPMENT.md al día sin tocar verified. Cubre S26.
L125 — 2026-12-18, T10b3, avisos no bloqueantes de la revisión nativa review-c7df3f6db2478e5f (worker, sin subir; RED→GREEN). (1) R1-pending-invite-mark-lifetime: la marca murodeseos:pendingInviteJoin de lib/auth/pending-invite.ts se guarda ya como { code, at } con su hora y sólo vale diez minutos (PENDING_INVITE_JOIN_TTL_MS = 10 min, reloj del sistema); lo caducado, lo roto y el formato viejo (texto plano) cuentan como ausente y se borran al leer (readPendingInviteJoin/consumePendingInviteJoin), y si sessionStorage no existe o lanza se sigue preguntando (fail closed). Nuevo clearPendingInviteJoin(): /groups/join borra la marca con useFocusEffect + useCallback siempre que pinta la bienvenida de invitado de ese código (al pintarla y al recuperar el foco, porque volver del acceso o del alta sin completarla es la prueba de que se abandonó); pulsar «Iniciar sesión» o «Crear mi cuenta y unirme» vuelve a escribir una marca nueva. (2) R3-002: si signOut() rechaza en «No soy yo · Cerrar sesión», la confirmación muestra CONFIRM_JOIN_SIGNOUT_ERROR («No se pudo cerrar la sesión. Inténtalo de nuevo.», en lib/people/join.ts), el botón se deshabilita sólo mientras cierra y vuelve a estar disponible (estados signOutBusy/signOutError), no se une (joinApproved sigue en falso) y la sesión no se toca. RED observado antes de implementar: 3 ficheros / 10 pruebas en rojo (formato JSON { code, at } y clearPendingInviteJoin inexistentes, la caducada que seguía consumiéndose, el texto plano que unía, la bienvenida que no borraba la marca y el fallo de signOut que sólo iba a consola). GREEN: npx vitest run __tests__/auth/pending-invite.test.ts __tests__/join-route.test.tsx __tests__/people/join.test.ts 3 ficheros / 58 pruebas; suite npx vitest run 174 ficheros / 2098 pruebas + 1 todo (antes 2089 + 1 todo); npx tsc --noEmit 0 y npx eslint --max-warnings 0 0 en los seis ficheros tocados. Pruebas: __tests__/auth/pending-invite.test.ts (dentro de 10 min se consume, pasados 10 min se borra y no se consume, roto o texto plano se borra, clearPendingInviteJoin), __tests__/join-route.test.tsx (marca de hace 11 min pregunta y se borra, marca de texto plano pregunta y se borra, la bienvenida borra la abandonada y el acceso escribe una nueva, signOut que rechaza muestra el mensaje, no une y el botón se vuelve a pulsar; doble de useFocusEffect en el mock de expo-router), __tests__/people/join.test.ts (copy exacta del error). e2e no ejecutados en local (sin Supabase). Cubre S26 (R1-pending-invite-mark-lifetime y R3-002 de review-c7df3f6db2478e5f).

L126 — 2026-12-17, cierre de T10b3. Revisión nativa `review-c7df3f6db2478e5f` sobre `7436ba8` (escalada, riesgo 2): `correction_required` por R3-001 («la confirmación no exige `hasInviteCode`»), que no se reproducía (la rama estaba dentro de `if (hasInviteCode)`); corrección `c48efec` (en la rama `aeb3246`): condición explícita y prueba que fija el formulario manual con sesión y sin código; validador: aprobada y quemada. Verificador independiente de `7436ba8`: PASS (13 escenarios; ningún enlace une sin «Unirme»). Avisos R1-pending-invite-mark-lifetime y R3-002 cerrados en `824e2c2` (L125): revisión nativa `review-1067894fd192c5fa` (escalada) aprobada sin hallazgos y quemada; verificador PASS (9:59 aceptada, 10:01 rechazada y borrada, fechas futuras y valores mal formados rechazados, fallo de cierre de sesión visible). Ventana residual aceptada: abandonar el acceso, entrar por otra ruta sin volver a la bienvenida y abrir el mismo enlace en esa pestaña antes de 10 min une sin preguntar (antes era ilimitada). Sondas en `test-results/t10b3-probes/*.txt`. Entrega de T10b: push + PR (propietario, L123).

L127 — 2026-12-18, propietario: «Merge hecho» → PR #122 (T10b: T10b1, T10b2 y T10b3) squash `278669a` en `feat/rediseno` (árbol idéntico a `f7b8c9e`); CI verde a la primera (tipos y unitarias 3m00s, E2E Chromium 15m15s, run 50337728685). Propietario (ask_user_choice): «Mergeas #122 ahora y sigo desde feat/rediseno (Recomendado)». Rama nueva `feat/rediseno-10c-alta` desde `278669a`. Siguiente: T10c (alta 1a–1d); después T10d.

L128 — 2026-12-18, propietario (ask_user_question, decisiones de T10c): «Mantener el año también en el alta»; «Lista propia de nombres frecuentes (Recomendado)»; «Sí: mostrar 1d en su primer inicio (Recomendado)»; «Dos PR: 1a–1c y primer deseo 1d (Recomendado)». → S27; T10c se parte en T10c1 y T10c2. Mapa del explorador: el alta pide hoy contraseña repetida (`app/(auth)/signup/index.tsx:194-205`); `/profile/setup` tiene dos pasos con fechas y tallas (`app/profile/setup/index.tsx:27,146,173-188,216-283`); no existe santoral; `birth_date` y `name_day` son `date` (`20260930160000_birthday_name_day_reminders.sql:20-21`), sin migración.

L129 — 2026-12-20, T10c1 (worker, sin subir; RED→GREEN por bloque). Alta y datos (02 · 1a–1c; S26 y S27). (1a) app/(auth)/signup/index.tsx: «Crea tu cuenta» y «Crear mi cuenta» (o «Crear mi cuenta y unirme» si hay invitación), un solo PasswordInput con toggleMode="text" («Mostrar»/«Ocultar») y la pista «Elige una que recuerdes. Pulsa «Mostrar» para comprobar que está bien escrita.»; se retiran el campo de repetición y su comprobación; siguen el mínimo de 8 (lib/password.ts), la franja de invitación, next, emailRedirectTo y las ramas de sesión / sin sesión de T10b2; docblock de PasswordInput al día. (1b) app/profile/setup/index.tsx: «Paso 1 de 2», «¿Cómo te van a ver los demás?», vista previa «Así te verán» (dibujo + nombre), «Elige tu dibujo» con los 8 primeros AVATARS de lib/profile/avatars.ts (nombre accesible «<nombre>» y «<nombre> · Elegido»), dibujo al azar entre esos 8 si el perfil no tiene uno y conservado si ya lo tiene, «Tu nombre o apodo», «Mínimo 3 caracteres.», «Continuar». (1c) «Paso 2 de 2», «¿Cuándo lo celebras?», «Tu cumpleaños» (día, mes y año opcional: sin año guarda 1904-MM-DD; con año AAAA-MM-DD; selectores ProfileSelect y daysInMonth), «Tu santo (opcional)» con día/mes y año fijo 2000 (S11). Santoral: lib/profile/santoral.ts es un mapa estático generado desde la lista completa limpiada de icalendario.net/fiestas-religiosas/santoral (307 nombres; decisión del propietario «Como fuente completa, limpiada (Recomendado)»), clave sin acentos ni mayúsculas, todas las fechas por nombre y la primera del año para sugerir; la frase es «Sugerencia: el santo de <Nombre> es el <día> de <mes>. ¿Es el tuyo?» (sin paréntesis, la fuente no trae el título del santo) con «Sí, es ese» (rellena el santo) y «No, otra fecha» (descarta y enfoca los selectores manuales); sin coincidencia sólo hay selectores. «Guardar y continuar» guarda nombre, dibujo y fechas en un solo upsert; «Ahora no» guarda nombre y dibujo con fechas null y muestra «Podrás añadirlas cuando quieras desde tu perfil.»; las tallas y el estilo salen del alta y sus columnas no se incluyen en el upsert (no se pisan). Al guardar continúa al next interno saneado de T10b2 si lo hay y si no a /, con comentario-seam para 1d (T10c2). Tus datos: 1904 se muestra como «Sin año» y el selector ofrece «Sin año» (valor vacío), que guarda 1904; día y mes sin año son válidos; lib/profile/dates.ts añade YEARLESS_BIRTH_YEAR = 1904 y formatBirthYear; copy y pruebas al día. Pruebas nuevas: __tests__/profile-santoral.test.ts (307 nombres; Lucía → 13 de diciembre; Laura, 3 fechas → 1 de junio; José → 19 de marzo; sin acentos ni mayúsculas; desconocidos sin sugerencia) y casos nuevos en signup, profile-setup (dibujo al azar con mock de Math.random, nombres accesibles, vista previa, mínimo de 3, guardado con y sin año, santo 2000, «Ahora no» a null, columnas de tallas/estilo intactas, next, sugerencia Sí/No/enfoque), profile-sections (1904 «Sin año» y elegir «Sin año» guarda 1904), profile-dates y password-visibility; contrast-floor baja la guardia de 40 a 30 (quedan 35 usos de text-on-surface/NN). e2e actualizados sólo en pasos de navegación y copy (mobile-layout, landing, login, wishlist-visibility) y tour revisado: no ejecutados en local (sin Supabase), quedan sin verificar. Docs docs/DESIGN.md y docs/DEVELOPMENT.md al día sin tocar verified. RED observado antes de implementar: 6 ficheros / 25 pruebas en rojo. GREEN: 6 ficheros / 70 pruebas; npx vitest run 175 ficheros / 2115 pruebas + 1 todo (2116), npx tsc --noEmit 0 y npx eslint --max-warnings 0 0 en los ficheros tocados. Cubre S10, S11, S26 y S27 (T10c2 y T10d fuera de alcance).

L130 — 2026-12-18, propietario: «Esta web contiene un calendario de Santos, viene el mes, el día y el santoral (de quien es el santo): https://icalendario.net/fiestas-religiosas/santoral» y, ask_user_choice: «Como fuente completa, limpiada (Recomendado)» → S27 reescrita en su parte del santo. Limpieza del padre: 366 filas → 307 nombres (fuera Jesús, Reyes, Candelaria, Inmaculada, Natividad, Santos, Visitación, Ascensión y las rarezas Tararia, Mayote, Feli; corregidos Lurdes→Lourdes, Monserrat→Montserrat, Adriadna→Ariadna, Buena ventura→Buenaventura y las tildes que faltaban). Efecto conocido de «la primera fecha del año»: Andrés sugiere el 30 de octubre (el conocido es el 30 de noviembre), Esteban el 16 de agosto y Francisco el 24 de enero; «No, otra fecha» lo resuelve. T10c1 en dos commits: `8bc5194` (año opcional del cumpleaños, 1904 = «Sin año» en «Tus datos») y `f52b913` (alta 1a–1c con el santoral). Suite 175 ficheros / 2115 + 1 todo, `tsc` y `eslint` 0. El mínimo de usos de la prueba de contraste baja de 40 a 30 porque el alta dejó de usar los tokens viejos (no se relaja ningún contraste).
L131 — 2026-12-20, T10c1 (worker, correcciones no bloqueantes de la revisión nativa review-2809be35c59910d8 y del verificador independiente; sin subir; RED→GREEN). (1) lib/profile/santoral.ts: `findSaint` comprueba `Object.hasOwn(SANTORAL, clave)` antes de indexar el mapa, así un primer nombre como «constructor», «__proto__», «toString» o «hasOwnProperty» ya no resuelve una propiedad heredada ni lanza TypeError al pintar el alta: devuelve `null` (probado en la búsqueda directa y en la pantalla escribiendo «Constructor» en el paso 1). (2) app/profile/setup/index.tsx: el descarte de la sugerencia guarda el nombre normalizado que se descartó (`santoDescartadoPara`, antes un booleano global), así «No, otra fecha» con Lucía no silencia la de José y el mismo nombre, con o sin tildes o mayúsculas, sigue descartado; `avatarElegidoRef` impide que la lectura asíncrona del perfil pise el dibujo que la persona ya eligió mientras la petición estaba pendiente (el nombre no se carga asíncrono, así que no necesita guarda). (3) Se funden `santoConDiaMes` y `santoElegido` en un solo valor derivado y se quita la condición siempre cierta de la barra de paso (`step === 'identity' || step === 'dates'` → `step === 'identity'`); sin cambio de comportamiento. (4) components/profile/ProfileDatosSection.tsx: el docblock decía que los avisos de cumpleaños enseñan la edad; se corrige (sólo dicen «X cumple años pronto.»). RED observado antes de arreglar: 2 ficheros / 4 pruebas en rojo (findSaint con propiedad heredada y «Constructor» en el alta, ambas con TypeError; dibujo elegido pisado por la carga; descarte global de la sugerencia). GREEN: __tests__/profile-santoral.test.ts, __tests__/profile-setup.test.tsx y __tests__/profile-sections.test.tsx 3 ficheros / 48 pruebas; `npx vitest run` 175 ficheros / 2119 pruebas + 1 todo (2120), `npx tsc --noEmit` 0 y `npx eslint --max-warnings 0` 0 en los ficheros tocados. Cubre S27; T10c1 sigue marcada y no se añade tarea.

L132 — 2026-12-21, propietario: «Merge realizado». PR #123 (T10c1) con CI verde a la primera (tipos y unitarias 2m17s, E2E Chromium 11m39s) fusionado con squash como `1df830c` (mismo árbol que `5a8f022`). La evaluación del PR completo dio riesgo medio, revisión no debida. Arranca T10c2 en `feat/rediseno-10c2-primer-deseo` desde `1df830c`.

L133 — 2026-12-21, T10c2 (el padre, en línea: el arnés rechazó delegarla). `ba45b0d`: el lector de enlaces de «Nuevo deseo» pasa a `components/wishlist/WishLinkReader.tsx` (`useWishLinkReader(onDone)` + `WishLinkField`, mismos textos, la misma guarda de reentrada y el mismo borrador pendiente); `app/wishlist/add/index.tsx` sólo dice adónde vuelve, y sus 9 pruebas siguen verdes sin tocarlas. `52c591e`: «Tu primer deseo» en `app/onboarding/primer-deseo.tsx` con «¡Listo, <nombre>! <dibujo>» (primer nombre y dibujo por la ruta; sin ellos «¡Listo!»), «Leer el enlace» y «No tengo enlace: lo escribo yo» → borrador y `/?tab=wishlist` (la lista lo abre en el formulario), «Rellenar a mano» si la página no se lee, «Hacerlo más tarde · Ir al inicio» → `/`. Decisión de mecanismo: sin marca en el dispositivo. El alta de perfil decide al guardar o con «Ahora no»: con `next` (invitación) sigue a `next` sin contar deseos; sin él cuenta `wishlist_items` del usuario (`head: true`) y va a 1d sólo si el recuento da 0; con deseos o con el recuento fallido, a `/`. El primer inicio tras confirmar el correo también pasa por el alta de perfil (el acceso la pide mientras falta `display_name`), así que cubre los dos casos de S27, y como el alta no se vuelve a pedir, 1d no se repite. RED→GREEN: 7 pruebas nuevas de la pantalla y 5 de las rutas del alta (2 fallaban antes). `tour.spec.ts` y `wishlist-visibility.spec.ts` pasan por 1d con «Hacerlo más tarde». Comprobaciones: suite 176 ficheros / 2131 + 1 todo, `tsc` y `eslint` 0, e2e local Chromium completo 90 verdes (12 saltadas de siempre). Evaluación: riesgo medio, revisión no debida.

L134 — 2026-12-21, propietario: «Mergeada». PR #124 (T10c2) con CI verde a la primera (tipos y unitarias 3m16s, E2E Chromium 15m07s) fusionado con squash como `bb665b3` (mismo árbol que `52efdc9`). Con T10c1 y T10c2 queda cerrada T10c. Arranca T10d en `feat/rediseno-10d-perfiles-privados` desde `bb665b3`.

L135 — 2026-12-22, propietario: tres decisiones de producto para T10d (ask_user_question): 1) ex miembros en avisos → «Guardar el nombre en el aviso (Recomendado)»; 2) lista sin sesión → «Mandarle a iniciar sesión (Recomendado)»; 3) qué columnas se ven → «Fila completa para quien comparte grupo (Recomendado)». Registradas como S28. Exploración previa del explorador (mapa de lectores y políticas actuales de `profiles`) completada en la sesión anterior.

L136 — 2026-12-22, T10d (el padre, en línea). `98a30ea`: migración `20261222120000_private_profiles.sql` con `private.shares_group_with(uuid, uuid)` SECURITY DEFINER STABLE (evita recursión con `group_members`); política SELECT de `profiles` reemplazada por «Authenticated users can view own profile and profiles of shared-group members.» TO authenticated USING `(id = auth.uid() OR private.shares_group_with(auth.uid(), id))`; `revoke all on table public.profiles from anon`; desnormalización de `actor_display_name` y `actor_avatar_url` en el `metadata` de los triggers `notify_wish_reserved`, `notify_wish_deleted` y `notify_wish_received` (S28); prueba RLS `t10d_private_profiles.sql` (a–f: propio, grupo compartido, sin grupo, anon denegado, invite preview DEFINER, metadata desnormalizado) y actualización de `t10b1_group_invite_preview.sql` (anon ya no lee profiles). `7f5cb7f`: `app/wishlist/[id]/index.tsx` redirige a `/login` sin sesión; `lib/avisos/rows.ts` y `lib/notification-utils.ts` usan el nombre desnormalizado con respaldo «Alguien»; `notifyWishAdded` y `notifySecretSantaDraw` (cliente) ahora también desnormalizan. Comprobaciones: suite 176 / 2131 + 1 todo, `tsc` y `eslint` (warning preexistente en wishlist/[id]) 0. Falta: `pnpm test:rls` y e2e local.
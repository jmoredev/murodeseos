# Guía de Desarrollo - Muro de Deseos

> **Última revisión de contenido:** 2026-10-01

Esta guía proporciona instrucciones detalladas sobre cómo configurar, desarrollar y mantener el proyecto "Muro de Deseos".

## 🚀 Configuración del Proyecto

### Requisitos Previos
- [Bun](https://bun.sh/) (Runtime y gestor de paquetes)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (Opcional, para desarrollo local de DB)

### Instalación
1. Clona el repositorio:
   ```bash
   git clone <repo-url>
   cd murodeseos
   ```
2. Instala las dependencias:
   ```bash
   bun install
   ```
3. Configura las variables de entorno:
   - **Desarrollo local:** crea `.env.local` (no lo subas a Git) con las claves públicas de tu proyecto:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=tu_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
   EXPO_PUBLIC_SITE_URL=http://localhost:8081
   ```
   - **Deploy (GitHub Pages):** crea `.env.production` en la raíz con los mismos nombres de variable y los valores del **proyecto Supabase de producción** y la URL pública del sitio. Los scripts `deploy`, `deploy:test` y `deploy:prod` ejecutan `build:deploy`, que **solo** carga `.env.production` (se desactiva la carga automática de `.env` de Expo y no se usa `.env.local`), así el build no hereda tu base local.

### Comandos de build
- `bun run build` / `npm run build`: export web con la carga habitual de `.env` (útil en local; suele usar `.env.local`).
- `bun run build:deploy` / `npm run build:deploy`: export para publicar, **forzando** variables desde `.env.production`.

### Cómo se publica

`main` es la **línea de desarrollo**: cada merge la actualiza, y el gate corre en cada pull request y en cada merge. **Publicar es un acto deliberado**: el despliegue se dispara al empujar una etiqueta, no en cada merge, porque cada publicación empuja un bundle nuevo a las PWA instaladas y el service worker lo activa de inmediato.

```bash
git switch main && git pull
git tag -a v2026.09.28 -m "Publicar el estado de main del 2026-09-28"
git push origin v2026.09.28
```

El workflow comprueba que la etiqueta apunta a un commit de `main`, ejecuta el build y el gate de extremo a extremo, y solo entonces publica. Para republicar o revertir sin mover etiquetas, se lanza el workflow a mano (`workflow_dispatch`) desde `main`.

La etiqueta va **anotada y con mensaje** (`-a -m`): ese mensaje es la nota de la publicación. `git tag v… <commit>` a secas publica igual —el workflow lee `GITHUB_SHA`—, pero **pierde el mensaje** sin avisar de nada. Para comprobar cómo quedó una etiqueta: `git for-each-ref refs/tags --format='%(refname:short) %(objecttype)'` (`tag` = anotada, `commit` = ligera).

La etiqueta marca **cuándo se publicó**, no la versión del producto: esa vive en `app.json` y no se repite aquí, para no tener el mismo dato en dos sitios.

Para saber qué está publicado ahora mismo: `git tag --sort=-creatordate | head -1`. El registro empieza con **`v2026.10.08`**, la primera etiqueta publicada con este procedimiento; las publicaciones anteriores se hicieron sin ninguna, así que para todo lo previo a esa fecha no hay nada que consultar.

**Volver atrás.** Hay dos caminos y no son equivalentes. Si el problema es del código y el arreglo está cerca, lo correcto es **arreglar hacia adelante**: un PR a `main` y una etiqueta nueva. Es el único camino que deja `main` y lo publicado contando la misma historia.

Si hay que sacar de producción algo roto **ya**, se vuelve a publicar el último estado bueno etiquetando ese commit:

```bash
git switch main && git pull
git log --oneline -10                          # localizar el último commit bueno
git tag -a v2026.09.29-rollback <commit> -m "Volver al estado bueno del 2026-09-28"
git push origin v2026.09.29-rollback
```

La etiqueta tiene que apuntar a un commit **de `main`**, o el workflow no construye nada. Y viene con una advertencia que importa más que el comando: **`main` y lo publicado divergen** hasta que entre el arreglo, así que la etiqueta siguiente tiene que incluirlo. Si no, el fallo vuelve tal cual.

**Lo que una vuelta atrás no revierte.** No revierte datos ni migraciones, y el bundle antiguo puede no entender un esquema nuevo. Antes de republicar, mira si en el medio se aplicó alguna:

```bash
git log --oneline -- supabase/migrations/
```

Si la hubo, aplica el orden operativo de la sección de la migración de reservas: el código que tolera las dos formas va antes que la migración que las cambia. Y nunca muevas una etiqueta ya publicada: publica una nueva, porque moverla reescribe lo que el registro dice que se publicó.

### Novedades

La app anuncia lo nuevo con un modal («Novedades») al abrir, **una vez por dispositivo y por entrada**. La entrada se identifica por su **`id`**, no por la versión del producto: `package.json` y `app.json` no se sincronizan con esto, y tampoco la etiqueta de publicación.

**Paso antes de etiquetar:** si el cambio se ve para el usuario, agrega una entrada **arriba** en `lib/updates.ts` (`lib/updates.ts:1`) con un `id` nuevo, su `release` visible y las viñetas redactadas para el usuario. Si no se ve, no lleva entrada. El modal lo muestra en el siguiente arranque; cerrarlo guarda ese `id` en `localStorage` (`lastSeenUpdateId`) y no vuelve a aparecer hasta la próxima entrada.

El detalle de por qué la identidad es el `id` y no la versión está en `odd/tasks/novedades-por-release.md`: comparar contra `package.json` fue lo que dejó el modal congelado en `1.4.0` durante cinco meses. `__tests__/updates.test.ts` fija la regla.

### Cómo comprobar qué valores usó el build de deploy
1. Pon en `.env.production` un valor distintivo (por ejemplo una URL de Supabase que solo exista en producción).
2. Ejecuta `npm run build:deploy` (o `bun run build:deploy`).
3. En el bundle generado, busca ese valor en archivos bajo `dist/` (por ejemplo `grep` o búsqueda en el IDE sobre la carpeta `dist`). Debe aparecer la URL de producción, no la de `.env.local`.
4. Para desarrollo, ejecuta `bun run dev` y confirma en la app o en la consola de red que sigue apuntando a tu instancia local.

## 🛠️ Desarrollo

### Idioma de la interfaz

La app habla **español de España**, no español latinoamericano. Se tutea («Comparte», «carga», «elige»), sin voseo, y el léxico es el de España («móvil», no «celular»; «dinero», no «plata»). Los formatos usan `Intl` con `es-ES` —decimal con coma y símbolo detrás: `79,99 €`— y el documento declara `lang="es-ES"`.

Esto aplica a **lo que ve el usuario**: copy de `app/`, `components/` y `lib/`, mensajes de error que la app puede mostrar y los textos de «Novedades». No aplica a comentarios de código, fichas de `odd/`, documentación ni tests.

El guardián es `__tests__/idioma-es-espana.test.ts`: falla si aparece una forma rioplatense en la copy. No es ceremonia — la regla se coló una vez (las primeras viñetas de «Novedades») porque la copy la escribe quien tutea en rioplatense por defecto.

### Ejecutar la aplicación
Para iniciar el servidor de desarrollo (Next.js/Expo Web):
```bash
bun run dev
```

### Comandos Útiles
- `bun run lint`: Ejecuta el linter.
- `bun run test:unit`: Ejecuta Vitest (tests unitarios / componentes).
- `bun run test:watch`: Vitest en modo watch.
- `bun run test`: Playwright E2E (requiere `test:e2e:prepare` vía script; ver `package.json`).

## Móvil, PWA y depuración

### Caché del bundle (Expo / Metro / navegador)
Si la UI en web o en el cliente de desarrollo **no refleja** los cambios (clases Tailwind antiguas, `font-display` donde ya no debería aparecer, etc.), suele ser **caché**: recarga forzada del navegador, reinicio de `expo start` con caché limpia (`npx expo start -c`) o reinstalación del build en el dispositivo.

### Service Worker (PWA en producción / GitHub Pages)
`public/sw.js` se copia a `dist/` en el postbuild. Historia corta del SW: la **v3** puso las peticiones **que no son navegación** (bundles JS, chunks, CSS…) en **red primero** (antes eran caché primero y, tras un deploy, el navegador podía seguir sirviendo **JS antiguo**); la **v4** añade la restricción de **same-origin**: el handler de `fetch` solo interviene en peticiones cuyo origen coincide con el del SW (`self.location.origin`) y hace `return` para todo lo demás, así que las GET a la REST/Storage de Supabase (datos privados de deseos y grupos) **nunca entran en Cache Storage** y el navegador las gestiona con normalidad.

La **v5** arregla una **pantalla negra permanente** que podía aparecer tras publicar una versión, reportada en Android con la app instalada. La causa: el export produce **un único** `entry-<hash>.js`, así que **publicar borra el bundle anterior del servidor**, mientras que la **cáscara** (`'./'`) se cacheaba en la instalación del SW y podía sobrevivir a los chunks que referencia. Cuando una navegación fallaba, el SW servía esa cáscara guardada, su `<script>` recibía el HTML del 404 de Pages y **la app no llegaba a montarse**: negro, sin texto, y sin más salida que reiniciar. Los tres cambios de la v5:

- **La cáscara no se cachea nunca**, ni en la instalación ni en una navegación. El HTML es lo más barato de pedir a Pages, así que cachearlo no aportaba nada y arriesgaba justo esto.
- Si una navegación **falla de red o agota el tiempo**, se responde con una página de **sin conexión autocontenida** (sin CSS ni JS externos: no puede fallar por un activo que ya no exista).
- Una respuesta **no-ok** de un **recurso** no se entrega como si fuera el recurso: Pages contesta a un chunk borrado con el HTML de su 404, y el navegador intentaría ejecutarlo como JavaScript. Cae a la caché y, si no hay copia, el fallo se declara como fallo.

**Un 404 de navegación NO es un error de red** y se devuelve tal cual: Pages sirve las **rutas dinámicas** (`/groups/<uuid>`, `/wishlist/<id>`) con el cuerpo del `index.html` **actual**, así que la app arranca y enruta con normalidad. Convertirlo en la página de sin conexión dejaba un callejón sin salida **estando en línea**.

**Coste asumido de la v5**: como la cáscara ya no se cachea, **abrir la app sin conexión muestra la página de sin conexión** en vez de la app. Antes se servía la cáscara, pero una app sin red tampoco puede traer datos (todo vive en Supabase), así que el cambio de comportamiento es una degradación honesta declarada, no un efecto colateral silencioso.

Además, el cierre de sesión pasó por un único camino: `lib/sign-out.ts` hace `supabase.auth.signOut()` y, en web, borra todas las caches cuyo nombre empieza por `murodeseos-` (no todas: el origen de GitHub Pages se comparte entre repositorios y las caches de otros proyectos deben sobrevivir). Todos los botones de salir (`app/index.tsx`, `app/wishlist/[id]`, `app/groups/[id]` y `ProfileTab`) usan ese helper.

Al cambiar la estrategia del SW, **sube `VERSION`** en `sw.js` (p. ej. `v3` → `v4`) para que el evento `activate` borre caches con el nombre antiguo (`murodeseos-v3`, etc.); el salto a **v4** purga así cualquier dato privado que bundles anteriores guardaran en `murodeseos-v3`, y el salto a **v5** purga la caché que pudiera contener una cáscara obsoleta. El registro del SW está en `app/_layout.tsx`.

**Local (`bun run web`, Metro):** no se registra el SW: `hostname` no es `github.io`, `getGithubPagesBasePath()` devuelve `''` y se llama a `unregister()` por si quedó un SW de una prueba anterior. Así HMR y recargas normales no compiten con Cache Storage.

### Cabecera estática de la PWA (`+html.tsx` + postbuild)

La cabecera del HTML estático está partida en dos por capacidad:

- **Meta tags** — `app/+html.tsx` (web-only, se usa en export estático y en `expo start --web`): `lang="es"`, `viewport` con `viewport-fit=cover` (pantallas con notch) y las meta de Apple (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`). No lleva ningún `<link href>`: los href dependen de la ruta base de despliegue y aquí los romperían.
- **Links con href** — `scripts/postbuild.cjs`: tras el export, inyecta un bloque idempotente (`data-murodeseos-pwa="1"`) con favicon, `apple-touch-icon` y manifest en **`dist/index.html` y `dist/404.html`**, leyendo la base de `app.json` (`expo.experiments.baseUrl`, hoy `/murodeseos`) y generando hrefs absolutos. Es necesario en `404.html` porque GitHub Pages la sirve para rutas profundas, donde los href relativos (`./favicon.ico`) resuelven mal. El atributo `lang` ya no se toca en el postbuild: viene de `+html.tsx`.
- **Runtime** — `ensureWebHead()` (`app/_layout.tsx`) solo completa lo que falta tras la hidratación (título, `theme-color`, icono/manifest con la base detectada en el navegador); con los checks de existencia no duplica etiquetas que ya trae el HTML estático. En `expo start --web` (donde el postbuild no corre) es quien aporta los links.

**Iconos de instalación:** `public/manifest.json` declara los iconos `any` (192/512/1024) más `public/AppIcons/maskable-icon-512.png` con `"purpose": "maskable"` — glifo escalado al ~60% central sobre fondo `#FFF8F1` (`--bg` canónico de «Personas primero»; zona segura de ~40% que exige la spec maskable). `public/apple-touch-icon.png` (180x180) es el icono que usa iOS al instalar. El manifest además declara `lang: "es"` y `orientation: "portrait"`. **Pendiente:** los PNG actuales se generaron con el fondo anterior `#fff4f4`, así que hay que **regenerarlos** con el lienzo nuevo (T1 no toca los binarios).

### `ScrollView` principal (`ResponsiveLayout`)
`contentContainerStyle` usa `alignItems: 'center'`, lo que en React Native **no estira** los hijos al ancho del viewport. El `View` que envuelve `{children}` lleva **`self-stretch`** y **`max-w-full`** en móvil para que pestañas como la lista de deseos ocupen todo el ancho (p. ej. filtros en fila con `flex: 1`).

### Punto de ruptura escritorio (`> 768`)
La convención única de la app para separar escritorio de móvil es **`width > 768` estricto** (768 incluido pertenece a la banda móvil). Vive en un único sitio del código: `lib/use-is-desktop.ts`, cuyo hook `useIsDesktop()` (basado en `useSyncExternalStore`, captura de servidor `false`) leen `ResponsiveLayout`, `WishListTab`, `WishDetailModal`, `GroupCard`, `GroupsTab`, `Toast`, el menú de notificaciones y las dos pantallas que comparaban ancho a mano (`app/groups/[id]` y `app/wishlist/[id]`); a 768 exactos se muestra la variante móvil de pantalla completa, no el bocadillo flotante.

Las variantes `md:`/`lg:` de Tailwind (`min-width: 768px` / `1024px`) **no deben usarse para el número de columnas**: se aplican también *en* 768 px, justo donde el hook todavía devuelve móvil, y se partían en ese borde exacto (rejilla multi-columna mientras el JS seguía creyéndose móvil). Las columnas se escriben con la forma `isDesktop ? '…' : '…'` (p. ej. `` className={`${isDesktop ? 'w-1/3' : 'w-1/2'} p-2`} ``); la banda de cuatro columnas ≥1024px sólo existía vía `lg:` y queda deliberadamente fuera (decisión del propietario: un solo umbral). El resto de variantes `md:` de apariencia (`md:p-6`, `md:w-14`, `md:ml-4`, …) no afecta a este umbral de layout y sigue tal cual.

### Reglas mobile-first
- **Áreas seguras:** las superficies ancladas abajo (dock, hojas modales, pies y `Toast`) despegan del borde con `env(safe-area-inset-bottom)`, escritas como `calc` inline porque `pb-safe` no emite nada en este proyecto (patrón real: `calc(1.5rem + env(safe-area-inset-bottom))`). El arranque del viewport viene de `viewport-fit=cover` en `app/+html.tsx`.
- **Unidades de altura:** se prefiere `dvh`; como NativeWind no lo admite en `className`, el patrón es clase con `vh` + estilo inline con `dvh` como respaldo (p. ej. `max-h-[90vh]` + `{ maxHeight: '90dvh' }` en el modal de deseos).
- **Controles de formulario:** `fontSize >= 16px` en inputs; por debajo, iOS enfoca con zoom automático sobre el campo.
- **Objetivos táctiles:** ≥ 44px (≥ 24px en controles secundarios), conseguido con padding real: react-native-web no implementa `hitSlop` para las áreas de toque del DOM.
- **Suelo tipográfico de 12px:** ningún texto por debajo de 12px; lo protege `__tests__/typography-floor.test.ts`.
- **Señal móvil:** el arnés a 360×640 es `e2e/mobile-layout.spec.ts` (fija ese viewport con `test.use`); `e2e/responsive-wishlist.spec.ts` es otra cosa —fija 1280×800 y 375×667 para comparar escritorio y móvil— y ambos corren también sobre WebKit (`Mobile Safari`) como única señal de iOS/Safari (ver `### E2E (Playwright en CI)`).
- **Capturas móviles:** `e2e/mobile-screens.spec.ts` es el arnés visual, el complemento de `mobile-layout.spec.ts` —aquel dice «esto está mal», este deja ver cómo está. Corre solo donde `isMobile` es cierto (`Mobile Chrome`, `Mobile Safari`) y deja un PNG por superficie (deseos, personas y grupos —las dos vistas de la pestaña de T6a—, perfil, ficha de grupo, lista de otra persona, detalle de un deseo ajeno, pantalla del enlace, formulario nuevo, formulario de edición y acceso sin sesión) en `test-results/mobile-screens/<proyecto>/`, que ya viaja en el artefacto de CI de `test-results/`; `MOBILE_SHOT_DIR` mueve el destino. Cada captura espera el ancla de contenido de la pantalla, `document.fonts.ready` —las fuentes de Expo cargan después del primer pintado— y pasa `animations: 'disabled'`, porque el `slide` de los modales es CSS en RNW y sin eso la foto sale a mitad de animación, fuera del viewport. No afirma nada sobre el producto: no escribe en la base ni envía formularios.
- **Rama móvil en tests de componentes:** jsdom arranca por defecto con `window.innerWidth = 1024`, así que los tests de componentes toman la rama de escritorio salvo que fijen el ancho; basta con `Object.defineProperty(window, 'innerWidth', …)` y, para cambiar de rama en caliente, disparar `resize` (así funciona `__tests__/NotificationMenu.test.tsx`, incluido su caso exacto de 768px). Por eso no hace falta —y conviene evitar— un mock global de anchura en `vitest.setup.ts`: el hook lee `window.innerWidth`, de modo que cada test elige su rama, y un mock global cambiaría la rama que toman hoy todos los tests existentes.

### Lista de deseos (`WishListTab`)
- **Filtros de ordenación:** fila `width: '100%'`, cada chip con `style={{ flex: 1, minWidth: 0 }}`; en pantalla estrecha las etiquetas son **Nombre / Precio / Prioridad**; en escritorio se mantienen **Por nombre / …**. Los `accessibilityLabel` siguen siendo “Ordenar por …”.
- **Modal nuevo/editar deseo:** `KeyboardAvoidingView`, `ScrollView` con `flex-1` / `min-h-0`, `min-w-0` en inputs y filas, área segura inferior (`useSafeAreaInsets`). **Enlace (opcional):** campo propio que persiste en `wishlist_items.links` (no en `notes`). **Imagen:** URL de foto o **“Elegir de la galería”** → Supabase Storage (`wishlist-images`); plugin `expo-image-picker` en `app.json`. En tarjetas y detalle, el enlace se muestra recortado con `WishLinkChip` (`lib/wish-link-utils.ts`).
- **Subida de imagen (`lib/wish-image-upload.ts`):** en **web/PWA móvil** el botón abre un `<input type="file" accept="image/*">` oculto de forma síncrona con el clic (los navegadores bloquean el selector si hay `await` antes). En **iOS/Android** se pide permiso de galería y se usa `expo-image-picker` con `base64` para evitar `fetch` sobre URIs locales. La utilidad normaliza `File`, `asset.file` (web) o `base64` (nativo) antes del `upload` a Storage.

### Lista de deseos de otro usuario (`app/wishlist/[id]/index.tsx`)
- Al pulsar una tarjeta se abre **`WishDetailModal`**: en móvil, hoja; en escritorio, diálogo de dos columnas. Cuenta de quién es el deseo («De la lista de X») y qué fecha se acerca con los días que faltan, la ficha con el **icono** en la banda y el precio, la ilusión en tercera persona, la nota entera, cada tienda con su dominio y su URL, la línea del deseo sin enlace ni nota (08 · P6), «Para quién es» (nombre, grupos en común y tallas, sin parentesco) y «Otros deseos de X» siempre que los haya. La **foto** (`image_url`) se pinta dentro de la ficha y se amplía al pulsarla, cerrando con su botón, con atrás y con Escape (S14, S16). El estado del modal se sincroniza si el usuario reserva desde la tarjeta o desde el detalle. Los textos y las cuentas viven en `lib/wishlist/detail.ts`.
- **Detalle propio (T5c):** en «Mi lista», `MyWishCard` recibe `onOpen` y envuelve el deseo (banda, título, ilusión, nota y ojo) en un `Pressable` `wish-open-<id>`; el botón de la tienda se pinta en absoluto sobre un hueco reservado junto al título, anclado a un contenedor **sin padding** para que la posición sea la misma en web (CSS) y en nativo (Yoga cuenta el padding del padre) y «Editar» / «Ya lo tengo» quedan fuera, así no hay botones anidados. `WishListTab` guarda el **id** del deseo abierto y lo lee de `items`, de modo que el detalle refleja lo guardado y desaparece si el deseo se borra. `WishDetailModal` con `isOwner` pinta `wish-detail-surprise`, `wish-detail-visibility` (texto de `ownWishVisibility` en `lib/wishlist/my-list.ts`), `wish-detail-change-groups`, `wish-detail-edit` y `wish-detail-already-have`; no lee estados de reserva. Sin `onEdit` ni `onAlreadyHave` (datos del tour) no ofrece nada que escriba.
- **Grupos de la otra persona:** `loadPersonGroups(userId)` (`lib/wishlist/detail.ts`) lee `group_members` del dueño de la lista. La política RLS de `group_members` sólo deja ver los grupos que compartes, así que la respuesta es exactamente «los grupos que tenéis en común»; si la consulta falla, el detalle se abre igual sin esa línea.
- **Alias de la persona (T6c, 07 · P7):** la ficha es donde se edita el alias privado (`user_aliases`). El botón «Editar alias» (píldora bajo la cabecera, `alias-edit-button`) sale sólo en la ficha de **otra** persona y nunca con los datos del tour; abre `components/people/AliasSheet.tsx` (hoja en móvil, diálogo en escritorio, `useBackToClose`, Escape y ✕) con los textos de `lib/people/alias.ts`. La hoja no escribe: recibe `onSave` / `onRemove` y la ficha llama a `setUserAlias(targetUserId, alias)` **una sola vez** con el alias recortado (o con `''` al quitarlo, el camino que ya borra la fila en `lib/aliases.ts`). El campo vacío no guarda nada y «Quitar el alias» se apaga sin alias guardado. `setUserAlias` devuelve `false` cuando no pudo: la ficha lanza y la hoja pinta `alias-sheet-error` **sin cerrarse** ni tocar el nombre; un resultado tardío con la hoja cerrada y reabierta no se pinta en la nueva. El alias se lee al entrar con `getUserAliases()` (su fallo sólo deja el nombre público) y, cuando lo hay, manda en la cabecera, en `ProfileInfoSection` y en `person` del `WishDetailModal`, mientras el título de la hoja sigue diciendo el nombre público. Sin migraciones: `group_members.group_alias` sigue sin uso (S17).
- **Reservar regalo ajeno:** botones de acción fuera del área clicable de la tarjeta (evita conflictos en móvil/web), y **con confirmación** desde T5b: tanto la tarjeta como la barra fija del detalle abren `components/wishlist/ReserveConfirmSheet.tsx` («¿Lo regalas tú?», «Sí, lo regalo yo» / «Ahora no»), que se cierra con atrás (`lib/use-back-to-close.ts`, por encima del detalle) y con Escape. La hoja se cierra **siempre**, también mientras la inserción está en vuelo (R3-002): `onClose` no mira `reservando`, cerrar no cancela ni repite la petición y, cuando esta responde, la rejilla y el detalle aplican el resultado sin reabrir la hoja; lo único que el vuelo bloquea es el botón de confirmar (`busy`). El ancho de los dos botones lo decide `reserveSheetActionClassName(desktop)`: `w-full` en la hoja del móvil, ajustado a su texto en el diálogo de escritorio —dentro de un `flex-row`, `w-full` hacía que «Ahora no» se saliera de la caja (R3-001)—. Dejar de reservarlo **no** confirma. La mutación usa `lib/wish-reservation.ts`, que escribe en `public.wishlist_reservations`: la clave primaria de `item_id` garantiza una sola reserva por deseo y ya existe `reserved_at`. El estado se lee por la función `get_wishlist_reservation_states`, que devuelve solo `item_id` y si la reserva es mía, así que la autoría nunca llega al cliente; el dueño no recibe estado de sus propios deseos. La visibilidad de la lista —grupo compartido y exclusiones— la aplica la política RLS de `wishlist_items` y no se reimplementa en el cliente. Las palabras del estado («Lo regalas tú», «Ya lo regala otra persona», «No puedes reservarlo», el estado desconocido) viven en `lib/wishlist/reservation.ts`. Feedback con toast.
- **Carrera de dos reservas:** la segunda inserción choca con la clave primaria (`23505`) y `reserveWishlistItem` la convierte en `WishAlreadyReservedError`. Un `23505` no implica autoría ajena —la reserva que choca puede ser la propia, desde otra pestaña, otro dispositivo o una respuesta perdida—, así que la pantalla relee el estado **de ese deseo** con `getWishlistReservationStatesSafe` (el mismo RPC de siempre; ninguna consulta nueva a `wishlist_reservations` y `reserver_id` sin leer) y aplica lo que dice: `reserved_by_me` → «Lo regalas tú» con «Dejar de reservarlo» y el aviso «Ya lo tenías reservado.»; otra persona → reservado por otra persona (rejilla, detalle abierto y hoja) con «Ese regalo ya lo regala otra persona.». Si la relectura falla (`degraded`), se queda el mapa de siempre: reservado por otra persona. Al llegar la relectura la hoja de ese deseo se vuelve a cerrar, por si se reabrió mientras tanto (R4-001: si no, «Confirmar» quedaría activo sobre un deseo ya resuelto). No se reintenta en ningún caso. `42501` (RLS: deseo no visible o propio) sigue siendo un `WishReservationError` genérico, porque ahí no se puede afirmar que lo tenga otra persona.
- **Migración de reservas, en dos fases ya completadas:** la reserva vive en `public.wishlist_reservations` y ya **no** existe `wishlist_items.reserved_by`. La fase 1 (`20260925120000`) movió los datos y conservó la columna como espejo del bundle ya desplegado, con un puente de disparadores; la fase 2 (`20260928120000`) retiró la columna, su índice, su clave foránea, el puente y la política de compatibilidad, y devolvió el trigger de permisos a su forma estricta. Con la columna fuera, la identidad de quien reserva no está en `wishlist_items`. Un bundle anterior a este cambio falla al reservar o cancelar con `42703` y necesita recargar, y la recarga sí trae el código nuevo porque el service worker sirve JS/CSS con red primero. Documentado en `odd/tasks/reservas.md`. **Orden operativo:** el código que tolera las dos formas del esquema se publica **antes** que la migración que lo cambia, y la retirada va después; migrar primero deja a los bundles en vuelo sin nada que los entienda. Las dos fases de esta migración siguieron ese orden.
- E2E: `responsive-wishlist.spec.ts` incluye el caso “debe abrir el detalle al hacer clic en un deseo” (`wish-detail-modal`, `wish-detail-title`, «De la lista de …», «Para quién es» y el precio de la ficha por `wish-detail-price-<id>`), el de reservar (con la hoja de confirmación) y el de la barra fija del detalle (`wish-detail-reserve-button` → `reserve-sheet-confirm` → `wish-detail-reserved-by-me` → `wish-detail-cancel-reserve-button` sin hoja), y `wish-edit-y-cero.spec.ts` comprueba el `0,00 €` del detalle **por ese mismo testID** (desde T5a hay otras filas con precio en el modal: las de «Otros deseos de X»). `notification-reservation.spec.ts` reserva desde la tarjeta pasando por la hoja. Desde T6c hay además un caso del alias («la ficha de otra persona ofrece «Editar alias» y la hoja se abre y se cierra sin escribir»): abre la hoja, comprueba su título y sus dos botones y la cierra con su ✕, **sin** guardar nada para no cambiar el nombre que enseñan las demás capturas de la suite. Desde R3-001 hay además un caso de geometría («el diálogo de reserva de escritorio cabe con sus dos botones y sin solaparse»): a 1 280 px mide las cajas de `reserve-sheet`, `reserve-sheet-confirm` y `reserve-sheet-cancel` y exige que las dos quepan dentro del diálogo, que no se solapen y que ninguna ocupe media caja — porque jsdom no calcula geometría y la regla de clases sola no lo demuestra.

### Botón icono “+” (`PrimaryButton`, variante `icon`)
Cuando el hijo es solo el carácter `+`, se renderiza con **estilos propios** (`font-sans-bold`, métricas en `lib/circle-glyph-styles`) y **no** se reutiliza `textClassName` del sitio de uso, para evitar mezclas con `font-display` / `leading-none` que desplazan el glifo. El fondo es **teja plano** (`bg-primary`, `#B93D12`, `design/rediseno-muro/sistema-nuevo.md` §10.1) con posicionamiento absoluto y un `View` intermedio con `flex: 1`; el degradado `primary → primary-container` se retiró porque restaba legibilidad al texto blanco en su tramo claro.

### Iconos y emojis en círculos
Utilidades en `lib/circle-glyph-styles.ts` (`circleGlyphTextBase`, `emojiInCircle`) para centrar texto/emoji en Android/iOS (p. ej. barra inferior en `ResponsiveLayout`, avatares en `GroupCard`).

### Pestaña «Personas» (`components/GroupsTab.tsx`)

Desde T6a (artboard 07) la pestaña que sirve `?tab=groups` no es una rejilla de grupos: es **una pestaña con dos vistas** y un selector «Personas | Grupos». La URL (`?tab=groups`), la etiqueta de la pestaña en `ResponsiveLayout` (ahora «Personas») y los objetivos del tour (`grupos-lista`, `grupos-unirse`, `grupos-crear`) siguen siendo los mismos que antes (S7).

- **Piezas**: `components/people/pieces.tsx` (selector, buscador, línea del salto, los dos vacíos, el aviso de «recuerda la última vista»), `PersonRow.tsx` (una persona: avatar, nombre, deseos visibles, fecha y sus grupos como enlaces), `GroupRow.tsx` (un grupo: nombre público, «N personas · administras tú», y compartir/menú fuera de la fila: compartir lo ve todo el mundo, el menú sólo quien administra —`group.isAdmin`, como la tarjeta de 58ae6b2; el aviso `onMenuOpenChange` es lo que permite a la pestaña subir la capa de la lista) y `PersonasSkeleton.tsx` (la carga). `components/GroupCard.tsx` sigue existiendo para el grupo de ejemplo del tour, que es lo que la parada `grupos-lista` enseña.
- **Datos** (`lib/people/load.ts`): una sola carga para las dos vistas. `group_members` se lee con `select('group_id, role')` — **sin `group_alias`**, que ya no se usa en ninguna parte (S17)—, los grupos por `groups(id, name, icon)` y los deseos con `select('user_id').in('user_id', […])`, contados en el cliente: la política RLS de `wishlist_items` decide qué filas llegan, así que la cuenta es la de la lista que abrirías al tocar a esa persona. Sin RPC nuevo, sin consulta nueva a `wishlist_reservations` y sin migración. Los perfiles se piden aparte (`id, display_name, avatar_url, birth_date, name_day`), porque el `select` anidado de `profiles` desde `group_members` falla o vuelve vacío con PostgREST/RLS. Los alias de persona salen de `getUserAliases()` (`user_aliases`), leídos con `readAliasesSafe()`: si esa lectura rechaza, se sigue con `{}` y se ven los nombres reales —sin la guarda, el rechazo se propagaba desde dentro del `Promise.all` y tumbaba la pestaña entera (R3-002)—.
- **Reglas de la lista** (`lib/people/personas.ts`): `buildPeople` junta las pertenencias de cada persona (una fila aunque esté en varios grupos), deja fuera al usuario y ordena de la A a la Z por el nombre visible; `nearestCelebration` + `celebrationLine` dicen la fecha con las palabras del artboard y el umbral de `isUpcoming` es **15 días** (`UPCOMING_DAYS`), la antelación por defecto de los avisos (`group_reminder_settings.lead_days`), para no anunciar «la próxima» antes que el aviso; `searchPeople` y `searchGroups` pliegan tildes y mayúsculas; `groupMetaLine` escribe «6 personas · administras tú».
- **La última vista se recuerda en el dispositivo** (`lib/people/last-view.ts`): `murodeseos.personas.lastView` en `localStorage`, leído con `useSyncExternalStore` (antes del primer pintado, sin parpadeo). Sin nada guardado o con un valor que no es una vista, abre en «Personas»; si el almacenamiento lanza (modo privado), se abre igual y escribir se ignora. La última vista se guarda al cambiar de vista, no al desmontar. **No se guarda en la cuenta**: sería una columna y una migración para un detalle de interfaz.
- **Al volver a la pestaña se vuelve a leer** (`useFocusEffect`, T6c · S17): el alias de persona se edita en **su ficha** (`/wishlist/[id]`), que se abre encima, así que la pestaña se queda montada detrás y un efecto de montaje no se vuelve a ejecutar: el nombre seguiría siendo el viejo. Un `useCallback` estable sube `reloadCount` en cada foco **menos el primero** (el del montaje, que ya tiene su carga en marcha, para no pedir dos veces lo mismo); la recarga no repinta el esqueleto (`loading` sólo mira al usuario), así que la lista sigue a la vista. Es el mismo patrón de `WishListTab`, y de paso pone al día los deseos que puedes ver de cada persona.
- **Reglas de pintado**: los grupos de cada persona son enlaces (`Abrir el grupo …`) en su propia fila, **fuera** del `Pressable` de la persona: nunca un enlace dentro de otro. Con cero resultados la línea de encima usa `resultsSummary()` y las palabras del artboard («Ningún resultado para «bici» en personas»), en las dos vistas y en escritorio. P8 pinta «Crear un grupo» / «Unirme con un código» **una sola vez**: en móvil dentro del vacío (`EmptyPeople` recibe el bloque de acciones con sus objetivos del tour) y en escritorio sólo en la tarjeta «Crear o unirme» (`actions={null}`), porque el vacío de la columna de personas no las repite; el vacío «grupos sin nadie más» (`EmptyAlone`) ofrece **«Invitar a alguien»** —verbo del artboard 04, nota 4— y no «Unirme con un código»: con un solo grupo `invitarDesdeElVacio` abre su hoja de compartir, con varios cambia a la vista «Grupos» (cada fila tiene su «Compartir grupo») y en escritorio no recibe `onInvite`, porque esa columna ya está a la vista. El menú de un grupo sube **la capa de la lista** (el contenedor de las filas en móvil, la tarjeta «Tus grupos» en escritorio) mientras está abierto: en React Native Web cada `View` crea su propio contexto de apilado (`position: relative` + `z-index: 0`), así que el `zIndex` de la fila no puede ganar al bloque de acciones que viene después en el DOM. `GroupRow` además cierra el menú solo —`mousedown`/`touchstart` en el documento cuando el toque cae fuera de la fila, `Escape` en web, y `onMenuOpenChange(false)` al desmontarse con el menú abierto— para que ni el estado local ni la capa de la pestaña se queden arriba; en nativo no hay documento, así que allí el cierre es el de siempre (su disparador) más el aviso de desmontaje. Cada buscador es de su vista, y la línea del salto usa la palabra de la vista abierta para contar las coincidencias de la otra (`groupsForQuery` / `peopleForQuery`), para que lo que se anuncia sea lo que se va a encontrar al saltar: `saltarAOtraVista` **escribe** esa palabra en la vista de destino (sustituye la que tuviera). En escritorio no hay salto ni vacío con salto (`avisoSinResultados(..., false)`): las dos columnas se ven a la vez y la de grupos no tiene buscador, así que pinta **todos** los grupos (`listaDeGrupos(true, groups)`) y una búsqueda invisible nunca puede dejarla filtrada. El aviso de carga (`personas-error`) se pinta en las dos formas, móvil y escritorio.
- **Pruebas**: `__tests__/people/personas.test.ts` (modelo: una vez, sin ti, deseos, fechas, búsqueda, líneas), `__tests__/people/load.test.ts` (consultas: sin `group_alias`, deseos sólo de las demás, alias aplicados, degradación —incluido un fallo de `getUserAliases` que no tumba la lista—) y `__tests__/people/GroupsTab.test.tsx` (la pantalla: selector, recuerdo entre montajes, enlaces no anidados, P8/P9, escritorio D1 —sin salto entre columnas, columna de grupos sin filtrar y aviso de carga—, el salto que aterriza en la palabra anunciada, la invitación del vacío «sin nadie más», esqueleto, objetivos del tour y datos de ejemplo, permisos del menú y acciones de P8 una sola vez), `__tests__/people/GroupRow.test.tsx` (el menú se cierra al tocar fuera, con Escape y al desmontarse la fila, y no se cierra al tocar dentro) y `__tests__/people/t6a-verifier-probes.test.tsx` (las sondas del verificador: última vista, modelo de personas, carga que no lee de más y etiqueta de grupo fuera del control de la persona). `__tests__/people/alias-refresh.test.tsx` (T6c: al volver a la pestaña se relee y el alias nuevo manda, quitar el alias también se refleja y el primer foco no duplica la carga). `__tests__/GroupsTab.test.tsx` cubre la carga real y la administración que se conserva hasta T7. En e2e, `groups-navigation`, `create-group`, `join-group`, `desktop-layout` (incluye la comprobación de las dos columnas de D1 y la medición del nombre y la meta del grupo en la banda de 769–1009 y a 768) y `audit-ui` llegan a la vista «Grupos» con `abrirVistaGrupos()` (`groups-navigation`, `create-group`, `join-group`, `mobile-layout`) o con `waitGroupsViewLoaded()` (`desktop-layout`), que esperan las **dos** formas de la pestaña —selector en móvil, columnas en escritorio— antes de decidir si hay selector que pulsar. `groups-navigation` guarda además la regresión del verificador de T6a: «Cambiar nombre» de la **última** fila abre el diálogo y no navega, a 390 px y a 1280 px; `mobile-layout` mide la primera **y la última** fila del menú al comprobar los campos del renombrado: decidir con el HTML del servidor todavía en pantalla dejaba al test esperando un selector que no aparecía.

### «Unirme con un código» como hoja (`components/people/JoinGroupSheet.tsx`)

Desde T6b (artboard 07 · P4–P6, decisión del propietario S17) la acción de la pestaña **abre una hoja** sobre la pestaña `?tab=groups` en vez de navegar a `/groups/join`. Es el mismo patrón de `components/wishlist/ReserveConfirmSheet.tsx`: `Modal` transparente, hoja con asa en móvil y diálogo de 520 px en escritorio, `useBackToClose` para el gesto de atrás y Escape en web.

- **La ruta no cambia** (S7): `app/groups/join/index.tsx` sigue siendo la pantalla de las invitaciones (`/groups/join?code=…`) y no se ha tocado. La hoja es la forma de unirse desde dentro de la app.
- **El texto y las reglas viven en `lib/people/join.ts`**, no en la hoja: las palabras de P4/P5/P6 y de D1, `normalizeGroupCode` (mayúsculas y sin espacios, `MAX_CODE_LENGTH = 8` porque `generateUniqueGroupCode` sube a 7 y 8), `isJoinableCode` (6 a 8 alfanuméricos: el vacío no manda nada), `extractCodeFromText` (código a secas o `…?code=` de un enlace, con el alfabeto sin O/I/L), `isUnknownGroupCodeError` (sólo el mensaje de `joinGroup` se cuenta con P5; un fallo de red no se disfraza), y las líneas de P6 (`alreadyMemberTitle`, `alreadyMemberLine`, `membersListLabel`, `memberLine`).
- **El alta no se duplica**: `GroupsTab` llama a `joinGroup({ groupCode, userId })` **una sola vez** por intento y pasa el resultado a la hoja con `onSubmit`, que devuelve un `JoinedGroup` (`id`, `name`, `memberCount`, `members`). Si el grupo ya estaba en la lista cargada (`groupById`), P6 se llena con lo que la pestaña ya tiene (alias, deseos, fechas); si es nuevo, se leen sus personas con `loadGroupPeople(groupId, userId)` —`lib/people/load.ts`, que reutiliza `loadProfiles`, `countVisibleWishes` y `readAliasesSafe`— y se sube `reloadCount`, que vuelve a disparar `loadPersonas` para que el grupo aparezca en «Grupos». La recarga **no** repinta el esqueleto (`loading` sigue mirando sólo el usuario): la confirmación de la hoja vive en el mismo árbol.
- **Escritorio (D1)**: la tarjeta «Crear o unirme» monta «¿Tienes un código?» + `join-inline-input` + «Unirme con el código» + la pista. `unirseDesdeLaTarjeta` normaliza, avisa en la propia tarjeta (`join-inline-notice`) si el campo no llega a 6, y si llega abre la hoja con `submitOnOpen`, que la manda sola con `initialCode` una vez por apertura (guardado en un `ref` para no repetirlo en cada render). Es la opción menor de las dos que dejaba la tarea: P5 y P6 existen una sola vez, en la hoja.
- **«Pegar el código»** usa `navigator.clipboard.readText()` (el repo no tiene `expo-clipboard`; copiar se hace con `navigator.clipboard.writeText`). Sin API, sin permiso o con texto que no contiene un código, la hoja escribe `CLIPBOARD_UNAVAILABLE` / `CLIPBOARD_WITHOUT_CODE` en `join-sheet-notice` y deja el campo como estaba.
- **El tour**: `grupos-unirse` se registra una sola vez, en la acción (`testID="join-action"`, compartido por el bloque de acciones y el campo de escritorio). Con `demoData` la acción **no abre la hoja** (`abrirHojaDeUnirse` sale si `demoGroups`): el grupo de ejemplo no existe en la base y unirse escribiría fuera de los datos de ejemplo.
- **Pruebas**: `__tests__/people/join.test.ts` (texto exacto del artboard y las reglas de normalización/pegado/error/personas de P6), `__tests__/people/join-sheet.test.tsx` (la hoja y la tarjeta de escritorio desde la interfaz: abre en vez de navegar, campo vacío deshabilitado, P5 y P6, «Ver el grupo» / «Seguir en Personas», el refresco al entrar, pegar con y sin portapapeles, datos del tour inertes y el atrás que cierra la hoja) y `__tests__/people/GroupsTab.test.tsx` (la acción abre la hoja). En e2e: `groups-navigation` («Unirme con un código» abre la hoja y no navega), `join-group` (un código inexistente desde la hoja dice «Ese código no existe» y la ruta sigue intacta) y `desktop-layout` (el campo de D1, el vacío que no manda nada y el error de P5 en la hoja). En los e2e, el vacío del botón se comprueba con `aria-disabled` (el `Pressable` de React Native Web deshabilita así, no con `disabled`) y el ✕ de la hoja se busca **dentro** de ella, porque el velo del diálogo también se llama «Cerrar».
- **«Volver» de `/groups/join`**: desde T6b esa pantalla se abre por su dirección (los enlaces de invitación), así que puede ser la **primera** del historial, y ahí `router.back()` no tenía a dónde volver (React Navigation avisaba de un `GO_BACK` sin atender y el botón no hacía nada). Usa la misma salida que «‹ Perfil» (`components/profile/useProfileRoute.ts`): `router.dismissTo('/?tab=groups')`, que descarta pantallas hasta la pestaña y, si no está, la pone en su lugar. Lo fija `__tests__/join-route.test.tsx`.

### La ficha de grupo (`app/groups/[id]/index.tsx`, T7b)
La ficha se reescribió sobre el modelo de T7a (artboard 04 · P1 y D, decisiones de L56). La ruta **sólo** resuelve la cuenta, la carga, la vuelta y las dos acciones; el dibujo vive en `components/groups/page/` y el modelo en `lib/groups/group-page.ts` + `lib/groups/load.ts`.

- **Qué hay en `components/groups/page/`**: `GroupPageScreen.tsx` (las dos formas: móvil P1 y escritorio D1, en una columna de 1180 px con `1fr / 340px`), `ParticipantList.tsx` (fila del móvil y tarjeta de escritorio, con su avatar de foto-o-emoji), `CelebrationList.tsx`, `InviteCard.tsx` (tarjeta de escritorio con el código de sólo lectura), `GroupPageSkeleton.tsx`, `GroupPageStates.tsx` (aviso con «Reintentar» y grupo inexistente), `useGroupPageRoute.ts` (sesión, carga, tour, reintento, vuelta), `copy.ts` (las palabras del artboard) e `invite.ts` (`inviteLink` + `copyText`, que reusan `getSiteBaseUrl` y `navigator.clipboard`).
- **La vuelta** es `router.dismissTo('/?tab=groups')`, el patrón de «‹ Perfil» y de `/groups/join`: funciona también cuando la ficha es la primera pantalla del historial (una dirección abierta, un `page.goto`) y `back()` no tendría a dónde volver. `?tab=groups` sigue siendo la pestaña de siempre (S7).
- **Las dos acciones de la cabecera, hoy**: «Invitar a alguien» llama a `shareGroup` (la hoja común es T7e) y «Opciones» navega a `/groups/[id]/avisos` (la hoja es T7d, y será la que cargue con más de una opción). «Opciones» **conserva el nombre accesible** «Preferencias de notificaciones del grupo …»: es como los e2e de T7f llegan a la pantalla de avisos, así que T7d cambiará el destino y no la etiqueta. Con el grupo de ejemplo del tour las dos son inertes (ese grupo no existe en la base).
- **Los permisos son del papel, no del creador** (T7c · S18 «Cualquier admin, con migración»): la RLS de `public.groups` ya no se queda en `creator_id`. La migración `supabase/migrations/20261209120000_group_admin_rename_delete.sql` cambia **sólo** las dos políticas de escritura —«Solo el creador puede actualizar el grupo» y «Solo el creador puede eliminar el grupo» (`20260102122206`) pasan a «El creador o un admin puede actualizar el grupo» y «… puede eliminar el grupo»— y admiten al creador (como hasta ahora) **o** a un miembro con `group_members.role = 'admin'`. `INSERT` y `SELECT` de `groups` siguen igual, y de `group_members` no se toca ni quién sale ni el resto de columnas de la propia membresía (`group_alias` se sigue escribiendo como hoy): lo que sí se cierra ahí, porque sin ello el permiso nuevo no valdría nada, son las tres columnas que identifican una membresía. La política de `UPDATE` sólo mira `user_id` —y PostgreSQL usa ese `USING` también como `WITH CHECK` del new row—, así que de las tres columnas que identifican una membresía sólo el `role` se podía escribir de verdad (un miembro se ponía `admin` y se quedaba el grupo); el cambio de `user_id` ya lo rechazaba la RLS, y el de `group_id` también, porque el new row tiene que seguir pasando la política de SELECT de `group_members` —comprobado en local: con esa política abierta, mover la fila **sí** funciona y convierte al admin de su propio grupo en admin del grupo de otra persona—. Ahora el disparador `group_members_prevent_change` (`private.prevent_group_member_change`) lanza `42501` con tres mensajes —«El papel de un miembro no se puede cambiar», «Una membresía no se puede mover a otro grupo», «Una membresía no se puede cambiar de persona»— a cualquier rol con sesión de usuario, así que el rechazo es explícito y no depende de cómo esté escrita la política de SELECT, y la política de INSERT («Los usuarios se unen como miembros o como creadores») exige `coalesce(role, 'member') = 'member'` **o** que quien entra sea el creador del grupo (`private.is_group_creator`, mismo patrón `SECURITY DEFINER`), que es lo único que necesita `createGroup`. Nadie en la app escribe esas columnas en un `UPDATE` (sólo inserta `createGroup`/`joinGroup` y borra `removeMemberFromGroup`), así que no hay flujo que cambie: salir del grupo y escribir `group_alias` siguen igual. `service_role` y `postgres` conservan la capacidad de cambiar un papel (semillas, e2e, SQL a mano y una futura función `SECURITY DEFINER`), y la guarda mira `current_user`, no las claims del JWT (que una sesión puede fijar por su cuenta). La comprobación del papel vive en `private.is_group_admin(p_group_id, p_user_id)` (`SECURITY DEFINER`, `set search_path = public`, `EXECUTE` sólo para `authenticated` y `service_role`): una política de `groups` no puede leer `group_members` sin recursión de RLS, y es el mismo patrón de `private.get_user_group_ids` (`20260513185000`). Las dos políticas nuevas son `to authenticated`, no `to public`, para que `anon` no evalúe una función de un esquema sobre el que no tiene permisos; para `anon` el resultado es el de siempre, cero filas. `groups.creator_id` **no se puede cambiar** (disparador `groups_prevent_creator_change` → `private.prevent_group_creator_change`, error `42501` «El creador de un grupo no se puede cambiar»): abrir el `UPDATE` a los admins habría dejado que uno se pusiera de creador y se quedara el grupo, y hoy tampoco se podía cambiar (PostgreSQL usa el `USING` de la política como `WITH CHECK`). No se limita a `name`/`icon` porque la RLS es de fila y un `GRANT` por columna es por rol, no por fila; la interfaz sólo escribe `name`.
- **El cliente ya no se cree un éxito falso**: `updateGroupName` y `deleteGroup` (`lib/group-utils.ts`) piden las filas afectadas (`.select('id')`). Cuando la política no deja tocar la fila, PostgREST **no** devuelve error: devuelve cero filas, y antes eso se leía como éxito. Cero filas ahora lanza «No tienes permiso para cambiar el nombre de este grupo» / «No tienes permiso para eliminar este grupo», que es lo que `GroupsTab` convierte en su brindis de error; un fallo de red sigue con «No se pudo actualizar el nombre del grupo» / «No se pudo eliminar el grupo». Se probó contra la pila local: `test-results/t7c/` (carpeta ignorada por git) tiene `rls-t7c.sql` (29 casos con `set role authenticated` + `request.jwt.claims`: creador, admin, miembro, ajeno, secuestro de `creator_id`, autoascenso, movimiento y cambio de persona de una membresía, salir del grupo, alta como admin, alta como miembro, alta del creador y `service_role`), `rls-t7c-antes.sql` (el «antes»: el segundo admin no tocaba ninguna fila, pero el miembro se ascendía y entraba como admin en un grupo ajeno) y `rest-t7c.mjs` (24 casos por HTTP con JWT reales y `Prefer: return=representation`); `__tests__/group-utils.test.ts` fija el caso de cero filas en el módulo real, sin el mock global que usan las pruebas de componentes.
- **Cada fila abre su lista** `ParticipantList` navega a `/wishlist/[id]` (nombre accesible «Ver la lista de …», el mismo patrón que la fila de «Personas») y tu fila a `?tab=wishlist`. Por eso los e2e de reserva, visibilidad y «Ya lo tengo» **ya no buscan el nombre por su texto**: en la ficha nueva el nombre también aparece en «Próximas celebraciones», que no navega, y `getByText(name).first()` aterrizaría ahí. Ahora usan `getByLabel(`Ver la lista de …`)`.
- **El modelo cambió con L56** (y `lib/people/*` no se tocó): las celebraciones son las **tres más cercanas de los demás, sin límite de días** (`CELEBRATION_LIMIT`, ya sin `UPCOMING_DAYS`: el cumpleaños a 16 días y el santo a 44 entran), «Su santo» es siempre «Su santo» (nunca «Onomástica»), tu fila sin administrar dice «Tú» a secas y tus fechas no salen nunca. Los datos del tour se componen con `buildDemoGroupPage()`, el **mismo** modelo, para que la parada `grupo-participantes` siga pintando sin tocar Supabase.
- **El objetivo del tour** `grupo-participantes` se registra en `app/groups/[id]/index.tsx` (donde vivía) y se pasa a la pieza de pintado como `participantsTarget`: así el barrido de `__tests__/tour/steps.test.ts` —que busca los `useTourTarget(...)` en los ficheros de pantalla— sigue encontrándolo sin tener que conocer el directorio nuevo, y la pieza se puede montar sola en una prueba.
- **Pruebas**: `__tests__/groups/group-page.test.ts` (modelo: las tres celebraciones con sus días, el tope de tres, el santo siempre, tu fila con y sin administración, tus fechas fuera, alias, permisos y datos del tour), `__tests__/groups/group-page-screen.test.tsx` (pantalla: palabras literales del artboard en móvil y en escritorio, navegación de las filas, «Copiar enlace»/«Copiar código» con su confirmación, estilos y estados de carga, error y grupo inexistente, y el grupo de ejemplo con los botones inertes) y `__tests__/tour/demo-data.test.tsx` (el grupo de ejemplo se pinta con el modelo y no pregunta a Supabase; su router se mockea **estable**, porque uno nuevo por render volvería a disparar la carga del efecto). En e2e (no ejecutables en local, necesitan la pila de Supabase/Docker): `mobile-layout` y `mobile-screens` (sin desbordamiento, objetivos táctiles y la captura de la ficha), y los cinco que abren la lista de una persona desde el grupo, actualizados a la etiqueta nueva.

- **Lo que este apartado ya no describe**: el chip con el código (`ellipsizeMode="middle"`), el contador de participantes bajo el chip y la rejilla vieja de avatares se retiraron con T7b; el código vive en la tarjeta «Invita a alguien» de escritorio y las personas, en `components/groups/page/ParticipantList.tsx`.

- **Enlace de invitación:** tanto `generateShareMessage` (`lib/group-utils.ts`) como el botón "Compartir enlace" de `GroupsTab` construyen la URL con `getSiteBaseUrl()` (`lib/site-url.ts`), de modo que el enlace de invitación conserva la ruta base `/murodeseos` en GitHub Pages (el origen solo no basta porque la app se sirve bajo `/<repo>/`).

### TypeScript (`tsconfig.json`)
En `compilerOptions.types` se usa **`vitest/globals`** en lugar de `jest`, alineado con Vitest.

### Avisos de cumpleaños y onomástico (`lib/reminder-utils.ts`)
- **El nombre sigue siendo el único dato obligatorio:** `profiles.birth_date` y `profiles.name_day` (`supabase/migrations/20260930160000_birthday_name_day_reminders.sql`) son **opcionales** y se recogen en `app/profile/setup/index.tsx`, que hace el **alta en dos pasos**: primero la identidad (nombre, avatar, fechas) y después tallas y estilo (`shirt_size`, `pants_size`, `shoe_size`, `favorite_brands`, `favorite_color`), los mismos campos que edita `components/ProfileTab.tsx` (ambos con `components/ui/DateField.tsx`). El paso 2 nunca bloquea la entrada: «Empezar a usar Muro de Deseos» y «Completar más tarde» guardan lo mismo en un único `upsert`, y quien lo deja a medias lo termina desde «Mi perfil». La app redirige a `/profile/setup` solo cuando el `display_name` está vacío; una fecha ausente nunca bloquea la sesión.
- **Los avisos se generan al abrir las notificaciones, no en segundo plano:** no hay cron, ni push, ni correo. Al montar el menú (`components/NotificationMenu.tsx`) se llama a `ensureBirthdayReminders()` (`lib/reminder-utils.ts`) justo antes del primer `fetch`, y esa llamada invoca `public.generate_birthday_reminders()` (idempotente), que inserta una fila por (destinatario, homenajeado, grupo, tipo) y año del evento. Como el RPC corre **con tu sesión**, el aviso aparece en tu siguiente visita a la app; si el primer `fetch` aún no lo ve, la suscripción realtime del propio menú lo trae.
- **La antelación es por miembro y grupo:** `group_reminder_settings.lead_days` (defecto **15**, válida **1–365**) se configura en la pantalla de avisos del grupo (`/groups/[id]/avisos`, campo «Avísame con antelación», lista corta **3 / 7 / 14**; un valor guardado fuera de la lista —el 15 por defecto— se enseña tal cual hasta que se cambie). Es la antelación con la que **ese usuario** recibe los avisos de cumpleaños y onomástico **en ese grupo**: cambiarla no afecta a los demás miembros ni a otros grupos.
- **Iconos 🎂 / 🕯️, pero el avatar gana:** `components/NotificationItem.tsx` muestra el cumpleaños con 🎂 y el onomástico con 🕯️, pero si el homenajeado tiene avatar se muestra **la imagen en lugar del icono** (decisión deliberada, no un fallo). El nombre accesible de la tarjeta es su resumen ("Miguel cumple años pronto en …"), sin edad ni año: no ates pruebas ni código al carácter del emoji.
- **Un aviso que no llega no es un error:** cuando el tipo está desactivado en `group_notification_preferences`, el trigger `tr_enforce_notification_preference` descarta la fila en silencio (ausencia de fila = activado), y `ensureBirthdayReminders()` es *best-effort* a propósito: un fallo del RPC nunca rompe la pantalla de notificaciones.

### Avisos del grupo como pantalla (`app/groups/[id]/avisos.tsx`, T7f)
Desde T7f (artboard 04 · P3, decisión del propietario S18 «Pantalla nueva como el artboard») los avisos de un grupo son una **ruta**, no un modal: el botón de la ficha del grupo navega a `/groups/[id]/avisos`.

- **La ruta resuelve tres cosas** (`components/groups/notifications/useGroupNotificationsRoute.ts`): la sesión, el nombre del grupo (para la vuelta «‹ Familia Martín») y la vuelta. Sin sesión manda a `/login`; si el grupo no se puede leer pinta el aviso con «Reintentar». La vuelta usa `router.back()` cuando hay historial y, cuando la pantalla es la primera del historial (una dirección abierta, un `page.goto`), `router.replace('/groups/<id>')`: es el patrón de `/wishlist/add` y evita el `GO_BACK` sin atender de React Navigation.
- **La pantalla** (`components/groups/notifications/GroupNotificationSettingsScreen.tsx`) pinta las palabras del artboard desde `copy.ts`: «Avisos», «Elige qué quieres que te avisemos de este grupo.», los **cinco** avisos con su título y subtítulo, «Avísame con antelación», «Guardar cambios» y «Solo cambia tus avisos: el resto del grupo sigue con los suyos.». El sexto tipo guardado (`draw_performed`, el sorteo) **no se dibuja** y su fila no se toca al guardar.
- **El mapeo no cambia el almacenamiento** (`GROUP_NOTIFICATION_ROWS`): «Alguien reserva un regalo» → `wish_reserved`, «Alguien añade un deseo» → `wish_added`, «Se quita un deseo que reservaste» → `wish_deleted_by_owner`, «Cumpleaños» → `birthday`, «Santos» → `name_day`. Sin migraciones y sin tocar defaults (`lib/group-notification-preferences.ts`, `lib/reminder-utils.ts`); `UPCOMING_DAYS` (15 días) de `lib/people/personas.ts` sigue igual.
- **Un solo guardado**: `setGroupNotificationPreferences` (`lib/group-notification-preferences.ts`) escribe los cinco tipos en **una** llamada (`upsert` con una fila por tipo, mismo `onConflict`); la escritura de una sola preferencia delegó en ella para que no haya dos formas de escribir lo mismo. La antelación usa `setGroupReminderLeadDays` (validación 1–365) y **sólo se escribe si cambió**.
- **La antelación es lista corta** (`LEAD_DAYS_CHOICES = [3, 7, 14]` y `leadDaysLabel` en `lib/reminder-utils.ts`): el selector es `ProfileSelect` (reusado de T3b, mismo control en web y nativo) y, si el valor guardado no está en la lista, se añade como opción con sus días («15 días antes») hasta que el usuario elija otro; al elegir, la opción extra desaparece.
- **Estados** (S18, «Reusar las palabras y el esqueleto de T6a»): el esqueleto `GroupNotificationsSkeleton` (`testID="avisos-loading"`) anuncia «Cargando tus avisos» una sola vez y tiene la forma de la pantalla; el fallo de carga usa `NotificationSettingsLoadError` (`AuthAlert` + «Reintentar») con «No se han podido cargar tus avisos. Inténtalo de nuevo.». Un fallo al guardar muestra el brindis de error (`Toast` de tipo `error`, se queda hasta que se cierre) con `SAVE_COPY.saveFailed` y **no revierte lo elegido**; el éxito muestra `SAVE_COPY.savedBanner` («Cambios guardados»).
- **Móvil y escritorio**: la misma columna, `w-full max-w-[560px] self-center`, con el patrón de `/wishlist/add`; los interruptores son `PreferenceSwitch` (`role="switch"` + `aria-checked`, con «Sí»/«No» escrito, 48 px de alto), no el `Switch` de cada plataforma.
- **Pruebas**: `__tests__/group-notification-screen.test.tsx` (palabras del artboard, cinco interruptores, estado guardado, antelación fuera de lista tal cual, una escritura con los cinco tipos mapeados sin `draw_performed`, antelación escrita sólo al cambiarla, error que conserva lo elegido, esqueleto, aviso de carga con reintento, y la ruta: sesión, nombre, vuelta con y sin historial, sin sesión); `__tests__/group-notification-preferences.test.ts` (escritura en lote y la de una sola preferencia); `__tests__/reminder-utils.test.ts` (`LEAD_DAYS_CHOICES`, `leadDaysLabel`). En e2e (no ejecutables en local, necesitan la pila de Supabase/Docker): `group-notification-preferences` (el botón navega a `/avisos`, el interruptor no guarda hasta «Guardar cambios», recarga, vuelta), `birthday-reminders` (antelación por la lista corta —7 incluye, 3 excluye— y «Cumpleaños» apagado) y `mobile-layout` (sin desbordamiento y objetivos táctiles ≥ 24 px en `/avisos`; el escaneo de campos de ≥ 16 px ya no pasa por aquí porque la pantalla no tiene campos que se escriban y usa `/groups/create` como superficie de formulario).

## 🧪 Testing

El proyecto utiliza **Vitest** como framework de pruebas unitarias y de componentes.

### Estructura de pruebas
Los tests se encuentran en el directorio `__tests__`.
- `NotificationItem.test.tsx`: tipos de aviso nuevos (cumpleaños y onomástico), su resumen como nombre accesible y el tipo antiguo desconocido.
- `reminder-utils.test.ts`: RPC de avisos de cumpleaños/onomástico best-effort y antelación por grupo (`lead_days`).
- `wish-image-upload.test.ts`: utilidades de extensión MIME, base64 y rutas de Storage para imágenes de deseos.
- `wish-link-utils.test.ts`: normalización, truncado y deduplicación de enlaces de deseos.
- `wish-reservation.test.ts`: reserva y cancelación en listas ajenas vía Supabase.
- Nombramiento: `Componente.test.tsx` o `utilidad.test.ts`.

### E2E (Playwright en CI)
`playwright.config.ts` define 5 proyectos de prueba (`chromium`, `firefox`, `webkit`, `Mobile Chrome`, `Mobile Safari`, más el proyecto `setup` de autenticación); CI (`.github/workflows/e2e.yml`) ejecuta tres invocaciones Playwright separadas, cada una con su propia re-siembra:

1. **`chromium`** (escritorio) — contra la base sembrada por `test:e2e:prepare`.
2. **`Mobile Chrome`** (Pixel 5) — tras **re-sembrar** con `test:e2e:prepare` de nuevo y lanzar una invocación Playwright separada.
3. **`Mobile Safari`** (WebKit) — tras re-sembrar otra vez y **acotada** a `e2e/mobile-layout.spec.ts` y `e2e/responsive-wishlist.spec.ts`; la instalación de WebKit y su corrida llevan `if: always()` (la subida de artefactos usa `if: failure()`), así que la señal iOS no se pierde aunque Mobile Chrome se haya puesto en rojo.

Por qué así:
- **Re-siembra por proyecto (defecto abierto E-10):** la suite no es auto-limpiante y deja grupos de prueba en la base. Dos proyectos sobre la misma siembra equivalen a correr la suite dos veces contra un solo fixture, con riesgo de contaminación cruzada. Re-sembrar antes de Mobile Chrome le da un fixture limpio.
- **Mobile Chrome usa el motor Chromium** ya instalado con `playwright install --with-deps chromium`; no requiere instalación adicional.
- **WebKit/Mobile Safari están en CI de forma acotada:** es el único motor distinto de Chromium que corre en CI y la única aproximación a iOS Safari, así que el job instala WebKit (siempre, con `if: always()`) y Mobile Safari corre únicamente los dos specs móviles; el resto de la suite WebKit queda fuera por coste.
- **Firefox queda fuera de CI** deliberadamente por coste: exigiría una descarga de navegador nueva en el runner (`playwright install firefox`), alargando el job, y Chromium ya cubre el motor Blink. Se puede correr localmente con `pnpm exec playwright test --project=firefox`.

Si CI falla, se suben como artefactos `playwright-report-chromium` / `playwright-report-mobile-chrome` / `playwright-report-mobile-safari` con `playwright-report/` (reporte HTML) y `test-results/` (capturas y trazas de fallo).

### Alta de usuario nuevo (prueba manual)

El alta solo se ve una vez: la puerta del login (`app/(auth)/login/index.tsx`) manda a
`/profile/setup` únicamente mientras `profiles.display_name` esté vacío, y guardar el
perfil cierra esa puerta para siempre. Para repetir el recorrido completo — login, alta,
primer grupo, primer deseo — `pnpm run user:new` deja `nuevo@test.com` / `NuevoTest123!`
recién creado, con el correo confirmado y sin nombre; volver a ejecutarlo devuelve el
usuario a ese mismo punto borrando sus datos anteriores. Detalle en
`scripts/README.md`.

## ♿ Checklist de Accesibilidad (antes de publicar)

- **Teclado (web)**: puedes navegar por toda la UI con Tab/Shift+Tab y activar con Enter/Espacio.
- **Foco visible**: el elemento enfocado se distingue claramente (especialmente en inputs y botones).
- **Modales/overlays**:
  - Al abrir, el foco cae dentro del modal.
  - Con `Escape` se cierra (web).
  - Al cerrar, el foco vuelve al elemento que lo abrió.
- **Mensajes dinámicos**: errores/éxitos (login/registro) se anuncian sin tener que “buscar” el texto.
- **Zoom 200%**: el contenido sigue siendo usable sin solaparse.
- **Idioma**: el documento web está en español (`lang="es"` en `app/+html.tsx`; `ensureWebHead` lo reafirma en runtime como red de seguridad).

### Implementación en código (referencia rápida)

- **Foco visible (web):** reglas `:focus-visible` en `app/global.css` (dentro de `@layer base`).
- **Saltar al contenido (solo web):** `components/ResponsiveLayout.tsx` — `Pressable` con clase `skip-to-main`; región principal `ScrollView` con `nativeID="muro-main-content"`; `scroll-margin-top` en `app/global.css` para cabecera fija.
- **Navegación principal:** escritorio usa `role="tablist"` / `role="tab"` (web); móvil: pestañas inferiores con `importantForAccessibility="no-hide-descendants"` en el contenido decorativo para no duplicar el nombre con el emoji.
- **Diálogos web (`createPortal`):** `ConfirmModal` — `role="dialog"`, `aria-modal`, título vinculado, `Escape`, foco inicial y restauración; `NotificationItem` es `<button type="button">` con `aria-label` descriptivo. (Los tres modales del Amigo Invisible — `SecretSantaModal`, `RevealModal`, `UserProfileModal` — se **borraron** el 2026-10-06 junto con `lib/draw-utils.ts`: nunca estuvieron enlazados, así que no había UI que los montara.)
- **`PrimaryButton`:** si no pasas `accessibilityLabel` y `children` es un string, se usa como etiqueta accesible.

### Limitaciones conocidas

- **`GroupCard`:** la tarjeta entera es un `Pressable` que contiene otros controles (compartir, menú, filas de miembros). Es un patrón de “interactivo anidado” imperfecto para algunos lectores de pantalla; los controles internos siguen siendo alcanzables por teclado en web.
- **Focus trap completo** (ciclo de tab solo dentro del modal) no está implementado en todos los diálogos; sí hay Escape y retorno de foco básico.

### Mocks Globales
Si necesitas añadir mocks globales para nuevos módulos de terceros, edita `vitest.setup.ts`.

## ⚡ Estándares de Rendimiento

Para mantener la aplicación rápida y fluida:

1. **Peticiones en Paralelo**: Usa `Promise.all` para peticiones de Supabase en el mismo nivel lógico.
2. **Memoización**: Usa `React.memo` para componentes de lista pesados (ej. `GroupCard`).
3. **Joins vs consultas separadas**: Un `select` anidado tipo `group_members(..., profiles(...))` puede fallar o devolver vacío con PostgREST/RLS. Para la **lista de grupos** se replica el patrón de detalle: filas en `group_members` y luego `profiles` con `.in('id', userIds)`. Ver `components/GroupsTab.tsx` (aprox. 56–100 y 106–132) y `app/groups/[id]/index.tsx` (aprox. 49–73).
4. **Ternary Rendering**: Usa operadores ternarios `{cond ? <A /> : null}` en lugar de `&&` para evitar errores de renderizado en React Native Web/PWA.

## 🏗️ Arquitectura

- **Routing**: [Expo Router](https://expo.github.io/router) (File-based routing).
- **Layout**: `ResponsiveLayout.tsx` maneja la adaptación entre Desktop y Mobile.
- **Estilos**: NativeWind (Tailwind CSS para React Native).

### Grupos: contador de participantes en lista

- `GroupCard` muestra el total con `totalMemberCount` cuando existe; si no, cae en `members.length` (`components/GroupCard.tsx`). Desde T6a esta tarjeta sólo la pinta el grupo de ejemplo del tour; la lista real de grupos es `components/people/GroupRow.tsx`, y su cuenta («6 personas · administras tú») sale de `GroupRow.memberCount` en `lib/people/load.ts`.
- `members` en la tarjeta **excluye al usuario actual** (solo vista previa de “otros”); el total real siempre viene de contar las filas de `group_members` por grupo, que es lo que hacen `GroupCard` (`totalMemberCount`) y `GroupRow` (`memberCount`).

---
*Muro de Deseos - Hecho con ❤️ para organizar tus regalos.*

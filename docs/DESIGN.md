# Design System Document

> **El sistema visual vigente es `design/rediseno-muro/sistema-nuevo.md`** (rediseño «Personas primero»,
> en curso en la rama `feat/rediseno`): paleta canónica de 32 tokens, tipografía única **Nunito** y
> botón primario **teja plano**. Este documento describe la dirección anterior («The Digital Keepsake»)
> y se conserva por su historia y su método de auditoría; las secciones 2 y 3 ya llevan los valores
> nuevos, y el resto se reescribe a medida que cada tramo del rediseño aterriza.

## 1. Overview & Creative North Star: "The Digital Keepsake"
This design system moves away from the clinical, rigid grids of traditional social apps to embrace a philosophy of **The Digital Keepsake**. The goal is to make every "Wish" feel like a tangible, precious object pinned to a curated gallery.

We achieve a high-end editorial feel by leaning into **intentional asymmetry** and **tonal depth**. Instead of boxing content into strict rectangles, we use varied card heights and overlapping elements to create a rhythmic, organic flow. The experience should feel like flipping through a premium heavy-stock magazine—tactile, airy, and deeply personal.

---

## 2. Colors: Tonal Radiance
The palette is rooted in a warm, "pantry-chic" aesthetic: cream and sand neutrals with a **teja** primary accent. La tabla de tokens, usos y ratios verificados está en `design/rediseno-muro/sistema-nuevo.md` §1 (`tailwind.config.cjs` y `app/global.css` son la implementación); aquí queda el resumen.

### Color Tokens (Material Convention)
* **Primary (The Accent):** `--primary` `#B93D12` (teja; blanco encima 5,62:1). Hover y anillo de foco `--primary-dark` `#8F2E0C`.
* **Surface (The Canvas):** `--bg` `#FFF8F1` (crema) para el lienzo; `--surface` `#FFFFFF` para tarjetas, campos, hojas y barras.
* **Sectioning / Sand:** `--sand` `#FBEBDC` y `--sand-2` `#F6EBE2` (sección, etiqueta de grupo, pista del interruptor, control deshabilitado); tinta sobre arena `--sand-ink` `#7A4A2A` (6,34:1).
* **Ink:** `--ink` `#2B1A12` (texto e icono, 15,84:1 sobre el lienzo) y `--ink-2` `#5C4033` (secundario, metadatos y placeholders, 8,92:1).
* **Success (The Calm):** `--accent` `#2F6F4E` con `--accent-soft` `#E1F0E7` y `--accent-ink` `#1F4A33` (8,54:1).
* **Danger:** `--danger` `#B42318`, `--danger-dark` `#7A1A12`, `--danger-soft` `#FDECEA`.
* Los antiguos `priority-high|medium|low`, `price`, `success`, `reserved`, `role-badge` y `accent-warm|cool` siguen existiendo como nombre, ya reasignados a esos papeles; la prioridad pasa a corazones + texto en el rediseño y deja de tener color propio.

### The "No-Line" Rule
**Invertida por el rediseño.** El sistema nuevo **sí** usa contornos y el motivo está escrito en `sistema-nuevo.md` §11: para todas las edades, un contorno visible define mejor dónde se pulsa que una sombra tenue. Tres grosores, un papel cada uno: `--border` `#F0DFD2` (separador de 1 px), `--border-strong` `#E3C8B6` (1,5 px de filas y chips) y `--border-control` `#B67A50` (2 px de **todo control**, 3,57:1: es el cambio de contraste más visible del rediseño, S5).

### Surface Hierarchy & Nesting
Sigue siendo una pila de capas, con los valores nuevos:
1. **Base:** `surface` (#FFF8F1, el lienzo; `--bg`)
2. **Sectioning:** `surface-container-low` (#FBEBDC, `--sand`)
3. **Floating Cards:** `surface-container-lowest` (#FFFFFF, `--surface`)
4. **Interactive Overlays:** `surface-bright` (#FFF8F1) y `surface-sunken` (#FFFCF8, filas leídas y Recibidos)
5. **Fields (inputs):** `surface-container-highest` (#FFFFFF) — el campo deja de ser el malva `#ecd8e0`: es blanco con contorno de 2 px `--border-control` (`sistema-nuevo.md` §10.12).

### The "Glass & Gradient" Rule
**Retirada.** Todas las superficies son **opacas** y el desenfoque queda fuera: baja el contraste del texto y cuesta en móviles modestos. La única transparencia permitida es `rgba(255,248,241,.97)` en la barra de pestañas (`sistema-nuevo.md` §5, §11).
* **Signature Texture:** el botón primario es **teja plano** `--primary` (#B93D12) con texto blanco 5,62:1 constante y sombra cálida `--sh-cta`; **no** hay degradado `primary → primary-container`. El degradado restaba legibilidad al texto blanco en su tramo claro (`sistema-nuevo.md` §10.1, §11).

---

## 3. Typography: Editorial Clarity
**Una sola familia: Nunito** (redondeada, de contraformas abiertas, pesos 200–1000), sustituye a la pareja Plus Jakarta Sans + Be Vietnam Pro (`sistema-nuevo.md` §2, S6).

* **Una familia, tres pesos:** 600 cuerpo y controles (`--weight-body`), 700 botones y etiquetas (`--weight-label`), 800 títulos (`--weight-title`). En React Native el peso va **en el nombre de la familia** (`font-sans`/`font-sans-semibold` → `Nunito_600SemiBold`, `font-sans-bold`/`font-display` → `Nunito_700Bold`, `font-display-extrabold` → `Nunito_800ExtraBold`), no en una clase de peso: el runtime no sintetiza pesos.
* **Escala:** 11 pasos, de 13 a 30 px, con cuerpo base **17 px**; ningún texto por debajo de 13 px y sin cursivas (`sistema-nuevo.md` §2.1). Las maquetas se dibujaron con fuentes del sistema a esos mismos tamaños, así que el cambio de familia no altera la composición.

**Escala en uso:** `text-xs` (12 px) es el suelo que vigila `__tests__/typography-floor.test.ts`; por encima, se usa la escala canónica y no valores sueltos. El peso, como se ha dicho, va en el nombre de la familia.

**Hierarchy Note:** Always lead with high contrast. A `display-md` headline should be followed by a `body-md` description with significant breathing room (using `spacing-6`) to ensure the layout feels "designed" rather than "populated."

---

## 4. Elevation & Depth: Tonal Layering
Traditional drop shadows are often messy. This system uses **Ambient Light Physics**.

* **The Layering Principle:** Depth is achieved by stacking. A `surface-container-lowest` card placed on a `surface-container-low` background creates a natural lift.
* **Ambient Shadows:** When a float is required (e.g., a "Post a Wish" FAB), the shadow is tinted with the ink, never pure black: `0 2px 8px rgba(43,26,18,.05)` (`--sh-1`) para una tarjeta en reposo, y los tokens `--sh-cta`, `--sh-sheet`, `--sh-toast`, `--sh-dialog` para cada elevación (`sistema-nuevo.md` §5).
* **The "Ghost Border" Fallback:** ya no es un fallback: el contorno es parte del sistema (ver §2). `--border` / `--border-strong` son decorativos (1,30:1 y 1,59:1) y **nunca** contorno de un control; para eso está `--border-control` `#B67A50` (3,57:1, WCAG 3:1).
* **Glassmorphism:** **retirado**. Todas las superficies son opacas; la única transparencia permitida es `rgba(255,248,241,.97)` en la barra de pestañas (`sistema-nuevo.md` §5, §11).

---

## 5. Components

### Acceso (T2b · artboard 11)

- **Una sola contraseña con «Mostrar»**: `components/ui/PasswordInput.tsx` acepta `toggleMode="text"` (48 px dentro del
  campo de 56). El alta conserva el ojo (`toggleMode` por defecto). Se retiraron el campo de repetición y la validación de
  coincidencia en `app/(auth)/reset-password`; el mínimo sigue en 8 caracteres (`lib/password.ts`).
- **Recuperar la contraseña es una pantalla propia** (`/forgot-password`) y su confirmación otra (`/recovery-sent`, con el
  correo en un chip). La respuesta es la misma exista o no la cuenta, y el 429 («Se pidieron demasiados enlaces seguidos»)
  deja «Enviar enlace» y «Enviar otra vez» sin efecto.
- **Nueva contraseña** (`/reset-password`) confirma en «Contraseña cambiada» («Ir a mi lista» / «Cerrar sesión») en vez de
  saltar a la lista; el enlace caducado tiene su propio estado con «Pedir un enlace nuevo».
- **Errores junto al campo, nunca con prefijo «Error:»**: «Escribe tu correo electrónico», «Escribe tu contraseña», «Por
  favor, introduce un correo electrónico válido» y «Correo electrónico o contraseña incorrectos» + explicación. Nada de lo
  escrito se borra y el foco va al primer campo que falla. La conexión caída tiene su aviso «Sin conexión».
- **Piezas compartidas** en `components/auth/` (marco, marca, campo con error y ayuda, aviso, botón con anillo de carga y
  enlaces) construidas con los tokens de `sistema-nuevo.md`; `email-input` / `password-input` / `login-button` /
  `register-link` / `forgot-password-link` / `new-password-input` / `save-password-button` se conservan, y el correo de la
  recuperación es `forgot-email-input`.

### Buttons
* **Primary:** fondo `--primary` **teja plano** (#B93D12), `full` roundedness, texto blanco 17 px/700 en `on-primary`, sombra `--sh-cta`. Sin degradado (`sistema-nuevo.md` §10.1).
* **Secondary:** `surface` + contorno `--border-strong` y texto `--ink`; al pasar, `--hover-control` (§10.2).
* **Tertiary:** estilo texto: sin fondo, `primary-dark` subrayado; hover `--primary-soft` (§10.4).

### Wish Cards
* **Rule:** Forbid divider lines.
* **Style:** Use `surface-container-lowest` (#ffffff) with a `DEFAULT` (0.5rem/8px) or `md` (0.75rem/12px) corner radius.
* **Layout:** Use vertical white space (`spacing-4`) to separate the "Wisher's Name" from the "Wish Body."

### Input Fields
* **Style:** campo `surface` (#FFFFFF) de 56 px de alto, radio `--r-sm` y contorno **2 px** `--border-control` (#B67A50); placeholder `--ink-2` (8,92:1). Deshabilitado: `--sand-2` + `--ink-2` (`sistema-nuevo.md` §10.12).
* **Focus State:** anillo de 3 px `--primary-dark` con 3 px de separación (`:focus-visible` de `app/global.css`); el error suma contorno `--danger` y fondo `--danger-soft`.

### Navigation (The Floating Dock)
* **Style:** A centered, floating pill using Glassmorphism. `surface` at 80% opacity, `xl` corner radius, and a soft ambient shadow. Icons should be `outlined` with a `2px` stroke weight.

### Estados globales (T2a, artboard 12)
Una pieza por patrón; cambian el color y el texto, nunca la forma (`design/rediseno-muro/12-estados-globales.html`).
* **Arranque (`components/BootScreen.tsx`)**: nombre, qué es la app y «Preparando tu muro. La primera vez suele tardar unos segundos.», con un `role="status"` que anuncia el arranque. Sustituye al fondo liso mientras cargan las fuentes y al «Cargando...» de la portada. Su texto lleva la pila del sistema de respaldo: existe justo mientras Nunito carga.
* **Esqueleto (`components/ui/Skeleton.tsx`)**: `Skeleton`, `SkeletonRow` y `SkeletonCard` con las formas del artboard (línea 15, avatar 48, tile 56, pastilla 28, hero 186). Color del token `border` y `animate-pulse`; es **decorativo** (`aria-hidden`) y el «cargando» lo anuncia la pantalla una vez. En T2a no se conecta a ninguna pestaña (S9).
* **Sin conexión (`components/OfflineBanner.tsx` + `lib/use-online.ts`)**: banda con `role="alert"`, icono, título «Sin conexión», detalle honesto y «Reintentar». Montada una vez en `app/_layout.tsx`, en el flujo de la columna (empuja, no tapa). Sin conexión no se promete nada guardado (S8): el detalle habla sólo de la conexión. En nativo el hook es inerte (siempre «en línea»).
* **Error y 404 (`components/AppErrorBoundary.tsx`, `app/+not-found.tsx`)**: «Algo ha ido mal» dice que lo guardado sigue guardado y ofrece «Reintentar» + «Recargar la página»; la 404 dice qué pasa, ofrece «Ir a Inicio» y «Abrir Mi lista» (`/?tab=wishlist`) y explica lo de los enlaces de invitación.
* **Brindis (`components/Toast.tsx`)**: burbuja de tinta (`bg-ink`, `--on-ink`), acción única («Deshacer»/«Reintentar») que **sustituye** a la ×, dos líneas en móvil cuando hay acción y **el de error no se va solo**. Sin acción se cierra a los 3 s; con acción, a los 10 s (propuesta de §13). La API es la misma para los cuatro llamadores actuales.
* **Hoja y ventana (`components/ConfirmModal.tsx`)**: hoja inferior con asa y velo al 52 % en móvil; ventana centrada de 520 px y velo al 30 % en escritorio. Primero «Cancelar», después la acción; destructiva en `--danger`. La copy la sigue decidiendo cada pantalla (S9).
* **Novedades (`components/WhatsNewModal.tsx`)**: cabecera sobre `--primary-soft` con destello en tile blanco, píldora `v<release>`, subtítulo «Lo que ha cambiado desde la última vez que entraste.» y etiqueta «En esta versión». El enlace al historial llega en T8. Desde T3a se puede **abrir a mano** (`openWhatsNew()`): la fila «Novedades» del perfil lo pide cuando el usuario quiere, aunque esa entrada ya se hubiera visto.

### Perfil (T3a/T3b, artboard 10)
El perfil deja de ser un formulario largo: es un **índice** que dice quién eres y a qué apartado entrar (`design/rediseno-muro/10-perfil.html`, P3).
* **Índice (`components/ProfileTab.tsx` + `components/profile/`)**: «Perfil» / «Elige qué quieres cambiar.», tarjeta «Tú» (dibujo de 72 px con lápiz, nombre, «Cumple el 14 de marzo», «Santo el 13 de diciembre» y el correo de la cuenta, que se lee de la sesión con `supabase.auth.getUser()`), pista «Toca tu dibujo si quieres cambiarlo.» y tres bloques: «Edita tu perfil» (filas a `/profile/datos` y `/profile/tallas`, T3b), «Tu cuenta» y «La app». `tab-perfil`, `?tab=profile` y la etiqueta «Mi perfil» del dock no cambian.
* **Las filas dicen lo que hay** (`lib/profile/summary.ts`): «Lucía · 14 de marzo · santo 13 dic» y «Camiseta L · Pantalón 42 · Calzado 39»; si falta, «Sin fechas» / «Sin tallas», y la fila sigue llevando a su pantalla.
* **Fechas** (`lib/profile/dates.ts`): «14 de marzo» y «13 dic», sin año, leídas de la cadena `YYYY-MM-DD` (nunca con `new Date`, que desplaza el día según el huso). El santo se guardará con el año fijo `2000` (bisiesto: admite el 29 de febrero) y sólo se muestra día y mes (S11).
* **Dibujo (`components/profile/AvatarSheet.tsx`)**: hoja con los doce emoji del artboard y su marca de elegido, «Se guarda al elegir.» y «Listo, ya está elegido». Guarda al tocar, **sólo** `avatar_url` de la fila propia, y si la escritura falla se vuelve al dibujo anterior y un brindis de error lo dice. Un emoji guardado que no esté entre los doce se sigue viendo (S11).
* **Cerrar sesión**: `ConfirmModal` con «¿Cerrar sesión?», el correo real de la cuenta, la nota «No se borra nada…», «Seguir dentro» / «Sí, cerrar sesión»; y sólo el confirmar llama a `lib/sign-out` (S11).
* **La app**: «Novedades» abre el modal a mano y «Ver el tour otra vez» relanza el tour de la sesión sin tocar `tour_completed_at` (la marca sigue diciendo que ya se vio). S10: **no** hay fila «Instalar la app» ni sugerencia de santo por el nombre.
* **Carga**: el esqueleto de T2a (`components/profile/ProfileSkeleton.tsx`) con la forma del índice y un solo `role="status"` que anuncia «Cargando tu perfil».
* **Los apartados (T3b): dos pantallas propias y el panel del escritorio.** `app/profile/datos/index.tsx` («Tus datos y fechas») y `app/profile/tallas/index.tsx` («Tallas y gustos») empiezan por «‹ Perfil», llevan su título y subtítulo y terminan en la barra fija con «Se guarda solo este apartado.» y «Guardar cambios». El formulario vive en `ProfileDatosSection` / `ProfileTallasSection`, que son **la misma pieza** en la ruta y en el panel derecho del índice: la forma cambia (`ProfileSectionScreen` / `ProfileSectionPanel`), los campos no.
* **Sólo sus columnas** (`lib/profile/section-save.ts`): «Tus datos y fechas» escribe `display_name`, `birth_date` y `name_day`; «Tallas y gustos», `shirt_size`, `pants_size`, `shoe_size`, `favorite_color` y `favorite_brands`. Se hace el diff contra la fila leída y **no se escriben las que no cambian**; sin ningún cambio no hay `update` y la pantalla lo anuncia igual.
* **Fechas con año y santo sin año (S10/S11)**: el cumpleaños lleva día, mes y año y se escribe `AAAA-MM-DD`; el santo lleva día y mes y se escribe `2000-MM-DD` (año bisiesto fijo, así el 29 de febrero es válido). Los dos se siguen leyendo sin año para mostrarlos. No hay sugerencia de santo por el nombre (S10).
* **Tallas con «Otra…» (`lib/profile/sizes.ts`)**: Camiseta XS…XXL, Pantalón 36…48 de dos en dos y Calzado 36…46, más «Otra…» que descubre un campo de texto. Una talla guardada fuera de la lista («42 larga») se enseña como «Otra…» con su texto y se conserva al guardar otras columnas. La pista dice «Elige la talla de la lista, sin escribir:» y la nota recuerda que estas tallas también se piden al añadir un deseo de ropa o calzado.
* **Estados del guardado**: nombre de menos de 3 letras → error en línea «Escribe al menos 3 letras: es el nombre que verán tus grupos.», barra «Corrige tu nombre para poder guardar.» y botón deshabilitado; fallo → aviso rojo «No se ha podido guardar. Lo que has escrito sigue aquí.» con los valores intactos; sin conexión (`components/auth/errors.ts`) → barra «Sin conexión. Puedes reintentarlo sin volver a escribirlo.» y «Reintentar»; guardado → aviso verde «Cambios guardados» y barra «La fila del índice ya lo dice.».
* **El índice dice lo nuevo**: al volver de un apartado, el índice vuelve a leer la fila con `useFocusEffect`; en el panel de escritorio, que no navega, el apartado avisa con `onSaved` y las filas se actualizan en el acto.
* **Escritorio** (umbral > 768, `lib/use-is-desktop.ts`): índice en una columna de 352 px y, a la derecha, el apartado elegido con miga «Edita tu perfil · apartado 1 de 2» / «2 de 2», píldora «Cambios guardados», «Guardar cambios» en línea y la tarjeta «El otro apartado». Las filas del raíl **seleccionan** el apartado (`aria-current="page"`) en vez de navegar; en móvil navegan a su ruta.

### Marco de la app en escritorio (T4a, artboard 05)
* **El contenido va centrado y acotado (`components/ResponsiveLayout.tsx`)**: en escritorio el bloque de la pestaña activa ocupa hasta **1 280 px de caja con 40 px de aire a cada lado — 1 200 px de contenido**, el ancho del marco de escritorio de los artboards (`.ml-dt-main{width:1200px}` en `05-mi-lista.html`; 1 180 px en `.pr-dmain` de `10-perfil.html`) y el que ya suponía el perfil (índice de 352 px + apartado). Por debajo de ese ancho ocupa todo lo que hay, y en móvil no cambia nada. Antes llevaba `self-stretch`, que gana a la alineación del `ScrollView` (`alignItems: center`): el bloque quedaba pegado al borde izquierdo con la mitad derecha vacía en un monitor grande, y su tope de 1 024 px era más estrecho que el marco del artboard (y que el `max-w-[1180px]` del perfil, que por eso no llegaba a aplicarse). Es del **marco**, no de una pestaña: Mi lista, Personas, el perfil y las sub-rutas (ficha de grupo, lista de otra persona) usan el mismo ancho.
* Lo que mide el guardián: `e2e/responsive-wishlist.spec.ts` comprueba a 2 560 px que el bloque está centrado (huecos iguales a los dos lados) y que no pasa de 1 280 px, y a 1 280 px que Mi lista sigue con dos columnas y su barra lateral de 320 px.

### Mi lista (T4a, artboard 05)
La pestaña propia deja de ser un mosaico de tarjetas de tres columnas con pastillas de orden: es una lista con lo justo para pedir y para corregir lo pedido (`design/rediseno-muro/05-mi-lista.html`, S12/S13).
* **Cabecera (`components/WishListTab.tsx`)**: «Mi lista» y el subtítulo que cuenta y dice quién la ve (`lib/wishlist/my-list.ts`: «5 deseos · los ven Familia Martín y Amigos de la Uni»). La acción principal es **«Añadir un deseo»** (`PrimaryButton` con «+»): ancho completo y con la pista «Pega el enlace de la tienda o escríbelo tú» debajo en móvil; a la derecha del título en escritorio. Sigue llevando a `/wishlist/add` y conserva el objetivo del tour `deseos-agregar`.
* **Aviso de sorpresa**: banda `--accent-soft` con icono `--accent` y texto `--accent-ink`, «Tus regalos son sorpresa: no verás quién ha reservado qué.». La lista **no** reserva y **no** insinúa quién ha reservado qué.
* **Orden**: un selector (`components/profile/ProfileSelect.tsx`, la misma pieza del perfil) con «Más ilusión primero» por defecto, «Más recientes primero» y «Precio, de menor a mayor». Sólo aparece cuando hay deseos y el orden vive en `lib/wishlist/my-list.ts` (`sortMyWishes`), no en la pantalla.
* **Tarjeta (`components/wishlist/MyWishCard.tsx`)**: banda superior con un icono (la foto del producto no se pinta al listar: se ve en el detalle y en el formulario, S14), el precio y —desde T9— la categoría; título con el botón redondo de la tienda (48 px, nombre accesible «Abrir en la tienda (dominio): deseo»); la ilusión con **corazones y palabras** («Un detalle / Me gustaría / Me hace mucha ilusión»), nunca sólo con color; la nota en su bloque; el ojo (`Solo lo ve …`) sólo cuando el deseo no lo ven todos los grupos; y «Editar» / «Ya lo tengo». Es una pieza **aparte** de `components/WishlistCard.tsx`, que sigue siendo la tarjeta de los deseos de otras personas (listas de grupo: T6).
* **«Ya lo tengo» (S12)**: igual que antes, borra con confirmación; la confirmación dice qué se borra —«¿Borrar «X» para siempre?»—, que se quitará de tu lista y que no se puede deshacer. El botón de borrar del formulario usa la misma confirmación (T4b afina su copy).
* **Escritorio** (umbral > 768): la lista a la izquierda en **una columna en móvil y dos en escritorio**, con filas iguales (`auto-rows-fr`), y a la derecha una barra de 320 px con «Quién ve tu lista» (los grupos, con su emoji y su nombre; sin recuentos que la consulta no traiga) y «Tus tallas y gustos» (`components/wishlist/MyListSidebar.tsx`: una sola lectura de `profiles` con `shirt_size`, `pants_size`, `shoe_size` y `favorite_color`; si no hay ninguna, «Aún no has puesto tus tallas») con el enlace «Editar en tu perfil» a `/profile/tallas`.
* **Vacío**: tarjeta con el tile del regalo, «Tu lista está vacía» y «Apunta lo primero que te gustaría recibir: así tu familia acertará.». **Sin** un segundo botón de añadir: la acción principal de la pantalla es la de la cabecera.
* **Carga**: el esqueleto de T2a (`components/wishlist/MyListSkeleton.tsx`), con la forma de la cabecera y las tarjetas y un único `role="status"` que anuncia «Cargando tu lista». Sustituye a la rueda con «Cargando deseos…».
* `?tab=wishlist` y los objetivos del tour (`deseos-lista`, `deseos-agregar`, `tour-demo-wishes`) siguen funcionando (S7). Los datos del tour se pintan con la tarjeta **de sólo lectura** (sin «Editar» ni «Ya lo tengo») y sin barra lateral, porque preguntarían por una cuenta que no existe.

### El formulario del deseo (T4b, artboard 06)
Añadir y editar son **el mismo formulario en el mismo orden** (`components/wishlist/WishForm.tsx`); sólo cambian tres textos: el título («Nuevo deseo» / «Editar deseo»), el botón de la barra («Guardar deseo» / «Guardar cambios») y la acción de borrar, que sólo existe al editar. La pantalla (`components/WishListTab.tsx`) se queda con el estado, el guardado, el borrado y los flujos de borrador (compartir y `/wishlist/add`), y el formulario es una pieza presentacional.
* **Móvil**: pantalla completa con «‹ Atrás» y el título arriba, los campos en una columna y una **barra fija** abajo con la acción principal (`testID` `wish-form-bar`), que no se mueve al recorrer el formulario y suma el hueco del teclado en web (`lib/use-keyboard-inset.ts`); el hueco final del formulario crece lo mismo, para que la barra no tape los últimos campos con el teclado abierto.
* **Escritorio**: ventana centrada sobre «Mi lista» (velo `--ink` al 40 %, `shadow-sh-dialog`), con la × de cerrar en la cabecera, el formulario a la izquierda y, a la derecha, la **vista previa** de la tarjeta real (`MyWishCard`) con lo que se está escribiendo —la línea del ojo incluida cuando sólo lo ven algunos grupos— y el pie «Cancelar» + «Guardar deseo / Guardar cambios».
* **Campos, en el orden del artboard**: «¿Qué te gustaría?» · Precio (opcional) + Moneda (`ProfileSelect` con el mismo juego de monedas de siempre; «Sin moneda» guarda `NULL`, EUR es el valor por defecto de un deseo nuevo, y la moneda elegida se guarda haya precio o no: editar sin precio no la borra) · «¿Cuánta ilusión te hace?» con tres tarjetas de radio («Un detalle / Me gustaría / Me hace mucha ilusión») sobre `priority` · Nota (opcional) · «¿Quién puede verlo?» · «Enlaces de la tienda» · «Foto del producto».
* **«Quién puede verlo» en todas las plataformas (S12)**: radios «Todos mis grupos» / «Solo algunos grupos»; la segunda lista cada grupo diciendo «Lo verá» o «No lo verá». Se sigue guardando en `excluded_group_ids` (un grupo nuevo ve el deseo salvo que se le excluya) y «Todos mis grupos» guarda la lista vacía. La categoría no está aquí: entra en T9.
* **Varios enlaces (S13)**: filas con el dominio, la URL editable y «Quitar», más «Añadir otra tienda»; el máximo son cinco y al guardar se normalizan, se quitan los repetidos y se recortan (`lib/wishlist/wish-form.ts`, `wishFormLinksForSave`). La tarjeta sólo pinta un icono, y la vista previa del escritorio lo dice con palabras cuando hay dos o más; cuenta los que se van a guardar, no las filas escritas.
* **Foto del producto (S14, fuera del artboard 06)**: el bloque va después de «Enlaces de la tienda» (`components/wishlist/WishPhotoField.tsx`). Muestra la vista previa de `image_url` con «Cambiar» y «Quitar», ofrece «Añadir foto» cuando no hay ninguna y un campo «Enlace de la foto (opcional)» que es el mismo dato. Se adjunta por enlace o desde la galería —en web, `<input type="file">` oculto y el selector del navegador— y la subida va al bucket `wishlist-images` con `lib/wish-image-upload.ts` (`wishlist-images/<usuario>/<marca>-<azar>.<ext>`), con los brindis «Imagen añadida» / «No se pudo subir la imagen.» (y «Necesitamos permiso para acceder a la galería.» si se niega el permiso). Lo que el bloque enseña es lo que se guarda: «Quitar» deja `image_url` vacía y no tocarla conserva la que había; la extracción del enlace la sigue rellenando. Mientras sube, guardar está deshabilitado. Las acciones del bloque son secundarias (contorno, 48 px): la única acción principal del formulario es la barra. Las **listas** no la pintan —`MyWishCard` usa el icono, y por eso la vista previa de escritorio lo enseña también—; el detalle del deseo sí.
* **«Borrar este deseo»**, sólo al editar, al final y separado por una línea: abre la misma confirmación de T4a («¿Borrar «X» para siempre?»). «Ya lo tengo» sigue en Mi lista, no aquí.
* **Aviso «Rellenado a partir de <dominio>»**: sólo al añadir y sólo si la app leyó el enlace (marca `read` del borrador, `prefilledDomain`); ni un enlace escrito a mano ni el título que trae un compartir lo encienden, y al editar no aparece.
* **Estados**: el precio ilegible se queda en línea («Escribe solo el número, por ejemplo 25,90.») sin enviar nada; `/wishlist/add` (pantalla 1, «Leyendo el enlace») cuenta la lectura con su tarjeta de estado y, si falla, «No pudimos leer esa página. Rellena los datos a mano: el enlace ya está guardado.» o «Has agotado las lecturas por ahora…», con «Rellenar a mano» y el enlace intacto. La ruta, el objetivo del tour `nuevo-deseo-form`, la cuota y el paso del borrador no cambian.
* **Regresión conservada**: cerrar con atrás y con el gesto (`useBackToClose`), no cerrar mientras se guarda, `notifyWishAdded` al insertar, los brindis «Deseo guardado» / «Deseo actualizado» y los errores, y la guarda de sesión del formulario que impide que una extracción tardía escriba en otro deseo.

### El detalle de un deseo ajeno, de lectura (T5a, artboard 08)
La forma no cambia (decisión del propietario en S16): **hoja** inferior en móvil y **diálogo de dos columnas** en escritorio sobre la lista, con el `?wish=` de los avisos y el atrás que cierra (`lib/use-back-to-close.ts`). Lo que cambia es lo que cuenta (`components/WishDetailModal.tsx` y sus piezas en `components/wishlist/`).
* **Cabecera de contexto**: el emoji del avatar, «De la lista de X» y qué fecha se acerca **con los días que faltan** —«Su santo, 3 de diciembre · faltan 7 días. Su cumpleaños, el 12.»—, calculados en `lib/wishlist/detail.ts` (`celebrationLine`, `daysUntilNextOccurrence`), que también dice «es hoy» y «falta 1 día».
* **La ficha**: banda alta con el **icono** y el precio (nunca la foto, S14/S16), el título (`wish-detail-title`), la ilusión con corazones y **palabras en tercera persona** («Le gustaría», «Le hace mucha ilusión»: `wishPriorityWords`), la nota **entera** —no recortada— y cada tienda en su fila con el **dominio entero y la URL** sin esquema (`WishDetailStores`, nombre accesible «Abrir en la tienda (amazon.es): …»).
* **La foto, dentro y ampliable (S16)**: la foto del producto (`image_url`) se pinta dentro de la ficha como botón («Ampliar la foto de …», 48 px) y abre la imagen a tamaño completo (`WishPhotoViewer`), que se cierra con su botón, con el gesto de atrás y con **Escape** en web. La foto es opcional: sin `image_url` no deja hueco. La miniatura va aparte de la banda a propósito: al listar manda el icono y dentro del deseo manda la foto.
* **«Para quién es»** (`WishDetailPersonCard`): nombre, los grupos que tenéis **en común** —la política RLS de `group_members` sólo deja leer los tuyos, así que no se inventa nada—, y sus tallas («Camiseta / Pantalón / Calzado»), con «No ha puesto sus tallas.» cuando no hay ninguna. **Sin parentesco**: el «Tu hermano» del artboard no entra (S16).
* **«Otros deseos de X»** (`WishDetailSiblings`): sale **siempre que la persona tenga otros deseos**, no sólo cuando al deseo abierto le falta el enlace o la nota; cada fila dice su título y su precio («Sin precio» si no lo tiene), y al pulsarla se abre ese deseo. La categoría de la fila llega con T9.
* **Sin enlace ni nota** (08 · P6): «Este deseo no tiene enlace ni nota: si te falta un dato, pregúntale a X.» en vez de dos bloques vacíos.
* **Escritorio**: la ficha a la izquierda con scroll propio y, a la derecha, la decisión, «Para quién es» y «Otros deseos de X». La decisión es una tarjeta con su encabezado («Este regalo está libre», con «Resérvalo y nadie más del grupo lo comprará.») y, dentro, el estado y la acción de reserva de T5b.

**El detalle de un deseo propio (T5c · 08 P5, D2).** En «Mi lista», tocar el deseo —fuera de sus botones— abre el mismo `WishDetailModal` con `isOwner`. No hay hueco para reservas: ni estado, ni gris, ni icono. En su lugar:

* El aviso de sorpresa con palabras: «Tus regalos son sorpresa: aquí no verás si alguien lo ha reservado, ni quién.» En el móvil sigue con «**Ni siquiera un hueco en blanco.**»; en escritorio, no.
* «¿Quién puede verlo?» con el ojo: quién lo ve («Solo lo ve Familia Martín», o «Lo ven …» cuando lo ven todos) y, aparte, quién no («Amigos de la Uni no lo ve.»). «Cambiar los grupos» abre el formulario del deseo, que es donde se eligen.
* «Editar» (en escritorio, «Editar deseo») y «Ya lo tengo», con la misma confirmación de borrado que la tarjeta. Cada acción cierra el detalle antes de abrir lo suyo.
* En escritorio la cabecera dice «De tu lista», la visibilidad y el aviso van a la columna derecha y las acciones, al pie del diálogo.

En la tarjeta, la zona que abre el detalle es el deseo y no la tarjeta entera: el botón de la tienda, «Editar» y «Ya lo tengo» quedan fuera de ella, para que no haya un botón dentro de otro.

### Reservar con palabras y confirmación (T5b, 08 · P2–P4)
El detalle decide una sola cosa —si ese regalo ya es tuyo o sigue libre— y la decide siempre con palabras (`components/WishDetailModal.tsx`, textos en `lib/wishlist/reservation.ts`). No hay hueco gris que interpretar, ni fecha de reserva (decisión del propietario en S16: no hay «Reservado el …» ni migración), ni nombre de quien reserva.
* **Libre**: barra **fija** al pie de la hoja en móvil (la nota y las tiendas crecen debajo, el botón no se mueve) con «Lo regalo yo» y el aviso «Solo tú verás «Lo regalas tú». El grupo solo verá que está reservado.». En escritorio, la misma decisión en la tarjeta de la columna derecha.
* **Tuyo**: aviso verde con check, «Lo regalas tú» y **«Dejar de reservarlo»** con el icono de deshacer, más «Si lo dejas libre, el deseo vuelve a estar disponible para el grupo.». Se deshace **sin** confirmación, como hasta ahora (S16).
* **De otra persona**: «Ya lo regala otra persona», «Si esa persona cambia de idea, volverá a quedar libre.» y el bloque «No puedes reservarlo · La app no dice quién lo ha reservado: así el regalo sigue siendo su sorpresa.». La frase es fija: la base sólo dice «es mía» o «no lo es», y de la consulta de estados nunca sale una autoría.
* **Estado desconocido** (la lectura de reservas falló): «No sabemos si está reservado» y «No hemos podido comprobar las reservas. Recarga la página para verlo con certeza.», sin botón: nunca se ofrece reservar a ciegas.
* **La confirmación (08 · P2)**: reservar abre la hoja «¿Lo regalas tú?» —título, la línea del deseo con su precio, «El resto del grupo lo verá como reservado…» y «Sí, lo regalo yo» / «Ahora no»— desde **los dos** disparadores, la barra del detalle y la tarjeta de la lista (S16). Es `components/wishlist/ReserveConfirmSheet.tsx`, una pieza aparte de `ConfirmModal`: comparte la forma (hoja en móvil con asa, diálogo de 520 px en escritorio, velo 52 %/30 %), pero no su API —lleva la línea del deseo— y se cierra con el gesto de atrás (`lib/use-back-to-close.ts`, apilando **encima** del detalle) y con Escape. En la hoja del móvil los dos botones van uno debajo del otro y ocupan la fila entera; en el diálogo de escritorio se ajustan a su texto y se alinean a la derecha, como los de `ConfirmModal` — con `w-full` dentro de la fila, «Ahora no» se salía de la caja y se montaba sobre «Sí, lo regalo yo» (R3-001). La hoja se cierra **siempre**, también con la reserva en vuelo: un «Ahora no», un atrás, un Escape o un toque en el velo la cierran aunque la inserción siga esperando, y cerrarla no cancela la petición, no la repite y no reabre la hoja — cuando la respuesta llega, la rejilla y el detalle cuentan el resultado real (R3-002). Lo único protegido es el botón de confirmar: no se puede pedir la reserva dos veces.
* **La carrera de dos reservas** (`23505`, la clave primaria de `wishlist_reservations.item_id`): la segunda inserción falla, y un `23505` **no siempre significa «otra persona»** —la reserva que choca puede ser la tuya, desde otra pestaña, otro dispositivo o una respuesta que se perdió—. Así que la pantalla vuelve a preguntar por el estado **de ese deseo** con el RPC de siempre (`get_wishlist_reservation_states`, nunca una consulta nueva a `wishlist_reservations` y nunca `reserver_id`) y aplica lo que dice: si la reserva es **mía**, el deseo queda **«Lo regalas tú»** con «Dejar de reservarlo» y el aviso «Ya lo tenías reservado.»; si es de otra persona —o si la relectura falla y no se puede afirmar nada— queda **«Ya lo regala otra persona»** con «Ese regalo ya lo regala otra persona.» (R3-003). En los dos casos la hoja se cierra —también si se volvió a abrir mientras llegaba la relectura (R4-001)— y no se reintenta: se pide una sola vez.
* **La tarjeta de la lista ajena** (`components/WishlistCard.tsx`) conserva sus palabras actuales —el rediseño de esas tarjetas es T6/T7— y sólo gana la confirmación: pulsar «Reservar» ya no escribe, abre la hoja. Sus `testID` (`wish-reserve-button`, `wish-cancel-reserve-button`) no cambian; en el detalle son `wish-detail-reserve-button` y `wish-detail-cancel-reserve-button`. El deseo **propio** sigue sin acciones ni estado de reserva.

### Personas | Grupos (T6a, artboard 07)
La pestaña de grupos deja de ser una rejilla y pasa a ser **una pestaña, dos vistas**: «Personas» y «Grupos», con un selector arriba y un buscador en cada una (`design/rediseno-muro/07-personas.html`, P1–P3, P8, P9, D1).
* **El selector recuerda la última vista en el dispositivo** (decisión del propietario, S17): abre en «Personas» la primera vez y, si dejaste «Grupos», al volver sigue en «Grupos». Se guarda en `localStorage` (`murodeseos.personas.lastView`, `lib/people/last-view.ts`), no en la cuenta: sería una columna y una migración para un detalle de interfaz. Lo guardado que no es una vista real no cuenta y un almacenamiento que falla (modo privado) deja la pestaña abriendo en «Personas», no rota. El valor se lee antes del primer pintado (instantánea de `useSyncExternalStore`), así que la vista no parpadea. La etiqueta de la pestaña pasa a «Personas» en el dock y en la tablist; **`?tab=groups` y `tab-grupos` siguen siendo los de siempre** (S7).
* **«Personas» lista a cada persona una vez y sin ti** (07 · clave 1, S17): las mismas personas están en varios grupos, así que la lista sale de juntar las pertenencias y cuenta en cuántos grupos está cada una. Cada fila lleva el nombre que ves (tu alias de persona, `user_aliases`, sigue mandando), el público detrás cuando el alias lo tapa («Carmen · solo la llamas así tú»), **los deseos que puedes ver** («3 deseos», «1 deseo», «Sin deseos todavía»; la RLS de `wishlist_items` decide el número, no el total de la otra persona) y la fecha que se acerca. Tocar la persona abre `/wishlist/[id]`, como hoy.
* **Los grupos son enlaces de verdad y nunca van dentro del enlace de la persona** (07 · clave 2 / comentario tvjmajj8): cada etiqueta de grupo abre la ficha de ese grupo, con nombre accesible «Abrir el grupo Familia Martín» y 44 px de alto (40 pintados + aire). La etiqueta vive en su propia fila, **fuera** del `Pressable` de la persona: un enlace dentro de otro no es HTML válido y el toque interior se come el exterior.
* **La fecha se dice como en el artboard** (`lib/people/personas.ts`): la más cercana de las dos que se llevan (santo y cumpleaños) y, cuando de verdad está cerca, con los días: «La próxima: su santo, el 3 de diciembre · faltan 7 días» («es hoy», «falta 1 día»). El umbral son **15 días**, la antelación por defecto de los avisos de la app (`group_reminder_settings.lead_days`), para que la lista no diga «la próxima» antes que el propio aviso; el resto del tiempo se lee el día del calendario, sin contarle 232 días a nadie: «Su santo, el 16 de julio», «Su cumpleaños, el 3 de febrero». Sin fechas: «Sin fechas todavía».
* **«Grupos» llama a cada grupo por su nombre público** (`groups.name`): el alias privado de grupo (`group_members.group_alias`) **ya no se lee ni se edita en ninguna parte de la interfaz** (S17); la columna sigue en la base, sin uso y sin migración. Cada fila dice cuántas personas sois y si administras tú («6 personas · administras tú») y **no** lleva la línea «entraste con un código», que no se guarda. La fila entera abre la ficha del grupo, y los controles de administración siguen fuera de ella, con los permisos de siempre: **«Compartir grupo» lo ve todo el mundo** —también quien sólo es miembro— y el **menú** («Cambiar nombre» sobre el nombre público, «Eliminar grupo») **sólo quien administra** ese grupo; a quien no lo administra no se le pinta ni el botón de opciones. La ficha del grupo es T7.
* **El menú abierto se pinta por encima de todo lo que viene después** (07 · P2), en cualquier fila y en las dos formas de la pestaña: al abrirlo sube la **capa de la lista** (la tarjeta «Tus grupos» en escritorio), no sólo la fila. En React Native Web cada `View` es su propio contexto de apilado (`position: relative` + `z-index: 0`), así que el `zIndex` de la fila se queda dentro de la lista y el bloque de acciones —otro hermano posterior— pintaba encima: en la última fila, el toque en «Cambiar nombre» aterrizaba en «Crear un grupo». El menú **se cierra solo**: un toque fuera y Escape (en web) lo cierran, y si la fila desaparece con él abierto avisa del cierre al desmontarse, para que la capa no se quede subida.
* **Cada vista tiene su buscador** y la búsqueda no se borra sola (07 · clave 4): el campo dice dónde busca («Buscar en tus personas» / «Buscar en tus grupos»), la línea de resultados cuenta («2 grupos para «mar»») y, si en la otra vista hay coincidencias, aparece la línea del salto con la misma palabra. El salto **aterriza en la palabra que anuncia**: la de la vista que estabas mirando, aunque la otra tuviera una búsqueda propia, porque anunciar «1 grupo coincide con «mar»» y caer en otro texto es llegar a una pantalla distinta de la prometida. Sin resultados se conserva el texto, se ofrece «Limpiar la búsqueda» y el salto a la otra vista con esa palabra; la pista recuerda que la búsqueda mira sólo en la vista abierta. Con cero coincidencias la línea de encima usa las palabras del artboard —**«Ningún resultado para «bici» en personas»** / «… en grupos»—, nunca «0 personas para «bici»»; y en escritorio también aparece, encima del vacío de la columna de personas.
* **Vacío sin callejón** (07 · P8): «Aquí verás a las personas de tus grupos», la explicación, los **tres pasos** (crea un grupo, comparte su código, cada uno apunta lo que quiere), «Crear un grupo» y «Unirme con un código» **una sola vez** (en móvil dentro del propio vacío, con los objetivos del tour; en escritorio en la tarjeta «Crear o unirme», nunca en los dos sitios a la vez) y la salida por «Mi lista». Sin resultados (07 · P9): «Nadie se llama así», «Limpiar la búsqueda», el salto a la otra vista y la misma pista. El caso que el 07 no dibuja —**tienes grupos pero nadie más dentro**— dice «Todavía no hay nadie más» y ofrece **invitar**, no unirse al grupo de otro: «Invitar a alguien», el verbo del artboard 04 (pantalla 1) y su nota 4 («no pregunta nada y abre directamente el enlace y el código»). Con un solo grupo se abre su código en la hoja de compartir; con varios, la vista «Grupos», donde cada fila lleva su «Compartir grupo» con el suyo; en escritorio no hay botón, porque esa columna ya está a la vista (D1).
* **Escritorio como D1, sin selector**: «Tus personas» a la izquierda (con su buscador en la cabecera) y «Tus grupos» + «Crear o unirme» a la derecha, las dos listas a la vez y cada una con su scroll. Las etiquetas de grupo de cada fila también son enlaces a la ficha. **No hay salto entre columnas** —las dos están a la vista— y la columna de grupos pinta **todos** los grupos: no tiene buscador, así que una búsqueda que nadie puede ver ni limpiar no puede dejarla filtrada. La tarjeta «Crear o unirme» lleva «Crear un grupo» y, debajo, el campo de código de D1 («¿Tienes un código?» + «Unirme con el código»), que es T6b.
* **Carga**: el esqueleto de T2a (`components/people/PersonasSkeleton.tsx`), con la forma de la pestaña (cabecera, selector, buscador y filas; dos columnas en escritorio) y un solo `role="status"` que anuncia «Cargando personas». Sustituye a la rueda con «Cargando grupos...». Si la carga falla, el aviso —«No se han podido cargar tus grupos. Vuelve a entrar en la pestaña.»— sale **en las dos formas**, móvil y escritorio: un fallo no puede leerse como una cuenta vacía.
* **Los datos de ejemplo del tour se siguen pintando** (S17): la vista «Grupos» pinta la tarjeta del grupo de ejemplo (`GroupCard`, con sus personas), que es lo que la parada `grupos-lista` enseña. Los tres objetivos del tour (`grupos-lista`, `grupos-unirse`, `grupos-crear`) siguen registrados y la tarjeta del tour sigue encontrándolos.
* **Lo que la tarjeta de grupo perdió con esto**: los lápices de alias (el del grupo ya no existe y el de persona se edita desde su ficha, T6c) y los campos en línea. Lo que la tarjeta sigue sabiendo hacer —abrir el detalle, abrir la lista de un miembro, compartir— sigue igual para el grupo de ejemplo.

### Unirme con un código como hoja (T6b, artboard 07 · P4–P6)
Decisión del propietario (S17): «Hoja, con los textos del artboard (Recomendado)». La acción «Unirme con un código» **abre una hoja sobre la pestaña** en vez de llevar a `/groups/join` (`components/people/JoinGroupSheet.tsx`, textos y reglas en `lib/people/join.ts`). La ruta de siempre **no cambia**: es la que abren los enlaces de invitación (`/groups/join?code=…`) y sigue funcionando igual (S7).
* **P4, el formulario vacío**: «Unirme con un código», «Pídeselo a quien te invita y escríbelo aquí.», «Código del grupo», el campo con «Ej.: K7P2QX», «6 letras y números. No importan las mayúsculas.», «Unirme al grupo», «Pegar el código» y «Si te han pasado un enlace, ábrelo: entras al grupo sin escribir nada.». El código se escribe **en mayúsculas y sin espacios** (lo mismo que hace `joinGroup` con `trim().toUpperCase()`), y el botón de unirse no se enciende hasta tener 6 caracteres: el campo vacío no manda nada. Se admiten 7 y 8 caracteres porque `generateUniqueGroupCode` sube a esa longitud si el azar choca, y el campo de `/groups/join` también los acepta.
* **P5, el código que no existe**: «Ese código no existe» + «Revisa que esté bien copiado: son 6 letras y números. Si sigue sin funcionar, pide el código otra vez.» y, en el sitio de la nota del enlace, «Los códigos no llevan las letras que se confunden: nunca hay O, I ni L.» (la nota 5 del artboard: hoy la app decía «Código incorrecto o grupo no encontrado»). La hoja sigue abierta y conserva lo escrito. Sólo ese fallo se cuenta así: un error de red dice lo que pasó, sin mandar a revisar un código que estaba bien.
* **P6, ya estás dentro** —al entrar de verdad o al ser ya miembro—: «Ya estás en «Familia Martín»», «Cuatro personas, contigo dentro. Ya ves lo que quieren y nadie repetirá regalo.», las personas del grupo con sus deseos y su fecha («2 deseos · cumpleaños el 21 de mayo», «3 deseos · su santo el 12 de febrero», «1 deseo · sin fechas todavía»), y «Ver el grupo» / «Seguir en Personas». Los deseos son **los que puedes ver** (RLS), como en la lista, y el nombre es el que ves tú (alias incluido).
* **Qué pasa al entrar** (decisión de agente): la hoja no se cierra sola; se queda en P6, que es lo que el artboard dibuja, y la pestaña **se vuelve a leer** para que el grupo nuevo esté en «Grupos» (lo mismo que consigue hoy la ruta al terminar, reemplazando por la portada). «Ver el grupo» abre la ficha y «Seguir en Personas» cierra y deja la vista «Personas». La recarga no vuelve a pintar el esqueleto: se sigue viendo la lista de antes, para no perder la confirmación en el mismo fotograma. Si el alta funcionó pero las personas del grupo no se pueden leer, P6 confirma igual con su título y sus dos botones, **sin recuento ni lista** (no se conocen): nunca dice que no pudiste unirte ni invita a repetir un alta hecha. Si la hoja se cierra con un alta en vuelo y se vuelve a abrir, el resultado de aquella no se pinta en la nueva.
* **«Pegar el código»** usa el portapapeles del navegador (`navigator.clipboard.readText`; `expo-clipboard` no está instalado y el repo copia con `navigator.clipboard.writeText`). Entiende las dos cosas que se copian: el código a secas y un enlace `…/groups/join?code=K7P2QX`. Si el navegador no deja leerlo, o lo copiado no contiene un código, lo dice en la hoja y deja el campo como estaba: nunca escribe basura. Un enlace con el código mal codificado (un `%` suelto) o un token de 9 o más caracteres **no** son un código: no se recortan a 8 ni rompen el pegado. Donde no hay API, el botón sigue ahí y el mensaje explica que hay que escribirlo a mano.
* **Escritorio (D1)**: la tarjeta «Crear o unirme» gana «¿Tienes un código?», su campo, «Unirme con el código» y «6 letras y números. El código te lo pasa quien te invita.». Usa **la misma lógica y los mismos estados**, y los enseña en la misma hoja (la opción menor de las dos que dejaba la tarea): un toque en el botón abre la hoja y la manda sola con el código escrito, así que el error de P5 y la confirmación de P6 existen una sola vez. Con el campo vacío no manda nada: lo dice en la tarjeta.
* **Lo demás sigue igual**: la hoja se cierra con su ✕, con el velo, con el gesto de atrás (`useBackToClose`, la misma capa que los demás modales) y con Escape en web; los objetivos del tour `grupos-unirse` / `grupos-crear` siguen registrados una sola vez, y con los datos de ejemplo del tour la acción **no abre nada** (el grupo de ejemplo no existe y unirse escribiría donde no se debe).

---

## 6. Do's and Don'ts

### Do
* **Do** use asymmetrical margins. For example, give a headline more top-padding than bottom-padding to create a "pushed" editorial look.
* **Do** use the semantic colour tokens for their one meaning — `price`, `success`, `priority-high|medium|low`, `role-badge`, `reserved`, `accent-warm|cool`. They replaced `secondary`/`tertiary`, which each carried several meanings at once (priority, price, success, badges, decorative tint) so a chip's colour did not tell you what it meant. Several share a hex on purpose; the name carries the meaning, and each can be recoloured on its own.
* **Do** leverage the `full` roundedness for interactive elements like Chips and Buttons to emphasize the "friendly" prompt.

### Don't
* **Don't** use 1px dividers to separate list items. Use a `0.35rem` (spacing-1) height gap or a subtle background tint change.
* **Don't** use pure black (#000000) for text. Always use `on-background` (#2B1A12, `--ink`) to keep the warm "pantry-chic" vibe intact.
* **Don't** cram content. If a screen feels full, increase the `spacing` tokens. Luxury is defined by the space you don't use.
---

## 7. Cómo se comprueba (medido en el navegador, 2026-10-21)

El resto del documento es la **dirección** del sistema. Esta sección es lo **medido** sobre el navegador real, para no confundir intención con resultado. La herramienta es `e2e/audit-ui.spec.ts` y se corre con:

```bash
node_modules/.bin/playwright test e2e/audit-ui.spec.ts --project=chromium
```

Escribe `test-results/audit-ui.md` y no falla por lo que encuentra: mide. Recorre deseos, alta de deseo, grupos y perfil con el usuario E2E ya autenticado.

### Resultado de la primera pasada

| Comprobación | Hallazgos | Lectura |
| --- | --- | --- |
| Texto por debajo de 12 px | **0** | `text-xs` se usa para etiquetas, no para cuerpo |
| Desborde horizontal | **0** | nada obliga a desplazarse de lado |
| Contenido recortado (ambos ejes) | **0** | no hay texto comido por un contenedor |
| Imágenes rotas | **0** | |
| Contraste WCAG medido | **0** | ver la nota de abajo |
| Contraste **no medible** | **4** | texto blanco sobre el gradiente de las CTA |
| **Objetivos táctiles < 44 px** | **0** tras el arreglo | antes eran **23**: pestañas a 36 px y botones de icono de 40×40. Ahora es la única regla que **hace fallar** la auditoría, para que no vuelva |
| Superficies anidadas | **1** | un bloque `surface-container-low` dentro de la tarjeta del formulario |

**Nota sobre el contraste:** los botones primarios usan el gradiente `primary → primary-container`, y en web un gradiente es `background-image`, no `background-color`. Una auditoría que solo mira el color de fondo atraviesa el botón y encuentra el blanco de la tarjeta detrás: eso produjo tres falsos positivos de «1.00:1, blanco sobre blanco» en la primera pasada. Por eso el informe los declara **no medibles** en vez de inventar un número. Si alguna vez hace falta medirlos, hay que evaluar el gradiente como superficie propia.

**Actualización (T1 del rediseño):** el CTA ya no lleva degradado, sino teja plano `#B93D12` con texto blanco (5,62:1, §2), así que esas comprobaciones «no medibles» dejan de aplicar; se remiden cuando la auditoría vuelva a correr en CI.

### Lo que esta auditoría no mide

Nada de lo que depende de juicio: si la jerarquía convence, si el copy ayuda a decidir, si la pantalla se siente pesada. Eso es revisión de diseño, no detector, y no se automatiza con reglas.

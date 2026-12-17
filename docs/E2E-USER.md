---
title: Usuario E2E para Tests Automáticos
owner: "@jmoredev"
sources:
  - scripts/setup-e2e-user.ts
  - scripts/seed-complete-database.ts
  - e2e/config.ts
  - e2e/auth.setup.ts
  - e2e/supabase-admin.ts
  - playwright.config.ts
  - package.json
  - .github/workflows/e2e.yml
verified: bf20330
status: current
---

# Usuario E2E para Tests Automáticos

## 📋 Información General

Los tests end-to-end usan un usuario dedicado, con datos predecibles y aislados de los usuarios de prueba manual (`juan@test.com`, `maria@test.com`, `ana@test.com`, `carlos@test.com`). Todo lo que se espera de él está centralizado en `e2e/config.ts` (`E2E_CONFIG`); la base de datos la preparan dos scripts —`scripts/seed-complete-database.ts` (siembra completa) y `scripts/setup-e2e-user.ts` (garantiza el usuario E2E y su grupo)— y la sesión se abre una sola vez en `e2e/auth.setup.ts`, que el resto de proyectos de Playwright reutiliza.

## 🤖 Credenciales del Usuario E2E

Definidas en `E2E_CONFIG.user` (`e2e/config.ts`):

```typescript
Email: e2e-test@test.com
Password: E2ETest123!
Display Name: E2E Test User
Avatar: 🤖
```

El mismo archivo define el **usuario secundario**, que es el otro miembro del grupo E2E y lo usan varios specs (por ejemplo `e2e/already-have-it.spec.ts` y `e2e/group-notification-preferences.spec.ts`):

```typescript
Email: juan@test.com
Password: Test123!
Display Name: Juan Perez
Avatar: 👨‍💻
```

El nombre del usuario secundario es `Juan Perez` (sin tilde): es el `displayName` de `E2E_CONFIG.secondaryUser`, que `scripts/setup-e2e-user.ts` escribe en su perfil y pisa el `Juan Pérez` que crea el seed.

Nota: el resumen que imprime `scripts/seed-complete-database.ts` al terminar dice «Todos los usuarios: password = Test123!», pero la del usuario E2E no es ésa; la suya es `E2E_CONFIG.user.password` (`E2ETest123!`), y `scripts/setup-e2e-user.ts` la vuelve a escribir con ese valor.

## 🎯 Datos Asociados

### Grupo E2E

- **ID**: `E2E001`
- **Nombre**: `E2E Test Group`
- **Icono**: 🧪
- **Creador**: el usuario E2E (`groups.creator_id`)
- **Miembros**: 2 — el usuario E2E como `admin` y el usuario secundario (`juan@test.com`) como `member`

Los dos scripts dejan el mismo par de miembros. `scripts/setup-e2e-user.ts` borra antes todas las membresías y todos los alias de los dos usuarios y los vuelve a insertar sólo en `E2E001`, así que el grupo E2E siempre queda con exactamente esos dos.

### Wishlist Items (Predecibles)

Sólo `scripts/seed-complete-database.ts` crea los deseos (`E2E_WISHLIST_ITEMS`); `scripts/setup-e2e-user.ts` no toca deseos ni reservas. El usuario E2E tiene exactamente **3 items**, ninguno reservado:

1. **E2E Test Item 1**
   - Precio: €100.00 (`price_numeric`)
   - Prioridad: Alta (`high`)
   - Estado: Sin reservar

2. **E2E Test Item 2**
   - Precio: €50.00
   - Prioridad: Media (`medium`)
   - Estado: Sin reservar

3. **E2E Test Item 3**
   - Precio: €25.00
   - Prioridad: Baja (`low`)
   - Estado: Sin reservar

Cada uno se inserta con `image_url` (Unsplash), `links: []` y `notes: ''`. Como sólo los crea el seed, volver a ejecutar únicamente `scripts/setup-e2e-user.ts` **no** devuelve los 3 deseos a su estado inicial: para eso hay que re-sembrar.

## 🔧 Scripts Disponibles

### Seed completo de la base de datos (`scripts/seed-complete-database.ts`)

```bash
pnpm run seed
```

Vacía la base (deseos, membresías, grupos, perfiles y todos los usuarios de auth) y la vuelve a poblar:

- **5 usuarios**: los cuatro de prueba manual (`juan@test.com`, `maria@test.com`, `ana@test.com`, `carlos@test.com`, con contraseña `Test123!`) y `e2e-test@test.com`.
- **4 grupos**: `FAM001` (Familia García), `WORK01` (Amigos del Trabajo), `BOOK01` (Club de Lectura) y `E2E001` (E2E Test Group), con sus membresías.
- **Deseos**: los 3 predecibles del usuario E2E, y 2–4 deseos aleatorios por cada otro usuario con un 30 % de probabilidad de nacer reservados por otro usuario.
- **Perfiles**: todos con `tour_completed_at` marcado, para que el tour de primer inicio no se abra encima de la suite.

### Usuario E2E (`scripts/setup-e2e-user.ts`)

```bash
pnpm exec tsx scripts/setup-e2e-user.ts
```

Es idempotente y **no borra usuarios**: espera a que el admin auth de Supabase responda, crea o actualiza el usuario E2E y el secundario con la contraseña y los metadatos de `E2E_CONFIG`, y recrea su perfil (`display_name`, `avatar_url`, camiseta `L`, pantalón `42`, color favorito `Gris` y `tour_completed_at` marcado). Después crea el grupo `E2E001` si no existe y deja a los dos usuarios como únicos miembros (borrando antes todas sus membresías y alias). **No toca deseos ni reservas**: si necesitas los 3 items predecibles, hay que re-sembrar.

## 🔐 Sesión y servidor web (Playwright)

`playwright.config.ts` define 6 proyectos: `setup` (sólo `e2e/auth.setup.ts`) y los cinco de pruebas —`chromium`, `firefox`, `webkit`, `Mobile Chrome` (Pixel 5) y `Mobile Safari` (iPhone 12)—. Los cinco declaran `dependencies: ['setup']` y usan `storageState: 'playwright/.auth/user.json'`.

- **`e2e/auth.setup.ts`**: inicia sesión una sola vez en `/login` con `E2E_CONFIG.user` (campos `email-input` y `password-input`, botón `login-button`), espera a la portada, marca la última entrada de novedades como vista en `localStorage` (`LAST_SEEN_UPDATE_ID_KEY` de `lib/updates.ts`) para que el modal de novedades no tape los tests y guarda la sesión en `playwright/.auth/user.json`. Esa carpeta está ignorada por git (`/playwright/.auth/`).
- **Specs sin sesión**: los que prueban el flujo de acceso (`e2e/landing.spec.ts`, `e2e/login.spec.ts`, `e2e/reset-password.spec.ts`…) la apagan con `test.use({ storageState: { cookies: [], origins: [] } })`.
- **`baseURL`**: `http://127.0.0.1:8081`. El `webServer` arranca el servidor web de Expo directamente con `node node_modules/expo/bin/cli start --web` (no con `pnpm run web`, que deja un proceso huérfano en el puerto que Playwright no puede matar) y espera a `http://127.0.0.1:8081` (180 s como máximo). En local reutiliza un servidor que ya esté levantado (`reuseExistingServer: !process.env.CI`); en CI no.
- **En CI** (`process.env.CI`): `workers: 1`, `retries: 2`, `forbidOnly` y reporter `list` + `html`. En local: `fullyParallel`, reporter `html`, `trace: 'on-first-retry'` y `screenshot: 'only-on-failure'`.

## 📝 Uso en Tests

### Importar Configuración

Los specs viven en `e2e/`, así que la configuración se importa con ruta relativa `./config`:

```typescript
import { test, expect } from '@playwright/test'
import { E2E_CONFIG } from './config'
import { supabaseAdmin } from './supabase-admin'

// Credenciales y datos predecibles
E2E_CONFIG.user.email
E2E_CONFIG.group.name        // 'E2E Test Group'
E2E_CONFIG.wishlistItems     // los 3 items predecibles
```

`e2e/config.ts` exporta además `BASE_URL` y `TIMEOUTS`. Para sembrar y limpiar datos desde el test está `e2e/supabase-admin.ts`, que exporta `supabaseAdmin` (cliente con la clave de servicio; es una instancia compartida por todos los specs del worker y no sirve para iniciar sesión). Los ayudantes del formulario de deseo (`abrirFormularioDeDeseo`, `CAMPO_TITULO_DEL_DESEO`, `CAMPO_NOTA_DEL_DESEO`, `botonGuardarDelDeseo`) están en `e2e/helpers/nuevo-deseo.ts`.

### Ejemplo de Test

La sesión ya viene iniciada por el proyecto `setup`, así que el test no hace login:

```typescript
import { test, expect } from '@playwright/test'
import { E2E_CONFIG } from './config'

test.describe('Mi suite', () => {
    test('muestra los deseos predecibles del usuario E2E', async ({ page }) => {
        await page.goto('/?tab=wishlist')
        await expect(page.getByLabel('Añadir un deseo')).toBeVisible()
        for (const item of E2E_CONFIG.wishlistItems) {
            await expect(page.getByText(item.title).first()).toBeVisible()
        }
    })
})
```

Si el spec necesita entrar sin sesión (login, landing, recuperar contraseña), se apaga en la cabecera del archivo:

```typescript
test.use({ storageState: { cookies: [], origins: [] } })
```

Y si hay que iniciar sesión por la interfaz, los selectores reales son `page.getByTestId('email-input')`, `page.getByTestId('password-input')` y `page.getByTestId('login-button')`, como en `e2e/auth.setup.ts`.

## 🚀 Comandos

| Comando | Qué hace |
|---------|----------|
| `pnpm run test:e2e:prepare` | `supabase start` + `scripts/seed-complete-database.ts` + `scripts/setup-e2e-user.ts` |
| `pnpm run test:e2e` | `test:e2e:prepare` + `playwright test` |
| `pnpm run test:e2e:serial` | `test:e2e:prepare` + `playwright test --workers=1` |
| `pnpm run test:e2e:ui` | `test:e2e:prepare` + `playwright test --ui` |
| `pnpm run test:e2e:headed` | `test:e2e:prepare` + `playwright test --headed` |
| `pnpm run test:all` | `test:unit` + `test:e2e` |
| `pnpm run seed` | sólo `scripts/seed-complete-database.ts` (no arranca Supabase ni ejecuta `setup-e2e-user.ts`) |

Todos los `test:e2e*` re-ejecutan `prepare` primero, así que cada ejecución parte de una base recién sembrada. `pnpm exec playwright test` a secas no prepara nada: úsalo sólo con el entorno ya listo.

## ✅ Ventajas

1. **Aislamiento**: los tests no dependen de los datos de prueba manual, que el seed recrea aparte
2. **Predecibilidad**: credenciales, grupo y 3 deseos siempre los mismos, definidos en `e2e/config.ts`
3. **Preparación en un comando**: `test:e2e:prepare` deja Supabase, la semilla y el usuario E2E listos
4. **Un solo login**: el proyecto `setup` guarda la sesión en `playwright/.auth/user.json` y los cinco proyectos de pruebas la reutilizan
5. **Debugging**: datos consistentes, reporte HTML y captura/traza del fallo (`screenshot: 'only-on-failure'`, `trace: 'on-first-retry'`)

## ⚠️ Notas Importantes

- **No uses este usuario para pruebas manuales**: está diseñado para los tests automáticos
- **La suite no se limpia sola** (defecto abierto E-10: deja grupos de prueba en la base): por eso cada `test:e2e*` re-siembra, y CI re-siembra antes de cada proyecto
- **Los items del usuario E2E nunca están reservados** en el seed: facilita los tests de reserva/liberación
- **El grupo E2E tiene 2 miembros** (usuario E2E como admin y usuario secundario como member)
- **`scripts/setup-e2e-user.ts` no toca los deseos**: si un test los modifica, hay que re-sembrar (`pnpm run test:e2e:prepare` o `pnpm run seed`)

## 🔄 Workflow Recomendado

### En CI/CD

`.github/workflows/e2e.yml` es un workflow reutilizable (`workflow_call`) que invocan `ci.yml` (puerta del PR) y `deploy.yml` (puerta de publicación). En `ubuntu-latest` con Node 22 y pnpm:

1. `pnpm install --frozen-lockfile` y `pnpm exec playwright install --with-deps chromium`.
2. `pnpm exec supabase start` y `pnpm test:rls` (las pruebas SQL de RLS corren antes de sembrar).
3. Genera `.env.local` con `pnpm exec supabase status -o env` (mapea `API_URL` → `EXPO_PUBLIC_SUPABASE_URL`, `ANON_KEY` → `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `SERVICE_ROLE_KEY` → `SUPABASE_SERVICE_ROLE_KEY` y `MAILPIT_URL` → `E2E_MAILPIT_URL`).
4. Tres invocaciones de Playwright, **cada una con su propio `pnpm run test:e2e:prepare`**: `--project=chromium`; `--project="Mobile Chrome"`; e instala WebKit y corre `--project="Mobile Safari"` acotado a `e2e/mobile-layout.spec.ts` y `e2e/responsive-wishlist.spec.ts` (con `if: always()`).
5. En cada paso sube `playwright-report/` y `test-results/` como artefactos si el paso falla.

Firefox queda fuera de CI por coste; se puede correr en local con `pnpm exec playwright test --project=firefox`. El detalle de por qué se re-siembra por proyecto está en `docs/DEVELOPMENT.md` (`### E2E (Playwright en CI)`).

### En Desarrollo Local

```bash
# La primera vez: navegadores de Playwright (no vienen con pnpm install)
pnpm exec playwright install --with-deps chromium

# Preparar (Supabase + seed + usuario E2E) y correr la suite
pnpm run test:e2e

# O con la interfaz de Playwright / en modo visible / en serie
pnpm run test:e2e:ui
pnpm run test:e2e:headed
pnpm run test:e2e:serial
```

Requiere Docker para el stack local de Supabase y un `.env.local` con las claves del stack (el seed y el setup lo leen de ahí).

## 📊 Comparación: Usuario E2E vs Usuarios de Prueba

| Característica | Usuario E2E | Usuarios de Prueba |
|----------------|-------------|-------------------|
| **Propósito** | Tests automáticos | Pruebas manuales |
| **Datos** | Predecibles y fijos (`e2e/config.ts`) | Aleatorios |
| **Grupos** | 1 grupo (`E2E001`, 2 miembros: admin + usuario secundario) | `FAM001`, `WORK01`, `BOOK01`, con 3 miembros cada uno |
| **Wishlist** | 3 items fijos | 2-4 items aleatorios |
| **Reservas** | Nunca reservados en el seed | 30 % probabilidad de reserva |
| **Modificable** | Solo por tests | Sí, manualmente |
| **Reset** | `pnpm run test:e2e:prepare` (seed + `setup-e2e-user.ts`) | Seed completo |

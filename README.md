# Sistema de gestión para nutrióloga

CRM web de una sola usuaria para llevar expedientes, seguimiento, planes de rutina y dieta, agenda y cobros de pacientes que se atienden a distancia. Los pacientes solo entran a su libreta de entrenamiento, con invitación y PIN. Se entrega como un despliegue por cliente (no es SaaS): ver la sección *Producto vendible* de la spec.

Diseño completo: [docs/superpowers/specs/2026-12-03-fitluz-crm-design.md](docs/superpowers/specs/2026-12-03-fitluz-crm-design.md). Pendientes: [docs/TODO.md](docs/TODO.md).

## Estructura

```
apps/api         API Express 5 + TypeScript estricto (capas routes/controllers/services/models/validators/middlewares)
apps/web         Web en Next.js 16 (App Router) + Tailwind v4: el panel de ella y la libreta del paciente
packages/shared  Contrato de tipos compartido (@app/shared)
docs             Spec, planes por hito y pendientes
```

## Requisitos

- Node 22.12 o superior y pnpm 11 (`corepack enable`)
- MongoDB (local para desarrollo, Atlas para producción)

## Desarrollo

```bash
pnpm install
cp apps/api/.env.development.example apps/api/.env.development.local
# Edita el archivo: genera los secretos con `openssl rand -base64 48` y pon CLIENT_URL=http://localhost:3100
pnpm --filter @app/api create-admin   # lee ADMIN_EMAIL y ADMIN_PASSWORD
pnpm dev                              # API en el 4000 y web en el 3100
```

- Abre la web en `http://localhost:3100`. Con `127.0.0.1`, Next bloquea sus scripts en desarrollo y nada responde.
- `CLIENT_URL` debe ser el mismo origen de la web: si no coincide, la API rechaza los envíos.
- La web llama a la API desde su propio origen (`/api/v1/*` se reenvía a `API_ORIGIN`), así que las cookies
  `SameSite=strict` funcionan sin CORS.
- Entradas: ella en `/entrar`; el paciente en `/mi-libreta/entrar` y, la primera vez, con su enlace
  `/mi-libreta/invitacion/:token`.
- Panel de ella: `/pacientes` (lista, alta y expediente). El expediente se abre con
  `?expediente=<id>&pestana=datos|libreta|consentimiento` desde cualquier sección.
- Páginas públicas, sin sesión: `/aviso-de-privacidad` y `/consentimiento/:token` (con
  `Referrer-Policy: no-referrer`, igual que la invitación).

Verificación: `GET http://localhost:4000/api/v1/health` (vivo) y `/api/v1/health/ready` (base conectada).

Scripts útiles desde la raíz: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm audit:prod`.

## Variables de entorno (`apps/web`)

| Variable | Requerida | Descripción |
|---|---|---|
| `API_ORIGIN` | **sí en producción** | Dónde está la API (en desarrollo, `http://127.0.0.1:4000`). Se usa al compilar (reenvío) y al correr (páginas del servidor). Solo del servidor, nunca `NEXT_PUBLIC_*` |
| `PROXY_SHARED_SECRET` | **sí en producción** | El mismo valor que en la API: con él, la web le dice la IP del visitante. Solo del servidor |
| `CLIENT_IP_HEADER` | sí (producción) | Cabecera donde la plataforma escribe la IP del visitante: `x-real-ip` (Railway) o `cf-connecting-ip` (Cloudflare con nube naranja) |

## Variables de entorno (`apps/api`)

El servidor se niega a arrancar si falta alguna requerida o si es inválida. Los archivos reales son `.env.<entorno>.local` (ignorados por git); solo se versionan los `.example`.

| Variable | Requerida | Descripción |
|---|---|---|
| `NODE_ENV` | sí | `development`, `production` o `test` |
| `PORT` | no | Puerto (default 4000) |
| `APP_NAME` | sí | Nombre de la marca/consultorio para logs y mensajes |
| `MONGODB_URI` | sí | Cadena de conexión **con nombre de base explícito** antes del `?` |
| `JWT_SECRET` | sí | Mínimo 48 caracteres generados al azar, distinto por entorno y distinto de `ENCRYPTION_KEY` |
| `ENCRYPTION_KEY` | sí | Mínimo 48 caracteres; cifra campos clínicos. **Si se pierde, esos datos no se recuperan** |
| `CLIENT_URL` | sí | Origen del frontend; `https` obligatorio en producción |
| `COOKIE_SECURE` | no | Default `true` fuera de desarrollo; en producción no puede ser `false` |
| `RATE_LIMIT_ENABLED` | no | Default `true` fuera de desarrollo; en producción no puede ser `false` |
| `PROXY_SHARED_SECRET` | **sí en producción** | El mismo en la API y en la web, 48 caracteres o más, distinto de los otros dos secretos. Con él la API le cree a la web la IP del visitante; sin él cuenta la IP de la conexión |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | **sí en producción** | Fotos de ejercicios y logo. Van las tres o ninguna: con dos de tres el servidor no arranca. En desarrollo y test, vacías = almacenamiento en memoria (URLs falsas, sin subidas reales). Solo en el servidor, nunca en `NEXT_PUBLIC_*` |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` | no | Avisos por Telegram. Van las tres o ninguna. Usuario del bot sin `@`; secreto de 32 a 256 caracteres `A-Z a-z 0-9 _ -`. Sin ellas no se envía nada |

## Seguridad (B0)

Cadena de middleware: helmet → CORS con lista blanca → health → verificación de origen (CSRF) → rate limit global → JSON (10 KB; 64 KB en `/privacy-notices`, planes, plantillas y el webhook de Telegram) → cookies → sanitización anti NoSQL → sanitización XSS (solo en textos que podrían abrir una etiqueta: `RPE >8` se guarda tal cual) → rutas → 404 → manejador de errores. El origen y el límite global solo miran headers e IP, por eso van antes de leer el body.

- Errores en producción sin stack ni detalles internos; logs sin datos personales ni secretos.
- Cifrado AES-256-GCM de campos (`utils/fieldCipher.ts`) y bitácora de auditoría append-only.
- Rate limit y cron en memoria: **correr una sola réplica** de la API.

## Autenticación (B1)

Una sola usuaria, sin registro público. Login en dos pasos con TOTP obligatorio: la contraseña abre un reto de 5 minutos y el código de la app de autenticación abre la sesión. La primera vez, el mismo reto solo permite configurar y activar el 2FA; no se entra al CRM sin él.

| Método y ruta | Guard | Qué hace |
|---|---|---|
| `POST /api/v1/auth/login` | límite de intentos | Revisa correo y contraseña; deja la cookie de reto. Responde `{ next: "verify" \| "setup" }` |
| `POST /api/v1/auth/2fa/verify` | límite + reto | Con el código de la app abre la sesión |
| `POST /api/v1/auth/2fa/setup` | reto de alta | Devuelve `{ secret, otpauthUrl }` para el QR (solo hasta que el 2FA esté activo) |
| `POST /api/v1/auth/2fa/enable` | límite + reto de alta | Confirma un código, activa el 2FA y abre la sesión |
| `POST /api/v1/auth/refresh` | cookie de refresh | Rota el refresh y renueva el access; con un refresh ya usado cierra toda la sesión |
| `POST /api/v1/auth/logout` | — | Revoca la sesión y borra las cookies |
| `GET /api/v1/auth/me` | sesión | `{ id, email, twoFactorEnabled }` |

- **Cookies:** `HttpOnly`, `SameSite=Strict`, `Secure` según `COOKIE_SECURE`. Access de 15 min (se renueva solo con el refresh); refresh de 7 días sin usar, con tope de 30 días desde el inicio de sesión; reto de 5 min. Refresh y reto solo viajan a `/api/v1/auth`.
- **Bloqueo:** 5 intentos fallidos cada 15 minutos por IP, compartidos entre login, código y alta del 2FA. Los intentos correctos no cuentan. Además, 10 fallos por hora para un mismo correo desde cualquier IP (quien conozca el correo puede retrasarle la entrada hasta una hora). La IP es la que manda la web con `PROXY_SHARED_SECRET`; `X-Forwarded-For` se ignora. Aparte, 10 códigos 2FA incorrectos por hora para la cuenta, desde cualquier IP, guardados en la base.
- **Códigos TOTP de un solo uso** y tolerancia de ±30 s de reloj.
- **Auditoría** (sin correo, contraseña, código ni tokens): `auth.login_succeeded`, `auth.login_failed`, `auth.2fa_failed`, `auth.2fa_enabled`, `auth.refresh_reuse_detected`, `auth.admin_created`, `auth.password_reset`, `auth.2fa_reset`.
- **Sin códigos de recuperación:** si pierde el celular se corre `reset-2fa`.

### Scripts de la cuenta

Leen `ADMIN_EMAIL` y `ADMIN_PASSWORD` del entorno (en producción, variables del servicio en Railway; en desarrollo, `.env.development.local`) y usan el mismo entorno que el servidor (`MONGODB_URI`, `JWT_SECRET`, etc.). La contraseña exige 12 caracteres o más, al menos una mayúscula y un símbolo.

| Script | Variables | Efecto |
|---|---|---|
| `create-admin` | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Crea la única cuenta. Falla si ya existe una |
| `reset-password` | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (la nueva) | Cambia la contraseña y cierra todas las sesiones |
| `reset-2fa` | `ADMIN_EMAIL` | Quita el 2FA y cierra todas las sesiones; en su próximo inicio de sesión configura uno nuevo |

```bash
# Desarrollo
pnpm --filter @app/api create-admin
pnpm --filter @app/api reset-password
pnpm --filter @app/api reset-2fa

# Producción (imagen compilada, desde /app/apps/api con las variables del servicio)
node dist/scripts/createAdmin.js
node dist/scripts/resetPassword.js
node dist/scripts/resetTwoFactor.js
```

Runbook de alta: (1) poner `ADMIN_EMAIL` y `ADMIN_PASSWORD` en las variables del servicio, (2) correr `create-admin`, (3) **borrar `ADMIN_PASSWORD` de Railway**, (4) pasarle solo el correo a la usuaria: al iniciar sesión por primera vez escanea el QR con su app de autenticación. Hacer la entrega enseguida: mientras no active su 2FA, quien conozca la contraseña podría configurar su propia app. Cómo ejecutar los scripts dentro de Railway se confirma en el despliegue (P1).

## Pacientes, ajustes y consentimiento (B2)

Rutas privadas (todas tras sesión, con `Cache-Control: no-store`), bajo `/api/v1`:

| Método y ruta | Guard | Qué hace |
|---|---|---|
| `GET /settings` · `PATCH /settings` | sesión | Singleton; se crea con valores por defecto al leer. `logo` no se edita por `PATCH` (se sube con `PUT /settings/logo`, B4) |
| `GET /tags` · `POST /tags` · `PATCH /tags/:id` · `DELETE /tags/:id` | sesión | Nombre único sin distinguir mayúsculas ni acentos. Borrar quita la etiqueta de los pacientes |
| `GET /patients` | sesión | Lista paginada **sin** campos clínicos. Query: `page`, `limit`, `sort` (`lastName`, `createdAt`, con `-`), `search`, `status`, `tagId` |
| `POST /patients` · `GET /patients/:id` · `PATCH /patients/:id` | sesión | Alta, detalle con clínicos descifrados y edición parcial |
| `PATCH /patients/:id/status` · `DELETE /patients/:id` | sesión | Activar/inactivar · borrado definitivo (solo inactivos, si no 409) |
| `POST /patients/:id/consent-link` · `GET /patients/:id/consents` | sesión | Genera `{ url, expiresAt }` · historial de aceptaciones |
| `GET /privacy-notices` · `POST /privacy-notices` | sesión | Versiones (sin texto) · publicar la siguiente |

Rutas públicas (`/api/v1/public`, sin sesión, límite propio de 20 peticiones cada 15 min por IP, `no-store`):

| Método y ruta | Guard | Qué hace |
|---|---|---|
| `GET /public/privacy-notice` | límite público | Aviso vigente y nombre del consultorio |
| `GET /public/consent/:token` | límite público | Vista previa del enlace: consultorio y aviso, nunca datos del paciente |
| `POST /public/consent/:token` | límite público | Con `{ noticeVersion }` registra la aceptación y consume el enlace |

- **Campos clínicos** (`injuries`, `allergies`, `conditions`, `notes`): AES-256-GCM con llave `'clinical'` y AAD `patient:<id>:<campo>`; solo salen en `GET /patients/:id`.
- Un id mal formado, inexistente o ajeno responde **404**.
- **Consentimiento:** enlace de 7 días, un solo uso, uno vigente por paciente (generar otro reemplaza al anterior); un enlace inválido, vencido o usado responde siempre el mismo 404. La aceptación guarda versión, hash del aviso, fecha, IP y navegador. Publicar un aviso nuevo deja a todos en `renewal_required`.
- **Borrado definitivo** solo de pacientes inactivos; los `Consent` se conservan.
- **Auditoría** (solo ids, nombres de campo y estado): `patient.*`, `tag.*`, `settings.updated`, `privacy_notice.published`, `consent.link_generated`, `consent.accepted`.
- **Texto libre:** los campos clínicos y el texto del aviso se guardan tal cual; el validador rechaza marcado HTML (un `<` seguido de letra, `/`, `!` o `?`), pero `TA <120/80` se acepta. Aun así, el frontend debe renderizarlos como texto, nunca como HTML.

## Seguimiento y exportaciones (B3)

Rutas privadas (sesión, `Cache-Control: no-store`), bajo `/api/v1`:

| Método y ruta | Qué hace |
|---|---|
| `GET /metric-definitions` · `POST /metric-definitions` · `PATCH /metric-definitions/:id` | Catálogo (base + personalizadas; `includeArchived`) · crear personalizada · editar `label` y `active` (la unidad no cambia; no se borran, se archivan) |
| `GET /patients/:id/measurements` · `POST …` | Lista paginada (`page`, `limit`, `from`, `to`; más reciente primero) · alta (requiere `date` y `weightKg`) |
| `GET/PATCH/DELETE /patients/:id/measurements/:measurementId` | Detalle, edición parcial (`null` limpia un campo opcional; permite cambiar la fecha) y borrado |
| `GET /patients/:id/measurements/series?metric=` | Serie ascendente de una métrica: clave base (`weightKg`, `bmi`, …) o `custom:<id>` |
| `GET /patients/:id/measurements/compare?from=&to=` | Tabla con `from`, `to` y `diff` por métrica; 404 si una fecha no tiene registro |
| `GET /patients/:id/measurements/export.csv` · `GET /patients/export.csv` | Historial de seguimiento y lista de pacientes en CSV (UTF-8 con BOM) |

- **Una medición por día por paciente** (día de calendario en `America/Mexico_City`; no se aceptan fechas futuras). Un segundo registro el mismo día responde **409**.
- **IMC** lo calcula el servidor con la estatura del paciente copiada al registrar; un `bmi` enviado por el cliente se ignora.
- **Cifrado:** todos los valores y las notas van en un solo blob `v1:…` (`clinical`, AAD `measurement:<id>:data`); solo `patientId` y `date` quedan en claro.
- **Métricas base** viven en código (`config/tracking.ts`); en la base solo las personalizadas (máximo 20 valores por registro).
- **CSV:** neutraliza celdas que empiezan con `=`, `+`, `-`, `@`; el de pacientes nunca incluye campos clínicos (tope de 5000 filas). Ambos comparten un límite de **10 descargas cada 15 min**.
- **Borrar un paciente** inactivo purga sus mediciones. Si una purga falla, el borrado sigue siendo exitoso y queda `patient.cascade_failed` en la auditoría.
- **Auditoría** (solo ids, campos y conteos): `measurement.*`, `metric_definition.*`, `export.patients_csv`, `export.measurements_csv`.
- El expediente y el historial en PDF están en *PDF e Inicio* (B8).

## Biblioteca (B4)

Rutas privadas (sesión, `Cache-Control: no-store`), bajo `/api/v1`:

| Método y ruta | Qué hace |
|---|---|
| `GET /exercise-categories` · `POST` · `PATCH /:id` | Categorías editables (`includeArchived`); alta `{ name }`; editar `name` y `active` |
| `GET /exercise-equipment` · `POST` · `PATCH /:id` | Equipos, misma forma y reglas que las categorías |
| `GET /exercises` | Paginada; filtros `categoryId`, `equipmentId`, `search`, `includeArchived` |
| `POST /exercises` · `GET /exercises/:id` · `PATCH /exercises/:id` | Alta `{ name, categoryId, equipmentId }`, detalle y edición (incluye archivar) |
| `PUT /exercises/:id/image` · `DELETE /exercises/:id/image` | Sube o reemplaza la foto (multipart, campo `image`) · la quita. Responde con el ejercicio |
| `GET /foods` · `POST` · `PATCH /:id` · `DELETE /:id` | Lista y autocompletar (`search`, `page`, `limit` ≤ 50) · alta · edición · borrado real |
| `PUT /settings/logo` · `DELETE /settings/logo` | Sube o reemplaza el logo (campo `logo`) · lo quita. Responde con `SettingsDto` |

- **Subidas por la API:** `multer` en memoria (un solo archivo, sin campos de texto) → verificación de los bytes reales (JPEG, PNG, WebP, GIF; el MIME declarado no basta) → SDK de Cloudinary. El navegador nunca habla con Cloudinary y las respuestas solo llevan la `url`. Ejercicio: JPG/PNG/WebP hasta 2 MB y GIF hasta 5 MB. Logo: PNG/JPG/WebP hasta 2 MB, sin SVG. Peso excesivo → 413; tipo inválido o sin archivo → 400.
- **Límite de subidas:** 20 cada 15 min por IP, compartido entre la foto del ejercicio y el logo.
- **Reemplazo:** se verifica que exista el registro (404 antes de subir) → se sube la nueva → se guarda → se borra la anterior (si borrar falla solo se registra un aviso con el `publicId`). Si falla la escritura, se borra la recién subida.
- **Categorías, equipos y ejercicios se archivan, no se borran.** No se pueden crear ni mover ejercicios a una categoría o equipo archivado (400). Nombres únicos sin distinguir mayúsculas ni acentos (409).
- **Alimentos:** borrado real (los planes guardan el nombre como texto). `foodService.saveIfMissing` queda listo para que B5 guarde solo los alimentos nuevos de una dieta; no tiene ruta HTTP.
- **Auditoría** (solo ids, nombres de campo y conteos; nunca nombres, URLs ni `publicId`): `exercise_category.*`, `exercise_equipment.*`, `exercise.created|updated|image_updated|image_removed`, `food.*`, `settings.logo_updated|logo_removed`, `library.seeded`.

### Catálogo base de prueba (`seed-defaults`)

Siembra 12 categorías (grupos musculares), 8 equipos y 36 ejercicios de ejemplo, sin fotos, y desde B6 también las 5 etiquetas de agenda (Primera consulta, Seguimiento, Actualizar rutina, Actualizar dieta y Pendiente). Es idempotente: no duplica, no pisa lo que ella editó ni revive lo que archivó, y salta los ejemplos cuyo nombre ya usa un ejercicio propio. Imprime `Listo: N categorías, N equipos y N ejercicios nuevos (N omitidos) y N etiquetas de agenda nuevas.`. No necesita Cloudinary.

```bash
# Desarrollo
pnpm --filter @app/api seed-defaults

# Producción (imagen compilada, desde /app/apps/api con las variables del servicio)
node dist/scripts/seedDefaults.js
```

Las fotos las sube ella al crear el ejercicio: no hay banco de imágenes con licencia clara para reventa (ver `docs/TODO.md`).

## Planes y plantillas (B5)

Rutas privadas (sesión, `Cache-Control: no-store`), bajo `/api/v1`. El cuerpo admite hasta 128 kb en estas rutas.

| Método y ruta | Qué hace |
|---|---|
| `GET /patients/:id/plans` · `POST /patients/:id/plans` | Historial del paciente (resúmenes, `startDate` descendente) · crea un borrador `{ title, startDate, endDate, routineTemplateId?, dietTemplateId? }` |
| `GET /plans/:id` · `PATCH /plans/:id` · `DELETE /plans/:id` | Detalle · edita `title`, fechas, `routine` y `diet` (cada sección se reemplaza completa) · borrado real |
| `GET /plans/:id/weeks/:weekNumber` | Semana efectiva: semana base más excepciones (404 si la semana no existe) |
| `POST /plans/:id/activate` · `POST /plans/:id/archive` | Ciclo de estados; activar archiva el plan activo anterior |
| `POST /plans/:id/duplicate` | `{ startDate, endDate, title? }` → borrador nuevo con semana base y dieta, sin excepciones |
| `POST /plans/:id/apply-template` | `{ kind: 'routine' \| 'diet', templateId }` → reemplaza esa sección con una copia |
| `GET /routine-templates` · `POST` · `GET\|PATCH\|DELETE /:id` | Plantillas de rutina `{ name, baseWeek }`; lista con `search`, `page`, `limit` |
| `GET /diet-templates` · `POST` · `GET\|PATCH\|DELETE /:id` | Plantillas de dieta `{ name, days, notes }` |

- **Cifrado:** rutina y dieta viven en un blob `content` cifrado; título, fechas y estado van en claro. Las respuestas nunca traen el blob.
- **Series (B10c-1):** cada ejercicio lleva `series: [{ type, reps, load }]` (de 1 a 20; `type` es `warmup`, `working`, `failure` o `drop`, y si no se manda es `working`) y `rest` en segundos enteros de 0 a 600, o `null` si no se indica.
- **Datos anteriores:** `pnpm --filter @app/api migrate-routine-sets` (en la imagen, `node dist/scripts/migrateRoutineSets.js`) convierte plantillas y planes guardados antes de B10c-1. Se corre una vez antes de levantar la versión nueva; repetirlo no cambia nada. Un descanso que no se puede leer con certeza queda en la nota del ejercicio. Si algo no se convierte, termina con error y se vuelve a correr.
- **Snapshots:** el cliente solo manda `exerciseId`; el servidor guarda el nombre del ejercicio, de su categoría y de su equipo en cada ejercicio del plan.
- **Un solo plan activo por paciente.** Un plan activo cuyo `endDate` ya pasó se marca `isExpired`, no se archiva solo. Un plan archivado no se edita (409), pero sí se duplica y se borra.
- **Copia profunda:** crear o aplicar desde plantilla copia el contenido; editar o borrar la plantilla después no toca los planes, ni al revés. Lo mismo entre un plan y su duplicado.
- **Duración:** de 1 a 182 días. La semana 1 empieza el día de `startDate`.
- **Alimentos:** al guardar una dieta, los alimentos nuevos se agregan a la biblioteca con su porción (sin pisar los existentes).
- **Cascada:** borrar a un paciente inactivo purga sus planes.
- **Auditoría** (solo ids, nombres de campo y conteos; nunca títulos, nombres ni alimentos): `plan.created|updated|activated|archived|duplicated|template_applied|deleted`, `routine_template.*`, `diet_template.*`.

## Agenda y cobros (B6)

Rutas privadas (sesión, `Cache-Control: no-store`), bajo `/api/v1`:

| Método y ruta | Qué hace |
|---|---|
| `GET /calendar-labels` · `POST` · `PATCH /:id` | Etiquetas de la agenda (`includeArchived`); alta `{ name, color }`; editar `name`, `color` y `active` |
| `GET /calendar-events?from=&to=` | Agenda por rango para FullCalendar: días `YYYY-MM-DD` en Mexico City, ambos incluidos, máximo 62 días, tope de 1000 eventos, orden `startAt` ascendente. Filtros opcionales `kind` y `patientId` |
| `POST /calendar-events` | Crea una cita `{ kind: 'appointment', patientId, labelId, startAt, endAt, title?, notes?, feeCents? }` o una tarea `{ kind: 'task', labelId, title, notes?, patientId?, date \| startAt }` |
| `GET\|PATCH\|DELETE /calendar-events/:id` | Detalle · edición parcial (`labelId`, `title`, `notes`, `feeCents`; en tareas también `date \| startAt`) · borrado real en cualquier estado |
| `POST /calendar-events/:id/status` | `{ status }` → cambia el estado de la cita o de la tarea |
| `POST /calendar-events/:id/reschedule` | `{ startAt, endAt }` → la misma cita con nueva fecha; vuelve a `pending_confirmation` |
| `POST /calendar-events/:id/payment` | `{ status: 'paid' \| 'pending' }` → anota el cobro (solo citas) |
| `GET /patients/:id/events` | Historial del paciente (citas y tareas, `startAt` descendente) con `page` y `limit` |
| `GET /patients/:id/balance` | `{ pendingCents, pendingCount }`: citas atendidas sin pagar |
| `GET /charges` | Cobros con filtros `status` (`pending` \| `paid`), `patientId`, `from`, `to`, `page`, `limit` |

- **Estados de la cita:** `pending_confirmation` → `confirmed` \| `attended` \| `cancelled` \| `no_show`; `confirmed` → `attended` \| `cancelled` \| `no_show`. Los tres últimos se pueden regresar a `confirmed` para corregir un error, esté o no pagada. Mismo estado u otro salto → 409. `attended` y `no_show` exigen que la cita ya haya empezado (409 "Esta cita todavía no empieza."). Si otra petición cambió el estado antes, 409. Las tareas alternan libremente entre `open` y `done`.
- **Reagendar:** misma cita, nueva fecha; vuelve a dejar pendientes todos los avisos y conserva el cobro. Permitido desde cualquier estado menos `attended` (409).
- **Tiempo:** se guarda en UTC. Los instantes llegan en ISO 8601 con zona (`Z` o `±hh:mm`); sin zona → 400. Una tarea de todo el día manda `date` y queda en la medianoche de ese día en Mexico City, con `allDay: true` y `endAt: null`. Una cita dura entre 5 minutos y 8 horas. No se revisan traslapes. Un evento que cruza la medianoche aparece solo el día en que empieza.
- **Cobro solo como registro:** el pago ocurre fuera del sistema; aquí se anota el monto (`feeCents`, centavos MXN, por defecto `Settings.defaultFeeCents`) y `paid`/`pending`. El monto no se edita mientras la cita está pagada (409). Saldo y cobros pendientes = **solo citas atendidas sin pagar** con monto mayor a 0; canceladas y "no asistió" no suman. Las tareas no llevan cobro.
- **Forma de `GET /charges`:** a diferencia de las otras listas (donde `meta` va al nivel de arriba), aquí `data = { items, meta, pendingCents }`. `pendingCents` suma lo pendiente del filtro. Cada fila trae el nombre del paciente y **no** el título (no se descifra).
- **Cifrado:** título y notas van en un solo blob `content` (`clinical`, AAD `calendarEvent:<id>:content`); las respuestas nunca lo traen. Quedan en claro `kind`, `labelId`, `patientId`, fechas, `allDay`, `status`, `feeCents`, `paymentStatus`, `paidAt` y las marcas de `reminder`.
- **Etiquetas:** se archivan, no se borran; no se puede crear un evento con una etiqueta archivada (400), pero sí editar uno que ya la tenía. Nombre único sin distinguir mayúsculas ni acentos (409). Las 5 semillas se cargan con `seed-defaults`.
- **Cascada:** borrar a un paciente inactivo borra todos sus eventos (citas y tareas ligadas a él); las tareas sin paciente no se tocan.
- **Auditoría** (módulo `calendar`, solo ids, nombres de campo y estados; nunca títulos, notas ni montos): `calendar_event.created|updated|status_changed|rescheduled|payment_marked|deleted`, `calendar_label.created|updated|seeded`.

- No se agenda en días pasados (hora de Ciudad de México): ni citas nuevas o reagendadas ni tareas nuevas o movidas.
  Lo que ya pasó se puede ver y marcar (asistencia y cobro).

## Recordatorios (B7)

Telegram es **solo para ella**: ahí le llegan los avisos de su agenda. A los pacientes se les escribe por WhatsApp desde su propio teléfono, con enlaces `wa.me` que abren el mensaje ya escrito (gratis, sin la API de Meta).

| Método y ruta | Guard | Qué hace |
|---|---|---|
| `GET /telegram` | sesión | `{ configured, linked, linkedAt }` |
| `POST /telegram/link` | sesión | `{ url, expiresAt }`: enlace `t.me` de un solo uso, 10 min (409 sin configuración) |
| `DELETE /telegram/link` | sesión | Desvincula y anula el enlace pendiente (idempotente) |
| `POST /telegram/webhook` | header secreto, 60/min por IP | Lo llama Telegram: `/start <token>` vincula (nunca reemplaza un chat ya vinculado: primero hay que desvincular), `/stop` desvincula. Secreto malo → 401; sin configuración → 404 |
| `GET /calendar-events/:id/whatsapp-link` | sesión | `{ url }` con el recordatorio de esa cita (409 en tareas) |
| `PATCH /settings` | sesión | Además: `dailyDigestHour` (0–23, 7) y `appointmentLeadMinutes` (5–120, 30) |

| Aviso que recibe ella | Cuándo | Botón de WhatsApp |
|---|---|---|
| Resumen del día | A la hora `dailyDigestHour` | No |
| Recordar al paciente | 24 h y 2 h antes de la cita | Sí |
| Su próxima cita | `appointmentLeadMinutes` antes | No |
| Pendiente con hora | A la hora de la tarea | No |

- **Tolerancia:** cada aviso sale en su momento o hasta 1 h tarde (el de "su próxima cita", nunca después de que empiece). Pasado eso se omite.
- **Solo avisan** las citas `pending_confirmation` y `confirmed` y las tareas abiertas con hora (el resumen incluye además las atendidas y las de todo el día).
- **Contenido:** hora, nombre del paciente y etiqueta. Nunca título, notas ni datos de salud.
- **El botón de Telegram contiene el teléfono del paciente y el texto del mensaje** (así funciona `wa.me`): quedan en los servidores de Telegram.
- **Mensaje de WhatsApp:** `waMessageTemplate` admite `{nombre}`, `{fecha}`, `{hora}` y `{consultorio}`; vacío usa el texto por defecto.
- **Sin duplicados:** cada aviso se reclama en la base antes de enviarse; si el envío falla se libera y se reintenta. Si ella bloquea el bot, se desvincula el chat.
- **Auditoría** (solo ids y nombres de campo; nunca `chatId`, token ni teléfono): `telegram.link_generated|linked|unlinked`, `calendar_event.whatsapp_link_generated`.

### Alta del bot

1. En Telegram, con `@BotFather`: `/newbot`. Anotar el token y el usuario del bot.
2. Poner las tres variables en el servicio (secreto con `openssl rand -hex 32`) y desplegar.
3. Registrar el webhook (una vez por despliegue):

```bash
# Desarrollo (necesita una URL https pública)
pnpm --filter @app/api telegram-webhook set https://<dominio-api>/api/v1/telegram/webhook
pnpm --filter @app/api telegram-webhook info    # o delete

# Producción (imagen compilada, desde /app/apps/api con las variables del servicio)
node dist/scripts/telegramWebhook.js set https://<dominio-api>/api/v1/telegram/webhook
```

4. Ella genera el enlace desde el CRM (`POST /telegram/link`, QR en F6), lo abre en su teléfono y pulsa **Iniciar**.

## PDF e Inicio (B8)

Rutas privadas (sesión, `Cache-Control: no-store`), bajo `/api/v1`:

| Método y ruta | Qué hace |
|---|---|
| `GET /plans/:id/pdf` | PDF que ella le manda al paciente: progreso, dieta y rutina de ese plan |
| `GET /patients/:id/record.pdf` | Expediente completo, **con campos clínicos** (es su copia interna) |
| `GET /patients/:id/measurements/export.pdf` | Historial de seguimiento: todas las mediciones y el cambio de la primera a la última |
| `GET /overview` | Inicio: `{ date, appointments, tasks, pendingCharges: { items, count, totalCents }, plansToRenew }` |

- **PDF del paciente** (carta): página 1 vertical con sus datos y las métricas clave de la consulta anterior contra la actual; página 2 horizontal con la dieta en calendario; página 3 horizontal con la rutina semanal y sus excepciones. La dieta y la rutina se ajustan a una hoja (aprietan márgenes y bajan la letra hasta un mínimo); si aun así no caben, siguen en otra. Una sección vacía no genera página. Sin fotos ni datos clínicos.
- **Descarga:** `application/pdf` como adjunto (`plan-`, `expediente-` o `seguimiento-AAAA-MM-DD.pdf`, sin el nombre del paciente). Se genera al pedirlo; no se guarda ni hay enlaces públicos.
- **Límite:** 20 PDF cada 15 min por IP, compartido entre los tres.
- **Marca:** usa `clinicName`, `primaryColor` y el logo de Ajustes. El logo solo se descarga de `res.cloudinary.com` por `https` (5 s, 2 MB, sin redirecciones); si falla, el PDF sale sin logo.
- **Inicio:** citas y pendientes de hoy (Mexico City), los 10 cobros pendientes más recientes con el total, y hasta 50 planes por renovar: de cada paciente activo cuenta el plan que termina más tarde, si vence en 7 días o ya venció.
- **Métricas base nuevas:** metabolismo basal y calorías diarias (kcal), disponibles en formularios, CSV y PDF.
- **Dependencias nuevas:** `@react-pdf/renderer` y `react` (sin Chromium). Tipografías Barlow y Barlow Condensed (OFL) en `apps/api/assets/fonts`; el Dockerfile las copia a la imagen.
- **Auditoría** (módulo `exports`, solo ids y conteos): `export.plan_pdf`, `export.patient_record_pdf`, `export.measurements_pdf`.

## Acceso del paciente a la libreta (B10a)

| Ruta (`/api/v1`) | Quién | Qué hace |
|---|---|---|
| `GET /patients/:id/portal-access` · `DELETE …` | sesión de ella | Estado y vencimiento · revoca |
| `POST /patients/:id/portal-access/invitation` | sesión de ella | `{ url, expiresAt }`; anula PIN, celular y sesiones anteriores |
| `POST /portal/invitations/:token/accept` | límite por IP | Con `{ pin }` crea el PIN, reconoce el celular y abre sesión |
| `POST /portal/login` | celular reconocido | Con `{ pin }` abre sesión |
| `POST /portal/refresh` · `POST /portal/logout` | cookie del portal | Renueva · cierra (el celular sigue reconocido) |
| `GET /portal/me` · `GET /portal/week?week=` | sesión del paciente | Nombre y vencimiento · rutina del plan activo |

- El acceso dura hasta el final del día de la siguiente cita, con tope de 60 días. Tras 7 días sin uso pide el PIN.
- Respuestas del portal: `401` basta el PIN · `403` hace falta una invitación nueva · `423` bloqueado (5 PIN fallidos).
- Cookies `portal_*` con `Path=/api/v1/portal`; las sesiones de un lado no sirven en el otro.
- La web atiende el enlace en `/mi-libreta/invitacion/:token` y debe usar `Referrer-Policy: no-referrer`.
- **Cierre definitivo** (`status: 'ended'` con `endReason`): al vencer el acceso (`expired`), al desactivar al
  paciente (`patient_inactive`) o al publicar un aviso nuevo (`consent`). Mover la cita, reactivar o volver a
  aceptar no lo devuelve: hace falta una invitación nueva.
- La bitácora registra `portal_access.invited`, `.revoked`, `.locked` y `.ended`, sin PIN ni tokens.

## Libreta de entrenamiento (B10b)

| Ruta | Quién | Qué hace |
|---|---|---|
| `GET /portal/workout-logs?from=&to=` | sesión del paciente | Sus registros de los últimos 30 días |
| `GET /portal/workout-logs/:date` | sesión del paciente | `{ log }` de ese día, o `null` |
| `PUT /portal/workout-logs/:date` | sesión del paciente | Crea o corrige (últimos 7 días): `{ version, sessionDay, exercises }` |
| `GET /patients/:id/workout-logs?from=&to=` | sesión de ella | Por defecto 30 días; máximo 92 |
| `GET /patients/:id/workout-logs/:logId` | sesión de ella | Un registro |
| `PUT /patients/:id/workout-logs/:logId/comments` | sesión de ella | `{ version, comments: [{ exerciseIndex, setIndex, coachComment }] }` |

- `version: 0` crea el registro. Guardar sobre una versión vieja responde `409`.
- `setIndex: null` comenta el ejercicio; `coachComment: ''` borra el comentario.
- Cada ejercicio y cada serie guardados traen un `id`. Al corregir, la web debe **devolverlo**: así el comentario se
  queda en su serie aunque se reordenen. Sin `id` cuenta como nuevo; un `id` desconocido o repetido responde `400`.
- Estas rutas aceptan cuerpos de hasta 768 kb (el resto de la API, 10 kb salvo las excepciones de `app.ts`).
- Los nombres salen del plan, no del cliente. El paciente no puede escribir comentarios de ella ni quitar una serie
  o un ejercicio ya comentado.
- El contenido va cifrado (`clinical`) y se borra con el paciente. La bitácora solo guarda `workout_log.commented`
  con la fecha y cuántos fueron, nunca el texto.

## Despliegue en Railway

1. **Atlas:** cluster, usuario dedicado `readWrite` en su base, URI con el nombre de base y la contraseña codificada. El plan gratuito **no tiene respaldos**: decidir antes de cargar pacientes reales (ver `docs/TODO.md`).
2. **Secretos:** generarlos con `openssl rand -base64 48` y pegarlos en el panel de Railway; nunca por chat ni en el repo.
3. **Servicio `api`:** Root Directory `/` (vacío), variable `RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile`, Custom Start Command **vacío**, healthcheck `/api/v1/health/ready`, una sola réplica.
4. Hacer **push** de todo lo que el build necesita antes de desplegar: Railway construye lo que hay en GitHub, no tu copia local.
5. Tras el primer despliegue, enviar al dominio de la web un login fallido con `X-Real-IP` y `X-Forwarded-For` inventados y confirmar en `AuditLog` que se guardó tu IP real (ver `CLIENT_IP_HEADER`).

- Los índices de todos los modelos se crean al arrancar; si uno no se puede crear (p. ej. datos duplicados), la API no levanta.
- La imagen fija `APP_RUNTIME=container`: dentro del contenedor solo arranca con `NODE_ENV=production`.

## Pruebas

```bash
pnpm test
```

Las pruebas de la bitácora usan `mongodb-memory-server`, que descarga un binario de `mongod` la primera vez.

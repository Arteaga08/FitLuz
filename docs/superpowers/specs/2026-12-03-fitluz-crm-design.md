# FitLuz — CRM para nutrióloga · Diseño del sistema

## Contexto

Una nutrióloga que arma dietas y rutinas a distancia (no entrena en persona) necesita un CRM web para llevar el expediente y el progreso de sus pacientes, armar planes de rutina y dieta, agendar consultas y tareas, anotar cobros y mandar recordatorios. Hay una sola usuaria y los pacientes no entran al sistema (cambio en estudio: `2026-12-07-workout-log-design.md`). La interfaz es en español (México), con zona horaria America/Mexico_City y moneda MXN. Se manejan datos de salud, que la LFPDPPP clasifica como datos personales sensibles. El repo está vacío (solo README). Es una tarea **grande/crítica**, así que aplica el flujo completo de los estándares.

## Decisiones tomadas con el usuario

| Tema | Decisión |
|---|---|
| Stack | Monorepo pnpm de la casa: `apps/api` (Express 5 + TS estricto), `apps/web` (Next.js App Router + Tailwind v4), `packages/shared` (contrato de tipos y enums). MongoDB Atlas **M0 gratuito** para arrancar. Railway (api + web). Cloudinary para las imágenes de ejercicios. Vitest + supertest + mongodb-memory-server. |
| Correo | **Sin Resend.** La contraseña se recupera por consola con un script (`reset-password`) que corre Manuel. El PDF se manda con el menú Compartir del sistema o descargándolo. |
| Duración del plan | Variable (2 semanas, un mes…), con `startDate` y `endDate`. |
| Rutina | Se define una **semana base** que se repite durante todo el plan. Si una semana concreta cambia (p. ej. semana 3, miércoles), se modifica solo ese entrenamiento como **excepción**; las demás semanas siguen la base. |
| Dieta | **Menú por día de la semana** (lunes a domingo), con comidas en texto libre (alimento + porción + notas). Los alimentos se **guardan** para reutilizarlos con autocompletado. |
| Plantillas | Plantillas de rutina (semana base) y de dieta (menú semanal). Al asignar una se hace una copia profunda al plan; editar la plantilla no toca planes ya creados. |
| PDF por WhatsApp/correo | Descarga + **Web Share API** (en el celular, el PDF va adjunto a WhatsApp, Mail, etc.). Respaldo en escritorio: descarga + enlace `wa.me` con texto prellenado. Sin enlaces públicos al PDF. |
| Consentimiento | **Enlace de aceptación** único por paciente: se guardan la fecha, la versión del aviso, la IP y el user-agent. |
| Cobros | Sin paquetes. Cada cita guarda **cuánto se cobra** (MXN) y si está **pagada o pendiente**. El saldo del paciente es la suma de lo pendiente. Solo registro, sin cobro en línea. |
| Agenda | **Etiquetas libres con color** que ella crea (Primera consulta, Seguimiento, Actualizar rutina…), con las 5 del brief precargadas. **Estado aparte** en las citas: por confirmar, confirmada, atendida, cancelada, no asistió. Cancelada y no asistió se pintan de rojo y por confirmar lleva borde amarillo, sin importar la etiqueta. Tipos de evento: `appointment` y `task` (pendiente). |
| Seguimiento | Báscula completa: peso (obligatorio), % de grasa, grasa visceral, masa muscular (kg), % de músculo, edad corporal, metabolismo basal (kcal) y calorías diarias (kcal). Cinta: cintura, cadera, pecho, brazo, muslo y pantorrilla. **Métricas personalizadas** guardadas como definiciones reutilizables. IMC automático. Ella captura los datos que el paciente le reporta. |
| Estatura | Vive en el expediente y es editable. Cada registro guarda una copia de la estatura vigente, para que el IMC histórico no cambie. |
| 2FA | TOTP **obligatorio** para su cuenta. |
| Marca | No hay logo, paleta ni tipografía. Se definen con `impeccable` al llegar al shell web, y el logo se sube después desde Ajustes. Mientras tanto se usa un logotipo provisional en texto. |

## Producto vendible: un despliegue por cliente (white-label)

El sistema se vende como software personalizado, no como SaaS. Decisión: **single-tenant, un despliegue por cliente**.

- Cada cliente tiene su propio proyecto en Railway, su base en Atlas, su bot de Telegram, su Cloudinary y sus secretos. Los modelos no llevan `tenantId`.
- **Marca en dos niveles.** Despliegue (env): nombre de la app, dominio, usuario del bot. Ajustes (base, editable por la usuaria): logo, nombre del consultorio, color principal, mensaje de WhatsApp, cuota por defecto.
- El logo se sube a Cloudinary y lo usan la interfaz y el PDF. El color principal se inyecta como variable CSS; tipografías y resto de la paleta son un set fijo definido en D1.
- **Cero marca en el código**: sin "FitLuz" en componentes ni textos. Los textos de la interfaz viven en un único archivo es-MX con marcador `{brand}`. Scope de paquetes neutro (`@app/*`).
- El aviso de privacidad es por cliente (cada uno es su propio responsable de los datos).
- `bootstrap-client` (P1) deja un alta repetible: crea la usuaria, siembra catálogo base, etiquetas de calendario y métricas, y deja un aviso de privacidad vacío por publicar.
- Límite: cubre vender a otra nutrióloga o a un entrenador cambiando solo marca. Otro rubro (psicología, fisioterapia) cambia el modelo de datos y los textos, y es trabajo aparte.

## Arquitectura

```
apps/api/src/
  config/      env (loadEnv fail-fast), db (retry/backoff, dbName explícito), cors, logger (pino con redacción), cloudinary
  routes/ controllers/ services/ models/ validators/ middlewares/ utils/   ← capas de los estándares
  integrations/
    notifier/  NotifierPort → TelegramNotifier | StubNotifier (factory por env; fail-soft)
    storage/   StoragePort → CloudinaryStorage | StubStorage
    logo/      fetchLogo (baja el logo para los PDF; solo Cloudinary por https)
  pdf/         documentos y componentes de los PDF (@react-pdf/renderer, sin Chromium)
  jobs/        scheduler (setInterval de 60 s → reminderJob y dailyDigest, instancia única)
  scripts/     create-admin, reset-password, reset-2fa, sync-indexes, seed-defaults
  app.ts (buildApp) / server.ts
apps/web/src/
  app/(auth)/login · app/(app)/… (layout server-side con guard contra /auth/me, noindex)
  app/consentimiento/[token] · app/aviso-de-privacidad   ← únicas rutas públicas
  components/ui (set del DASHBOARD_GUIDELINES) · components/<módulo>/ · hooks/ · lib/config.ts
packages/shared/  enums (AppointmentStatus, Weekday…), ApiResponse, DTOs
```

La cadena de middleware es la de los estándares: helmet → cors → json de 64 kb solo para el webhook de Telegram → json(10kb) → cookieParser → mongoSanitize → sanitizeInput (xss) → verifyOrigin → rateLimit → routers (validate + protect) → notFound → errorHandler. Toda la API (salvo auth, health, consentimiento público y webhook) va detrás de `router.use(protect)`. No hay roles, porque hay una sola usuaria.

## Modelo de datos (MongoDB)

- **User**: email, password (bcrypt 12, `select:false`), twoFactor{secret cifrado AES-256-GCM `select:false`, enabled}. Se crea solo por script.
- **RefreshToken**: hash, expiresAt (TTL), rotación atómica. El access token va en una cookie HttpOnly de corta duración (~15 min).
- **Patient**: firstName, lastName, phone (E.164), email?, birthDate, sex, heightCm, goal, status `active|inactive`, tagIds[], **campos clínicos cifrados** (injuries, allergies, conditions, notes) con util AES-256-GCM en la capa de servicio (no se buscan), consentStatus (derivado del último Consent). La búsqueda es por nombre y teléfono (regex escapado) más filtros de etiqueta y estado, con paginación (`parseListQuery`).
- **Tag** (pacientes) y **CalendarLabel** (agenda, B6): name, nameKey único, color hex, active, seedKey?. Las etiquetas de agenda se archivan, no se borran. Se precargan 5 con `seed-defaults`: Primera consulta, Seguimiento, Actualizar rutina, Actualizar dieta y Pendiente.
- **MetricDefinition**: key, label, unit, builtin|custom, active. Las métricas base viven en código (`config/tracking.ts`); en la base solo están las personalizadas.
- **Measurement**: patientId, date, heightCmSnapshot, weightKg, bmi (calculado en el servidor, nunca desde el cliente), bodyFatPct, visceralFat, muscleMassKg, musclePct, bodyAge, basalMetabolismKcal, dailyCaloriesKcal, tape{waist,hip,chest,arm,thigh,calf}, custom[{definitionId, value}], notes. Índice `{patientId, date}`.
- **ExerciseCategory** / **ExerciseEquipment** (B4): name, nameKey único, active, seedKey?. Editables por ella (reemplazan a los enums `MuscleGroup`/`Equipment`); se archivan, no se borran.
- **Exercise**: name (es), categoryId, equipmentId, image{url, publicId}|null (sin foto se muestra el ícono de su categoría), isCustom, active. Viene con un catálogo base de prueba (`seed-defaults`, sin fotos) y ella agrega los suyos y sube sus fotos; se archivan, no se borran.
- **Food**: name, defaultPortion: el catálogo propio para autocompletar.
- **Plan**: patientId, title, startDate, endDate, status `draft|active|archived`, copiedFromPlanId?, templateRefs?. El contenido va cifrado en un solo blob `content` (`clinical`): routine{baseWeek:[{weekday, title, exercises:[{exerciseId, nameSnapshot, categoryNameSnapshot, equipmentNameSnapshot, sets, reps, load, rest, notes}]}], overrides:[{weekNumber, weekday, session|null}]} y diet{days:[{weekday, meals:[{name, items:[{foodName, portion}], notes}]}], notes}. Un solo plan activo por paciente (activar archiva el anterior); se puede borrar cualquier plan; duplicar copia semana base y dieta sin excepciones; aplicar plantilla reemplaza la sección. La semana efectiva se resuelve en una función pura (`resolveWeek(plan, n)`: base + excepciones). El historial del paciente es la lista de sus planes.
- **RoutineTemplate** / **DietTemplate**: misma forma que `routine.baseWeek` y `diet.days`. Asignar = copia profunda.
- **CalendarEvent** (B6): kind `appointment|task`, labelId, patientId? (obligatorio en citas), startAt (UTC), endAt (`null` en tareas), allDay, status (cita: `pending_confirmation|confirmed|attended|cancelled|no_show`; tarea: `open|done`), feeCents? y paymentStatus `paid|pending` solo en citas, paidAt, reminder{dayBeforeSentAt, twoHoursSentAt, leadSentAt, taskStartSentAt}. Título y notas van cifrados en un solo blob `content` (`clinical`, AAD `calendarEvent:<id>:content`); el resto queda en claro. Las transiciones se validan en una función pura y el servicio las aplica con actualización condicional. Los estados terminales (`attended`, `cancelled`, `no_show`) se pueden regresar a `confirmed` para corregir un error. Reagendar es la misma cita con nueva fecha: vuelve a `pending_confirmation`, limpia las marcas de `reminder` y no se permite desde `attended`. El cobro es solo un registro (el pago ocurre fuera del sistema) y el saldo son las citas atendidas sin pagar con monto mayor a 0. Una tarea de todo el día guarda la medianoche de su día en America/Mexico_City. Borrar al paciente borra sus eventos.
- **Settings** (singleton por secciones): practitionerName, logo (editable desde B4 con `PUT|DELETE /settings/logo`; el `publicId` no sale en el DTO), defaultFeeCents, waMessageTemplate.
- **PrivacyNotice** (versionado: versión, texto, publishedAt) · **ConsentToken** / **TelegramLinkToken** (hash del token CSPRNG, un solo uso, TTL; el de Telegram es único porque solo ella se vincula) · **TelegramLink** (el chat de ella) · **DigestRun** (un resumen por día) · **Consent** (append-only: patientId, noticeVersion, acceptedAt, ip, userAgent).
- **AuditLog** append-only y best-effort: crear, editar o borrar expediente, plan o medición; exportar PDF; generar enlaces. Sin datos clínicos en los snapshots.

Fechas en UTC; cálculo y despliegue en America/Mexico_City (`date-fns-tz`). Dinero en centavos enteros, formateado con `Intl.NumberFormat('es-MX', {currency:'MXN'})`.

## Módulos (UI en español)

1. **Inicio** (composición, se construye al final): citas de hoy, pendientes de hoy, cobros pendientes (citas atendidas sin pagar) y planes por renovar (`endDate` en los próximos 7 días o ya vencido sin plan más reciente).
2. **Pacientes**: lista con buscador, etiquetas y filtro activo/inactivo; expediente por pestañas: Datos · Seguimiento · Planes · Citas y cobros · Consentimiento.
3. **Seguimiento**: alta de registro, gráficas por métrica (Recharts, siguiendo la skill `dataviz`) y comparación entre dos fechas (tabla con diferencias).
4. **Planes**: editor de semana base, excepciones por semana y menú por día, más "Duplicar plan anterior" (crea un borrador con fechas nuevas), "Aplicar plantilla", historial y exportar a PDF con logo.
5. **Plantillas** de rutina y de dieta.
6. **Biblioteca de ejercicios**: filtros por grupo muscular y equipo, alta de ejercicios propios con imagen (multer en memoria con límite de tamaño y verificación de bytes reales → Cloudinary); sin imagen se muestra el ícono de su categoría.
7. **Agenda**: FullCalendar (núcleo MIT, locale `es`) con vistas mes, semana y día; color según etiqueta y estado; alta rápida de cita o pendiente; gestión de etiquetas.
8. **Cobros**: listado de citas con monto, filtro pagado/pendiente, marcar como pagado y saldo por paciente.
9. **Recordatorios**: Telegram solo para la nutrióloga (deep link `t.me/<bot>?start=<token>` más un QR) con los avisos de su agenda; a los pacientes se les escribe por WhatsApp (`wa.me`).

## Integraciones

- **Telegram** (solo ella): el webhook `POST /api/v1/telegram/webhook` verifica el header `X-Telegram-Bot-Api-Secret-Token`. `/start <token>` vincula su chat (consume el token) y `/stop` lo desvincula. Le llegan el resumen del día, el aviso antes de cada cita, los pendientes con hora y, 24 h y 2 h antes de cada cita, un botón de WhatsApp para recordar al paciente. Cada aviso se **reclama de forma atómica** antes de enviarse y tolera hasta 1 h de retraso. Los mensajes llevan hora, nombre y etiqueta: **cero datos de salud**. Sin las variables `TELEGRAM_*` no se envía nada.
- **WhatsApp**: enlace `wa.me/<E.164>?text=` con plantilla editable desde Ajustes, sin datos de salud.
- **PDF** (`@react-pdf/renderer`; tres documentos protegidos, generados bajo demanda, con logo y color del consultorio; nunca se guardan ni se exponen en público). **El estilo se adelantó de D1** (diseño A, aprobado el 2026-12-07).
  - **Plan del paciente** (`GET /api/v1/plans/:id/pdf`), en carta: página 1 vertical con el progreso (consulta anterior contra la actual en peso, IMC, grasa corporal, masa muscular, grasa visceral, metabolismo basal y calorías diarias), página 2 horizontal con la dieta semanal en calendario y página 3 horizontal con la rutina semanal y sus excepciones. La dieta y la rutina se ajustan a una hoja; si no caben ni con la letra mínima, siguen en otra. Sin fotos ni datos clínicos.
  - **Expediente** (`GET /api/v1/patients/:id/record.pdf`), interno: datos, etiquetas, clínicos, consentimiento, última medición, planes y saldo pendiente.
  - **Historial de seguimiento** (`GET /api/v1/patients/:id/measurements/export.pdf`): todas las métricas con datos por fecha y el cambio de la primera a la última; las notas quedan en el CSV.

## Seguridad (estándares completos y adicionales por datos sensibles)

Todo el checklist de `BACKEND_SECURITY_GUIDELINES.md`: JWT en cookie HttpOnly con SameSite=strict y secure configurable por env, refresh rotativo, bcrypt, **TOTP obligatorio**, login 5/15 min, Joi `stripUnknown`, sanitización NoSQL y XSS recursiva, verifyOrigin + CORS con la misma whitelist, helmet, errorHandler sin stack en producción, pino sin PII, `loadEnv` fail-fast (`JWT_SECRET` y `ENCRYPTION_KEY` de 48 caracteres o más, `TELEGRAM_*` opcionales con degradación explícita; `CLOUDINARY_*` van las tres o ninguna y son obligatorias en producción). Además:

- Cifrado de campos clínicos en reposo.
- Respuesta 404 (no 403) ante ids ajenos o inexistentes.
- Rutas públicas (consentimiento y webhook) con rate limit dedicado y respuesta genérica anti-enumeración.
- Expiración por inactividad en el frontend.
- Sentry sin PII, si se activa.
- Aviso de privacidad versionado. **El texto legal lo provee la usuaria o su asesor**; nosotros solo damos la estructura.

## Hitos de implementación: primero backend y seguridad, luego diseño y frontend

Cada hito es su propio ciclo: rama propia → `writing-plans` → TDD donde aplica → `requesting-code-review` → `verification-before-completion` → tú revisas el diff y haces el commit. Un hito no empieza hasta que el anterior está verificado y aprobado.

### Fase A: Backend y seguridad (`apps/api` + `packages/shared`, sin UI)
Cada hito entrega endpoints probados con supertest y la colección de rutas documentada en el README.
- **B0 Fundaciones y seguridad**: monorepo pnpm con scope neutro (`@app/*`), configuración de marca por env, `shared`, `loadEnv`, conexión a la DB, cadena de middleware completa (helmet, cors, sanitizers, verifyOrigin, rate limit), AppError, errorHandler, sendResponse, logger sin PII, health, util de cifrado AES-256-GCM, AuditLog, `parseListQuery`, Dockerfile y runbook.
- **B1 Auth**: login, TOTP obligatorio (setup y enable en dos pasos), refresh rotativo, logout, `/auth/me`, scripts `create-admin`, `reset-password` y `reset-2fa`.
- **B2 Pacientes**: Ajustes (logo, nombre del consultorio, color principal), etiquetas, expediente con campos clínicos cifrados, búsqueda y filtros, aviso de privacidad versionado, tokens y endpoint público de consentimiento.
- **B3 Seguimiento**: definiciones de métricas, mediciones, IMC en el servidor, endpoints de series y de comparación.
  - **Exportaciones (aprobadas)**: CSV de la lista de pacientes (solo datos básicos, sin campos clínicos) e historial de seguimiento en CSV en B3; el PDF del expediente y el PDF del historial pasan a B8 (decidido el 2026-12-04, junto con `@react-pdf/renderer`). Controles: registro en AuditLog sin contenido, sin guardar archivos, protección contra inyección de fórmulas en CSV (UTF-8 con BOM), rate limit y aviso de datos personales. El estilo del PDF se definió en B8.
- **B4 Biblioteca**: categorías y equipos editables, ejercicios (catálogo base de prueba + uploads a Cloudinary), alimentos guardados y subida del logo.
- **B5 Planes y plantillas**: semana base, excepciones, `resolveWeek`, menú por día, duplicar, aplicar plantilla (copia profunda), historial.
- **B6 Agenda y cobros**: etiquetas de calendario, eventos (citas y tareas), transiciones de estado, consulta por rango, cobros y saldo.
- **B7 Recordatorios**: webhook de Telegram, vinculación por token, job idempotente, generador de enlace `wa.me`.
- **B8 PDF e Inicio**: PDF del plan del paciente (diseño adelantado de la fase B), del expediente y del historial de seguimiento, métricas de calorías y endpoint de overview.
- **B9 Revisión de seguridad**: `security-review` y `pnpm audit` sobre el backend completo.

### Fase B: Diseño
- **D1 Dirección visual** con `impeccable` y la skill de taste: paleta, tipografía, tokens re-skineando la base de DASHBOARD_GUIDELINES con un solo color intercambiable, logotipo provisional (el estilo del PDF ya se definió en B8).

### Fase C: Frontend (`apps/web`, consumiendo la API ya terminada)
- **F0** Shell con tema por variables CSS y textos en un único archivo es-MX, login + 2FA, guard contra `/auth/me` y set de componentes UI.
- **F1** Pacientes y expediente, y páginas públicas de aviso y consentimiento.
- **F2** Seguimiento (gráficas y comparación).
- **F3** Biblioteca y plantillas.
- **F4** Editor de planes, PDF y compartir.
- **F5** Agenda y cobros.
- **F6** Recordatorios (QR, botón de WhatsApp) e Inicio.

### Fase D: Producción
- **P1** Script `bootstrap-client`, runbook de alta de cliente (`.env.example`, Railway, Atlas, bot, Cloudinary), hardening final, Dockerfile web y despliegue en Railway (api + web), `sync-indexes` como pre-deploy, decisión sobre los respaldos de Atlas.

**TDD obligatorio en**: auth/2FA/refresh, util de cifrado, cálculo de IMC, `resolveWeek`, inmutabilidad de plantilla a plan y duplicado, transiciones de estado de citas, idempotencia del job de recordatorios, tokens de consentimiento y de Telegram (un solo uso, TTL).

## Deudas y riesgos documentados

- **Atlas M0 no trae respaldos** y aquí habrá expedientes clínicos. Antes de cargar pacientes reales hay que subir a un tier con respaldos o, como mínimo, seguir un runbook de `mongodump` periódico cifrado. Esto se decide antes de producción.
- "Mandar por correo" depende del menú Compartir del dispositivo, no de un envío desde el servidor.
- Rate limit y cron en memoria: el servicio de API debe correr en **una sola réplica**.

## Siguiente paso tras aprobar

1. Crear la rama `feat/b0-foundations`. No se trabaja en `main` y no se hace commit sin tu permiso.
2. Escribir esta spec en `docs/superpowers/specs/2026-12-03-fitluz-crm-design.md` para que la revises. Yo no hago commit: te muestro el diff y tú decides.
3. Invocar `writing-plans` solo para **B0** y ejecutarlo con `senior-backend` + TDD. Al terminar B0 y tras tu aprobación, sigue B1, y así sucesivamente.

## Verificación (por hito y al final)

- `pnpm -r typecheck` (`tsc --noEmit`), `pnpm -r test` (Vitest + supertest + mongodb-memory-server), `pnpm -r build` y `pnpm audit --prod` sin high ni critical.
- En la fase A, cada hito se verifica con tests de integración (supertest) más pruebas puntuales con `curl` contra `pnpm dev`, que se apaga al terminar.
- Recorrido de punta a punta al cerrar la fase C: login con TOTP → crear paciente → enviar enlace de consentimiento y aceptarlo en otra ventana → registrar dos mediciones y comparar → asignar plantilla, editar la plantilla y confirmar que el plan no cambia → excepción en la semana 3 → exportar PDF → crear una cita a 24 h y correr el job con el stub notifier para comprobar un solo envío → marcar atendida con cobro pendiente y verla en Inicio y en Cobros.
- Telegram real con un bot de prueba antes del despliegue. En el despliegue: healthcheck verde y `sync-indexes` como pre-deploy.

# B7 Recordatorios — Implementation Plan

> Plan aprobado por Manuel (2026-12-07) con tres correcciones ya aplicadas. Rama `feat/b7-reminders`, creada desde `main` limpio (B6 ya mergeado: `b56d985`).
>
> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans. Pasos con checkbox (`- [ ]`).
>
> **REGLA DE GIT:** Manuel dio permiso en este proyecto para que Claude haga `git add`, `git commit`, merge y `git push` a `main`, **sin `Co-Authored-By`**. Se commitea al final de cada **bloque** (Checkpoint) en la rama, nunca directo a `main` sin rama. Antes de cada commit se muestra `git status --short` y `git diff --stat`. No se usa `git stash` ni `git reset`. No se agrega nada que no esté en este plan.
>
> **TDD obligatorio** en las tareas 🧪: test que falla → ver el fallo → implementación mínima → ver que pasa.
>
> **Fallo intermitente conocido (B3):** `tests/services/tagService.test.ts` › "audits create, update and delete with ids only". Si reaparece, se reporta a Manuel y **no se arregla** en este hito.

## Context

B0–B6 están en `main` (1100 tests). B7 entrega el backend de los recordatorios. La spec original ponía Telegram para los **pacientes**; en el brainstorming (2026-12-04) Manuel lo cambió:

- **Telegram es solo para ELLA** (la nutrióloga): avisos de su agenda.
- **A los pacientes se les recuerda por WhatsApp, gratis**, con enlaces `wa.me` que abren *su* WhatsApp con el texto escrito. Sin la API de Meta (cobra por mensaje y pide una cuenta Business verificada por cliente).
- El recordatorio al paciente (24 h y 2 h antes) le llega a ella como un Telegram con un botón que abre `wa.me`.

**Goal:** vincular el chat de Telegram de ella, avisarle su agenda (resumen del día, antes de cada cita, pendientes con hora), avisarle cuándo recordar a cada paciente (24 h y 2 h antes) con el enlace de WhatsApp ya armado, y ofrecer ese enlace por cita. Todo idempotente, con tolerancia de 1 h y sin datos de salud.

**Architecture:** igual que B3–B6: `routes → controllers → services → models`, dependencias por parámetro, cableado en `config/container.ts`. Integración detrás de un puerto (`NotifierPort` → `TelegramNotifier` | `StubNotifier`), igual que `StoragePort`. Los trabajos son funciones `runTick(now)` con reloj inyectado, llamadas por un `setInterval` de 60 s que solo arranca en `server.ts`.

**Tech Stack:** Express 5, Mongoose 9, Joi 18, Vitest 5 + supertest + mongodb-memory-server, TS 7. `fetch` nativo de Node 22 para la API de Telegram. **Sin dependencias nuevas** (no `node-cron`, no `node-telegram-bot-api`, no `date-fns-tz`).

**Convenciones:** las de B2–B6: código en inglés, mensajes al usuario en español normal, `export` al final, ≤ ~150 líneas por archivo, `import type`, un test con `pnpm --filter @app/api exec vitest run <archivo>`, nunca se loguea ni audita contenido (solo ids, nombres de campo y conteos), `Cache-Control: no-store` en las rutas privadas y en el webhook, 404 (no 403) con id malformado o inexistente, tests que ordenan `AuditLog` usan `sort({ createdAt: 1, _id: 1 })`, tras cambiar `packages/shared` se corre `pnpm --filter @app/shared build`.

## Decisiones (brainstorming con Manuel, 2026-12-04)

| Tema | Decisión |
|---|---|
| Canal de ella | Un bot de Telegram vinculado a **un solo chat** (el suyo) con deep link `t.me/<bot>?start=<token>`; el QR lo pinta F6. |
| Avisos a ella | (1) **Resumen del día** a las 7:00. (2) **Antes de cada cita**, 30 min. (3) **Pendientes con hora**, a la hora de la tarea. (4) **Recordatorio para el paciente**, a 24 h y a 2 h de la cita, con botón "Enviar recordatorio" (`wa.me`). |
| Horarios | `dailyDigestHour` (0–23, por defecto 7) y `appointmentLeadMinutes` (5–120, por defecto 30), editables en Ajustes. |
| Tolerancia | Cada aviso sale en su momento o **hasta 1 h tarde** (el de "antes de la cita", hasta que empiece). Si ese momento ya pasó por más, el aviso se omite: reagendar a dentro de 10 h no manda el de 24 h y sí el de 2 h. |
| Contenido | Solo nombre del paciente, hora y etiqueta (`10:00 · Ana López · Seguimiento`). **Nunca** título ni notas. Una tarea sin paciente muestra hora y etiqueta. |
| Botón de WhatsApp | La URL lleva el teléfono del paciente y el texto del mensaje dentro del botón de Telegram. Es inherente al híbrido elegido; se documenta en README. |
| Confirmar desde el bot | No: solo avisos. |
| Webhook | Se registra con el script manual `pnpm telegram-webhook set <url> \| delete \| info`. |
| Mensaje de WhatsApp | `Settings.waMessageTemplate` acepta `{nombre}`, `{fecha}`, `{hora}` y `{consultorio}`. Vacía = texto por defecto. Sin datos de salud. |

**Decisiones de diseño (se aprueban con el plan)**
- **Configuración**: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` (≥ 32 caracteres, `[A-Za-z0-9_-]`) y `TELEGRAM_BOT_USERNAME` van **las tres o ninguna**, opcionales en todos los entornos. `env.telegram: { botToken, webhookSecret, botUsername } | null`. Sin ellas: notifier stub (loguea solo la longitud), `POST /telegram/link` → 409 "Los avisos por Telegram no están configurados todavía.", webhook → 404, y el scheduler no arranca.
- **Una sola vinculación**: `TelegramLink` y `TelegramLinkToken` son singletons (`key: 'main'`, único). Vincular de nuevo reemplaza el chat. El token son 64 hex (`generateToken(32)`, cabe en el límite de 64 caracteres de `start`), solo se guarda su hash, un solo uso, TTL de **10 min**, uno vigente a la vez.
- **Webhook**: Telegram firma con el header `X-Telegram-Bot-Api-Secret-Token`, no con HMAC del cuerpo, así que **no hace falta raw body** (la spec lo pedía por error). Se compara con `timingSafeEqual`. Secreto malo → 401 genérico. Secreto bueno → siempre 200 `{ ok: true }`, aunque el update no sirva (Telegram reintenta ante un no-2xx). Solo se procesan mensajes de chats privados con `text`. Limitador propio y `noStore`. `verifyOrigin` lo deja pasar porque Telegram no manda `Origin`.
- **`/start <token>`**: consume el token de forma atómica y guarda el `chatId`; responde "Listo, aquí te llegarán los avisos de tu agenda." Token inválido, vencido o reusado → una sola respuesta genérica "Este enlace no es válido o ya venció." `/stop` desvincula solo si viene del chat vinculado. Cualquier otro mensaje se ignora.
- **Reglas de aviso** (`utils/reminderWindows.ts`, funciones puras): `day_before` (24 h antes, citas), `two_hours` (2 h antes, citas), `lead` (`appointmentLeadMinutes` antes, citas), `task_start` (a la hora, tareas con hora). Una regla vence cuando `ahora ∈ [startAt − offset, startAt − offset + tolerancia]`, con tolerancia de 60 min (la de `lead` es `min(60 min, lo que falta para empezar)`, es decir, nunca después de `startAt`; `task_start` tiene los 60 min completos desde `startAt`). Cada regla tiene su campo en `CalendarEvent.reminder`.
- **Estados que avisan**: citas `pending_confirmation` y `confirmed`; tareas `open` con `allDay: false`. Las canceladas, atendidas, no asistidas, hechas y las de todo el día no avisan.
- **Reclamo atómico**: `findOneAndUpdate({ _id, startAt, status, 'reminder.<campo>': null }, { $set: { 'reminder.<campo>': now } })`; solo quien lo obtiene envía. Si el envío falla con `failed`, se **libera** (`updateOne({ _id, 'reminder.<campo>': now }, { $set: { 'reminder.<campo>': null } })`) y el siguiente tick reintenta mientras dure la tolerancia. Con `blocked` (HTTP 403: ella bloqueó el bot) se desvincula el chat y se deja el reclamo. Si no hay chat vinculado, el tick sale **sin reclamar nada**.
- **Reagendar**: `appointmentLifecycle.reschedule` y `calendarEventService.update` (cuando una tarea cambia de hora o de día) ponen `reminder: {}`, así los avisos vuelven a ser elegibles con la nueva fecha.
- **Resumen del día**: `DigestRun { day, createdAt }` con `day` único (`YYYY-MM-DD` de Mexico City) y TTL de 14 días. Vence si la hora local es ≥ `dailyDigestHour` y menor que esa hora + 1 h. Crear el `DigestRun` es el reclamo (clave duplicada = ya salió); si el envío falla se borra para reintentar. Lista citas (no canceladas) y tareas `open` del día, ordenadas por hora; un día vacío manda "Hoy no tienes citas ni pendientes."
- **Scheduler**: `setInterval` de **60 s** (el aviso de 30 min y el de tareas necesitan precisión de minutos), con guarda anti-traslape (si el tick anterior sigue corriendo, se salta), `unref()` y `stop()`. Un error en un tick se loguea (`errorName`) y no lo mata. Solo `server.ts` lo arranca, y solo con `env.telegram`; el apagado lo detiene. **Una sola réplica** (riesgo ya documentado en la spec).
- **Notifier**: `send(chatId, text, { button? }) → { ok: true } | { ok: false, reason: 'blocked' | 'failed' }`. `TelegramNotifier` hace `POST https://api.telegram.org/bot<token>/sendMessage` con `AbortSignal.timeout(10_000)`, `disable_web_page_preview` y teclado inline de un botón URL. El log lleva **solo el código HTTP**, nunca la URL (trae el token del bot) ni el `chatId`.
- **Enlace de WhatsApp por cita**: `GET /calendar-events/:id/whatsapp-link` → `{ url }`. Solo citas con paciente; tarea → 409 "Las tareas no llevan recordatorio de WhatsApp." Teléfono E.164 → `wa.me/<solo dígitos>`. Audita `calendar_event.whatsapp_link_generated` (solo ids). Los avisos de 24 h y 2 h usan el mismo constructor.
- **Auditoría** (módulo `telegram`, solo ids y nombres de campo; nunca `chatId`, token ni teléfono): `telegram.link_generated`, `telegram.linked`, `telegram.unlinked` (`{ by: 'user' | 'chat' | 'blocked' }`).
- **Datos**: no hay frontend ni datos reales, así que no hay migración. `reminder.sentAt` desaparece; el DTO cambia `reminderSentAt` por `reminders`.
- **Índices**: `CalendarEvent { startAt: 1 }` (B6) ya sirve a las consultas por rango de los avisos; no se agrega ninguno.
- **Fuera de alcance**: API de WhatsApp de Meta, confirmar desde el bot, prueba de envío desde Ajustes, la UI (QR, botones, formulario de horarios → F6) y cualquier dato de salud en los mensajes.

## API

| Ruta | Acceso | Respuesta |
|---|---|---|
| `GET /telegram` | `protect` + `no-store` | `{ configured, linked, linkedAt }` |
| `POST /telegram/link` | `protect` | `{ url, expiresAt }` · 409 sin configuración |
| `DELETE /telegram/link` | `protect` | desvincula (idempotente) |
| `POST /telegram/webhook` | header secreto + limitador + `noStore` | `{ ok: true }` · 401 secreto malo · 404 sin configuración |
| `GET /calendar-events/:id/whatsapp-link` | `protect` | `{ url }` · 404 · 409 tarea o sin paciente |
| `PATCH /settings` | `protect` | suma `dailyDigestHour` y `appointmentLeadMinutes` |

DTOs (`shared`): `TelegramStatusDto { configured, linked, linkedAt }`, `TelegramLinkDto { url, expiresAt }`, `WhatsappLinkDto { url }`, `ReminderStatesDto { dayBeforeSentAt, twoHoursSentAt, leadSentAt, taskStartSentAt }` (todos `string | null`), `CalendarEventDto.reminders` (reemplaza `reminderSentAt`), `SettingsDto.dailyDigestHour` y `appointmentLeadMinutes`.

## Mapa de archivos

```
packages/shared/src/index.ts              # modify: DTOs de la sección API
apps/api/src/
  config/       reminders.ts (new: reglas, tolerancia, tick de 60 s, TTL del token y del DigestRun, límites de Ajustes)
                env.ts (modify: telegram) · container.ts (modify: createReminderServices)
  integrations/notifier/  notifierPort · telegramNotifier · stubNotifier · createNotifier (new)
  utils/        reminderWindows · whatsappLink (new)
  models/       TelegramLink · TelegramLinkToken · DigestRun (new) · CalendarEvent · Settings (modify)
  services/     reminderMessages · telegramLinkService · telegramWebhookService · reminderJob · dailyDigest
                whatsappLinkService (new) · appointmentLifecycle · calendarEventService · calendarEventMapper
                settingsService · settingsStore (modify)
  jobs/         scheduler (new)
  validators/   settingsValidators · telegramValidators (new: forma mínima del update)
  controllers/  telegramController · calendarEventController (modify: whatsappLink)
  middlewares/  telegramSecret (new)
  routes/       telegramRoutes (new) · calendarEventRoutes · index.ts (modify)
  scripts/      telegramWebhook.ts (new)
  server.ts     (modify: arranque y apagado del scheduler)
apps/api/tests/
  helpers/reminderFixtures.ts (new) · utils/ models/ services/ integrations/ jobs/ routes/ config/ middlewares/
README.md · docs/MILESTONES.md · docs/TODO.md · spec · apps/api/.env.example (modify en B7-d)
```

Reutilizar: `generateToken`/`hashToken` (`utils/tokenHash.ts`), `ConsentToken` y `consentService.createLink` como modelo del token de un solo uso (upsert + TTL + `findOneAndDelete`), `zonedDayStartUtc`/`addCalendarDays` (`utils/zonedTime.ts`), `todayInZone`/`formatCalendarDay` (`utils/calendarDay.ts`), `APP_TIMEZONE`, el patrón puerto + stub + factory de `integrations/storage/`, `createRateLimiter`, `noStore`, `validate`, `objectIdParam`, `getActor`, `sendResponse`, `asyncHandler`, `AppError`, `calendarEventCodec` (el job descifra **nada**: nunca se abre el blob), `settingsStore` (`SINGLETON`), `patientService.remove` + `cascades` (el chat de Telegram no es de un paciente, no entra a la cascada), y los helpers `testDatabase`, `testEnv`, `patientFixtures`, `calendarFixtures`.

---

## Bloque B7-a — Base (Tasks 0–5, 9 y 6)

- [x] **Task 0 · Arranque.** Rama `feat/b7-reminders` (ya creada desde `main` limpio). Corregir la fila de B6 en `docs/MILESTONES.md` ("Hecho y mergeado a `main`", `b56d985`). Suite verde de partida (`pnpm --filter @app/api test`, 1100).
- [x] **Task 1 · Tipos compartidos y config.** `shared`: DTOs de la sección API; `CalendarEventDto.reminderSentAt` → `reminders`. `config/reminders.ts`: `REMINDER_RULES` (`day_before`, `two_hours`, `lead`, `task_start` con `field`, `kinds`, `offsetMs`), `REMINDER_TOLERANCE_MS = 3_600_000`, `SCHEDULER_INTERVAL_MS = 60_000`, `TELEGRAM_LINK_TTL_MS = 600_000`, `DIGEST_RUN_TTL_SECONDS = 1_209_600`, `DEFAULT_DIGEST_HOUR = 7`, `DEFAULT_LEAD_MINUTES = 30`, `DIGEST_HOUR_RANGE`, `LEAD_MINUTES_RANGE`, `TELEGRAM_TOKEN_PATTERN = /^[a-f0-9]{64}$/`, `TELEGRAM_WEBHOOK_RATE_LIMIT = { windowMs: 60_000, limit: 60 }`. `pnpm --filter @app/shared build` y `pnpm -r typecheck` (fallarán los usos de `reminderSentAt` en `calendarEventMapper` y en tests: se arreglan en Task 9, dentro de este mismo bloque).
- [x] **Task 2 🧪 · `env.telegram`.** Tests en `tests/config/env.test.ts`: las tres → objeto congelado; ninguna → `null`; una o dos → errores por cada faltante; secreto < 32 o con caracteres fuera de `[A-Za-z0-9_-]` → error; usuario del bot con `@` o con caracteres inválidos → error; no se imprime ningún valor en el error. Actualizar `tests/helpers/testEnv.ts` (`telegram: null` por defecto, con opción para activarlo).
- [x] **Task 3 🧪 · `utils/reminderWindows.ts`.** `isRuleDue(rule, startAt, now, leadMinutes)`, `startRangeFor(rule, now, leadMinutes): { from, to }` (el rango de `startAt` que consulta cada regla) e `isDigestDue(now, hour)`. Tests (tabla): `day_before` vence justo a 24 h, 59 min después, y no a 61 min ni antes; reagendar a dentro de 10 h → `day_before` no vence y `two_hours` sí si faltan ≤ 2 h; `lead` con 30 y con 10 minutos y nunca después de `startAt`; `task_start` a la hora y hasta 1 h después; el rango de cada regla coincide con `isRuleDue` en los bordes; `isDigestDue` a las 6:59, 7:00, 7:59 y 8:00 hora de Mexico City (con instantes UTC), y con `hour = 0` y `23`.
- [x] **Task 4 🧪 · `utils/whatsappLink.ts` + `services/reminderMessages.ts`.** `buildWhatsappLink({ phone, template, patientFirstName, startAt, clinicName })` y `renderTemplate` con `{nombre}`, `{fecha}`, `{hora}`, `{consultorio}`; texto por defecto cuando la plantilla está vacía; marcadores desconocidos se dejan tal cual; la fecha es `viernes 4 de diciembre` y la hora `10:00` en Mexico City. `reminderMessages`: `digestMessage`, `leadMessage`, `taskMessage`, `patientReminderMessage` (cada uno con solo nombre, hora y etiqueta). Tests: URL con solo dígitos del teléfono y texto con `encodeURIComponent` (acentos, saltos de línea, `&`, `#`); ningún mensaje contiene título ni notas aunque el evento los traiga (se pasa un objeto con `title: 'SECRETO'` y se afirma que no aparece); resumen vacío; hora local correcta cerca de la medianoche UTC.
- [x] **Task 5 🧪 · Modelos.** `TelegramLink` (`key` único e inmutable, `chatId` `select: false` requerido, `linkedAt`), `TelegramLinkToken` (`key` único, `tokenHash` único, `expiresAt` con índice TTL `expireAfterSeconds: 0`), `DigestRun` (`day` único con patrón `YYYY-MM-DD`, `createdAt` con TTL de 14 días). `CalendarEvent.reminder` → subdocumento `{ dayBeforeSentAt, twoHoursSentAt, leadSentAt, taskStartSentAt }` (todos `Date | null`, default `null`). `Settings`: `dailyDigestHour` (entero 0–23, 7) y `appointmentLeadMinutes` (entero 5–120, 30). Tests: unicidad del singleton; `chatId` no se selecciona por defecto; `tokenHash` duplicado rechazado; los índices TTL existen (`syncIndexes` + `listIndexes`); `DigestRun` con `day` malformado rechazado; defaults de Ajustes; decimal o fuera de rango rechazado.
- [x] **Task 9 🧪 · Reinicio de avisos + DTO.** `appointmentLifecycle.reschedule`: `'reminder.sentAt': null` → `reminder: {}` equivalente (los cuatro campos en `null`). `calendarEventService.update`: cuando una tarea cambia `date` o `startAt`, también reinicia los avisos. `calendarEventMapper`: `reminders: { dayBeforeSentAt, twoHoursSentAt, leadSentAt, taskStartSentAt }` y se quita `reminderSentAt`. Ajustar los tests de B6 que usan `reminder.sentAt` (`appointmentLifecycle.test.ts`, `calendarModels.test.ts`, `calendarEventRoutes.test.ts`, `calendarEventValidators.test.ts`). Tests nuevos: reagendar limpia los cuatro campos aunque estuvieran llenos y conserva el cobro; editar solo el título o la etiqueta de una tarea **no** limpia los avisos; cambiar la hora de una tarea sí.
- [x] **Task 6 🧪 · Notifier + fixtures.** `notifierPort.ts` (tipo `NotifierPort` y `SendResult`), `telegramNotifier.ts` (`fetch` inyectable para pruebas), `stubNotifier.ts` (guarda en memoria los mensajes enviados para los tests y loguea solo la longitud), `createNotifier.ts` (`env.telegram ? Telegram : Stub`). Tests en `tests/integrations/notifier.test.ts` con `fetch` simulado: 200 → `{ ok: true }`; 403 → `blocked`; 429, 500, red caída y timeout → `failed`; el cuerpo lleva `chat_id`, `text`, `disable_web_page_preview` y el botón como `inline_keyboard`; ningún log contiene el token del bot ni el `chatId` (se inspecciona lo que recibe el logger de prueba); el stub registra y no llama a la red; la factory elige según el entorno. `tests/helpers/reminderFixtures.ts`: `createReminderServicesForTest({ now, notifier })`, `FakeNotifier` con resultados programables, `linkTestChat(chatId)`, `createTestAppointmentAt(patientId, startAt, overrides)`. (`createReminderServicesForTest` se agrega en B7-b, cuando existan los servicios.)
- [x] **Checkpoint B7-a.** Typecheck y suite de la API; `git status --short`, `git diff --stat`, commit en la rama.

## Bloque B7-b — Servicios (Tasks 7–8 y 10–12)

- [x] **Task 7 🧪 · `telegramLinkService.ts`.** `status()`, `createLink(actor)` → `{ url: 'https://t.me/<bot>?start=<token>', expiresAt }`, `consume(token, chatId)` → `boolean`, `unlink(by, actor?)`, `getChatId()`. Tests: sin configuración → 409 y nada guardado; `createLink` guarda solo el hash y reemplaza el token anterior (el viejo deja de servir); `consume` con el token bueno crea el vínculo y lo borra (un segundo uso → `false`); **dos `consume` simultáneos con el mismo token: solo uno gana**; token vencido, malformado o desconocido → `false` sin tocar la base (el patrón se valida antes de hashear); vincular otro chat reemplaza al anterior; `unlink` es idempotente; `status` nunca devuelve el `chatId`; auditoría `telegram.link_generated|linked|unlinked` sin `chatId` ni token.
- [x] **Task 8 🧪 · `telegramWebhookService.ts`.** `handle(update)`: `/start <token>` válido → vincula y responde por el notifier "Listo, aquí te llegarán los avisos de tu agenda."; inválido, vencido o reusado → "Este enlace no es válido o ya venció."; `/start` sin token → misma respuesta genérica; `/stop` del chat vinculado → desvincula y responde "Listo, ya no te mandaré avisos."; `/stop` de otro chat → se ignora; chat de grupo o canal, update sin `message`, sin `text`, `text` enorme → se ignoran sin error; `/start@MiBot <token>` también funciona. Tests con `FakeNotifier`: se envía exactamente una respuesta por update válido, ninguna por los ignorados, y un fallo del notifier no hace que `handle` lance.
- [x] **Task 10 🧪 · `reminderJob.ts`.** `runTick(now)` → `{ claimed, sent, released, skipped }`. Tests con `FakeNotifier` y reloj inyectado: una cita a 24 h manda un aviso con botón `wa.me` y un segundo tick **no** manda otro; **dos `runTick` concurrentes mandan uno solo**; el mismo evento puede recibir `day_before`, `two_hours` y `lead` en ticks distintos, cada uno una vez; una cita creada a 10 h solo recibe `two_hours` y `lead` cuando toca; fuera de tolerancia (61 min tarde) no manda; `failed` libera el reclamo y el siguiente tick reintenta, y a 61 min ya no; `blocked` desvincula el chat y no reintenta; sin chat vinculado no reclama nada y, al vincularse dentro de la ventana, el aviso sale; citas `cancelled`, `attended`, `no_show` y tareas `done` o de todo el día no avisan; una cita reagendada entre la consulta y el reclamo no se envía (el filtro del reclamo incluye `startAt` y `status`); el mensaje de `lead` y `task_start` no lleva botón, el de 24 h y 2 h sí; tarea sin paciente → solo hora y etiqueta; paciente borrado con eventos huérfanos → se omite sin lanzar; **el texto enviado nunca contiene el título ni las notas** (se crea una cita con título `SECRETO` y se afirma que no aparece en ningún mensaje); los logs solo llevan conteos.
- [x] **Task 11 🧪 · `dailyDigest.ts`.** `runTick(now)`. Tests: a las 7:00 manda el resumen, a las 6:59 no, a las 8:00 ya no (fuera de tolerancia); un segundo tick el mismo día no manda otro; **dos ticks concurrentes mandan uno solo** (la clave duplicada de `DigestRun`); falla del notifier → borra el `DigestRun` y el siguiente tick reintenta; `blocked` desvincula; sin chat vinculado no crea `DigestRun`; lista citas no canceladas y tareas abiertas del día **en hora local** (un evento a las 23:30 del día anterior y uno a las 00:10 del día siguiente quedan fuera) en orden por hora; día vacío → "Hoy no tienes citas ni pendientes."; respeta `dailyDigestHour` de Ajustes; el resumen no contiene títulos ni notas.
- [x] **Task 12 · `whatsappLinkService`, scheduler y cableado.** `whatsappLinkService.forEvent(id, actor)`: tarea → 409, cita sin paciente → 409, id malformado o inexistente → 404, usa `waMessageTemplate` y `clinicName` de Ajustes; audita solo ids; `reminderJob` lo reutiliza para el botón. `jobs/scheduler.ts`: `startScheduler({ jobs, intervalMs, logger })` → `{ stop }` con guarda anti-traslape, `unref()` y error de un tick logueado sin matar el proceso (🧪 con reloj falso de Vitest: un tick lento no se solapa, un error no detiene los siguientes, `stop` cancela). `container.ts`: `createReminderServices({ env, logger, audit })` → `notifier`, `telegramLinkService`, `telegramWebhookService`, `reminderJob`, `dailyDigest`, `whatsappLinkService`. `server.ts`: arranca el scheduler solo con `env.telegram` y lo detiene en `shutdown`. Ajustar `tests/config/container.test.ts`.
- [x] **Checkpoint B7-b.** Typecheck, build y suite; `git status --short`, `git diff --stat`, commit en la rama.

## Bloque B7-c — HTTP (Tasks 13–16)

- [x] **Task 13 · Validators.** `settingsValidators`: `dailyDigestHour` (entero 0–23) y `appointmentLeadMinutes` (entero 5–120) con mensajes en español ("La hora debe ser un número entre 0 y 23."). `settingsService`/`settingsStore`/DTO: leer y guardar ambos. `telegramValidators`: forma mínima del update del webhook (`message?.chat.{id,type}`, `message?.text` con tope de longitud, `stripUnknown`; una forma inválida no es 400, el controlador responde 200 y la ignora). Tests en `tests/validators/` y ajustar `tests/routes/settings*.test.ts`.
- [x] **Task 14 🧪 · Suites de rutas en rojo.** `tests/routes/telegramRoutes.test.ts` y `calendarEventRoutes.test.ts` (enlace de WhatsApp): 401 sin sesión; `no-store`; `GET /telegram` sin configuración → `configured: false`; `POST /telegram/link` sin configuración → 409; con configuración → URL `t.me`; vinculación de punta a punta (`link` → webhook con `/start <token>` → `GET /telegram` con `linked: true` → `DELETE` → `linked: false`); webhook sin header → 401, con secreto malo → 401 con la misma respuesta, sin configuración → 404, con secreto bueno y update basura → 200; update de más de 10 kb → 200; token reusado → 200 y el notifier recibe la respuesta genérica; el webhook no pide cookie ni `Origin`; el limitador del webhook responde 429 al pasar el tope; la respuesta de `GET /telegram` nunca trae `chatId`; `GET /calendar-events/:id/whatsapp-link` → URL con el teléfono y el texto, 404 con id malformado, 409 en tarea; `AuditLog` sin `chatId`, token, teléfono ni nombres.
- [x] **Task 15 · Controladores, guard del secreto y rutas.** `middlewares/telegramSecret.ts` (`timingSafeEqual` sobre buffers del mismo largo; si difieren en largo se compara contra un señuelo para no filtrar el tamaño), `telegramController`, `telegramRoutes` (`/` y `/link` con `protect`; `/webhook` con limitador + guard + `noStore`), `calendarEventRoutes` suma `GET /:id/whatsapp-link`. `routes/index.ts` monta `/telegram`. `app.ts`: `/api/v1/telegram/webhook` lleva su propio `express.json({ limit: '64kb' })` antes del global de 10 kb (si no, un mensaje largo daría 413 y Telegram lo reintentaría). Mensajes: "Telegram cargado.", "Enlace de Telegram listo.", "Telegram desvinculado.", "Enlace de WhatsApp listo.".
- [x] **Task 16 · Suite en verde.** Correr las suites nuevas y la completa.
- [x] **Checkpoint B7-c.** Typecheck, build y suite; `git status --short`, `git diff --stat`, commit en la rama.

## Bloque B7-d — Cierre (Tasks 17–19)

- [x] **Task 17 · Script `telegram-webhook`.** `scripts/telegramWebhook.ts` + `"telegram-webhook"` en `package.json`: `set <https-url>` (llama `setWebhook` con `secret_token` y `allowed_updates: ['message']`), `delete`, `info` (muestra solo `url`, `pending_update_count` y `last_error_message`). Exige `https`, sin configuración sale con un mensaje claro, nunca imprime el token ni el secreto. 🧪 de la función pura que arma la petición y valida los argumentos.
- [x] **Task 18 · Documentación.** README (rutas de B7, runbook del bot: crear el bot con BotFather, variables, `pnpm telegram-webhook set`, vincular desde el CRM, y la nota de que el botón de Telegram contiene el teléfono del paciente), `apps/api/.env.example` (las tres variables comentadas), `docs/MILESTONES.md` (fila y detalle de B7 con decisiones), spec general (módulo 9, sección Integraciones, `CalendarEvent.reminder`, quitar `telegram` de `Patient`, `TelegramLinkToken` por paciente → singleton, job con `setInterval` en lugar de `node-cron`, webhook sin raw body), `docs/TODO.md` (probar con un bot real antes del despliegue; el scheduler en memoria exige una sola réplica; F6 pinta el QR, los botones y el formulario de horarios).
- [ ] **Task 19 · Revisión y verificación final.** `requesting-code-review` sobre el diff de B7 → corregir → `verification-before-completion`: `pnpm -r typecheck`, `pnpm -r test`, `pnpm -r build`, `pnpm audit --prod` (sin high/critical) y recorrido con `curl` contra `pnpm dev` en una base desechable con variables de Telegram de prueba: `GET /telegram` → `POST /telegram/link` → `/start <token>` por el webhook con el header secreto (secreto malo → 401; token reusado → respuesta genérica) → `linked: true` → cita a 24 h y otra a 2 h y ver en el log que cada aviso se reclama una sola vez (con un token de bot falso el envío falla y se libera) → reagendar y ver `reminders` en `null` → `GET /calendar-events/:id/whatsapp-link` → `/stop` → `linked: false`. Revisar que ni `AuditLog` ni los logs contienen `chatId`, token del bot, teléfonos, títulos ni notas. Apagar `pnpm dev`.
- [ ] **Checkpoint B7-d.** Resultados reales; commit en la rama, merge a `main` y push (con el permiso del proyecto, sin `Co-Authored-By`).

## Verification

- Por tarea: el test puntual (`pnpm --filter @app/api exec vitest run <archivo>`).
- Por bloque: `pnpm --filter @app/api typecheck` y la suite de la API (más `pnpm --filter @app/shared build` si cambió `shared`).
- Final (Task 19): typecheck, test, build y audit del monorepo con los resultados reales, el recorrido con `curl`, y la revisión de que ninguna respuesta, log ni `AuditLog` contiene título, notas, `chatId`, token del bot ni teléfono.
- Pendiente para Manuel, fuera del código: prueba con un bot real (`pnpm telegram-webhook set`) antes del despliegue.

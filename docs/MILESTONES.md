# FitLuz — Tablero de milestones

Fuente de verdad de qué está realmente hecho. La spec completa vive en
`docs/superpowers/specs/2026-12-03-fitluz-crm-design.md`; el plan de cada hito vive en
`docs/superpowers/plans/`. Los pendientes legales y de respaldos están en `docs/TODO.md`.

**Cómo se trabaja:** cada hito es una rama propia. Se ejecuta por bloques de tareas (contexto fresco en cada
chat). Un chat nuevo arranca leyendo este tablero y el plan del hito; no depende de un prompt largo.
En FitLuz, Claude hace commit, merge y push a `main` al aprobarse cada checkpoint (sin Co-Authored-By); las tareas se encadenan sin esperar un commit entre una y otra.

| Hito | Fase | Estado | Rama | Notas |
|---|---|---|---|---|
| B0 — Fundaciones y seguridad | A | ✅ Hecho y mergeado a `main` (Tasks 1–16 + correcciones de la revisión final) | `feat/b0-execution` (mergeada) | Ver detalle abajo |
| B1 — Auth + 2FA | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 1–15, 202 tests) | `feat/b1-auth` | Plan: `docs/superpowers/plans/2026-12-03-b1-auth.md` |
| B2 — Pacientes, ajustes, consentimiento | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 1–20, 384 tests) | `feat/b2-patients` | Plan: `docs/superpowers/plans/2026-12-03-b2-patients.md` |
| B3 — Seguimiento y exportaciones | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 1–19, 535 tests) | `feat/b3-tracking` | Plan: `docs/superpowers/plans/2026-12-04-b3-tracking.md` |
| B4 — Biblioteca (ejercicios y alimentos) | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 0–21, 730 tests) | `feat/b4-library` | Plan: `docs/superpowers/plans/2026-12-04-b4-library.md` |
| B5 — Planes y plantillas | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 0–18, 891 tests) | `feat/b5-plans` | Plan: `docs/superpowers/plans/2026-12-04-b5-plans.md` |
| B6 — Agenda y cobros | A | ✅ Hecho y mergeado a `main` (`b56d985`; Tasks 0–18, 1100 tests) | `feat/b6-agenda` | Plan: `docs/superpowers/plans/2026-12-05-b6-agenda.md` |
| B7 — Recordatorios | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 0–19, 1282 tests) | `feat/b7-reminders` | Plan: `docs/superpowers/plans/2026-12-06-b7-reminders.md` |
| B8 — PDF e Inicio | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 0–16, 1376 tests) | `feat/b8-pdf-overview` | Plan: `docs/superpowers/plans/2026-12-07-b8-pdf-overview.md` |
| B9 — Revisión de seguridad del backend | A | ✅ Hecho, revisado y mergeado a `main` | `feat/b9-security-review` | Plan: `docs/superpowers/plans/2026-12-07-b9-security-review.md` |
| B10a — Acceso del paciente a la libreta (API) | A | ✅ Hecho, revisado y mergeado a `main` | `feat/b10a-portal-access` | Spec: `docs/superpowers/specs/2026-12-07-workout-log-design.md` |
| B10b — Libreta de entrenamiento (API) | A | ✅ Hecho, revisado y mergeado a `main` (con correcciones de la revisión de seguridad, 1517 tests) | `feat/b10b-workout-log`, `fix/b10b-security-review` | `WorkoutLog`, comentarios por `id` de serie, control de versión y cascada |
| D1 — Dirección visual | B | ✅ Hecho: dirección visual, shell B "Dock compacto" y contenido de todas las secciones aprobados (2026-12-08) | — | Ruta oscura "Ultravioleta" (Sora + DM Sans, violeta); la dueña aún puede cambiarla entre las oscuras del tablero. `PRODUCT.md`, `DESIGN.md`, `docs/design/tokens.css`, maqueta en `docs/design/mockups/`. Spec: `docs/superpowers/specs/2026-12-08-d1-section-content-design.md`. Iconos Phosphor |
| B10c-1 — Rutinas por serie (API) | A | ✅ Hecho, revisado y mergeado a `main` (1576 tests) | `feat/b10c-1-routine-sets` | Series con tipo (`series`), descanso en segundos, validadores, PDF de rutina y script `migrate-routine-sets`, que se corre una vez **antes** de levantar la versión nueva. El cuerpo de planes sube a 128 kb |
| B10c-2 — Registro con RER, serie extra y progreso (API) | A | ✅ Hecho, revisado y mergeado a `main` (1660 tests) | `feat/b10c-2-workout-log-progress` | `rir`, `type`, `extra` y `done` por serie; hora del primer y último ✓ puesta por el servidor; `summary` (progreso y totales) calculado al leer en `/portal` y `/patients`. **Sin script de conversión**: el codec lee los registros viejos (tipo Normal, no extra, hechos) |
| B10c-3 — Abdomen y plantilla de WhatsApp (API) | A | ✅ Hecho, revisado y mergeado a `main` (`05b4b70`, 1679 tests) | `feat/b10c-3-abdomen-whatsapp-template` | `abdomenCm` entre cintura y cadera (mismos límites 30–250 cm; CSV y PDF); la plantilla de WhatsApp debe empezar con `Hola {nombre},` al guardar. **Sin script de conversión**: el campo es opcional y las plantillas viejas se siguen usando hasta que se editen |
| B11 — Libreta privada de la dueña (API) | A | ✅ Hecho, revisado y mergeado a `main` (1807 tests) | `feat/b11-owner-notebook` | `/me/routines` (texto plano, varias por día) y registro por rutina y día en `OwnerWorkoutLog` (cifrado `clinical`, control de versión). La vez anterior es la última vez que hizo **ese mismo ejercicio**, en cualquier rutina; el ejercicio extra no se compara. **Sin script de conversión**: las dos colecciones son nuevas |
| B12 — Mi plan y Mi resumen del paciente (API) | A | ✅ Hecho, revisado y mergeado a `main` (1847 tests) | `feat/b12-portal-plan-summary` | `/portal/plan`, `/portal/plan/pdf` y `/portal/summary`, solo lectura. **Cambia el progreso del paciente**: cada ejercicio se compara con la última vez que hizo ese mismo ejercicio, sin importar el día ni la rutina (pop up, historial, vista de la dueña y resumen); la diferencia de peso cuenta solo los ejercicios comparados. Pendiente para F0: mensaje de ánimo cuando no hay progreso. **Sin script de conversión**: solo lectura, el progreso se calcula al leer y el enum de auditoría (`patient`) es aditivo |
| F0 — Arranque web, shell y acceso | C | ✅ Hecho, revisado y mergeado a `main` (115 tests en la web, 1847 en la API) | `feat/f0-web-shell` | `apps/web`, shells de la dueña y del paciente (docks solo con iconos), login + 2FA, invitación y PIN en 6 casillas, kit UI base. Sin cambios en la API. Pendientes de producción en `docs/TODO.md`. Plan: `docs/superpowers/plans/2026-12-09-f0-web-shell.md` |
| F1 — Pacientes y expediente | C | ✅ Hecho, revisado y mergeado a `main` (187 tests en la web, 1849 en la API) | `feat/f1-patients` | Lista, nuevo paciente, expediente (Datos, Consentimiento, acceso a la libreta), páginas públicas de aviso y consentimiento. Cambios de API autorizados: `goal` en `PatientSummary` y, solo en desarrollo, un aviso provisional al generar el primer enlace sin aviso publicado. Plan: `docs/superpowers/plans/2026-12-09-f1-patients.md` |
| F2 — Seguimiento | C | ✅ Hecho y mergeado a `main` (218 tests en la web, 1852 en la API) | `feat/f2-tracking` | Último contra el anterior, gráfica, comparar fechas, historial de medidas, CSV y PDF; captura, edición y borrado de mediciones. Cambio en la API: solo el acomodo por hojas del PDF del historial. Plan: `docs/superpowers/plans/2026-12-10-f2-tracking.md` |
| F3a — Ejercicios y alimentos | C | ✅ Hecho (2026-12-10: ejercicios, categorías, equipos y alimentos aprobados; 263 tests en la web) | `feat/f3-library` | Ejercicios (foto, categoría, equipo), categorías y equipos, alimentos. Sin cambios en la API. Plan: `docs/superpowers/plans/2026-12-10-f3-library.md` |
| F4 — Planes | C | ✅ Hecho (2026-12-10; 309 tests en la web, 1853 en la API) | `feat/f4-plans` | Pestaña Planes, editor (series por tipo, descanso, dieta), PDF y Compartir. Cambios de API autorizados, solo en el PDF del plan: la dieta con los días hacia abajo y las comidas arriba, pie solo con la fecha y, después del cierre, campo opcional "Platillo" por comida (web y API) con la dieta compacta, platillo en negrita (1857 tests en la API, 310 en la web). Plan: `docs/superpowers/plans/2026-12-10-f4-plans.md` |
| F3b — Plantillas | C | ✅ Hecho y mergeado a `main` | `feat/f3b-templates` | Pestaña Plantillas en Biblioteca (rutina y dieta) y "Aplicar plantilla" en el editor del plan (reemplaza la sección y confirma). Sin cambios en la API. Plan: `docs/superpowers/plans/2026-12-15-f3b-templates.md` |
| F5 — Agenda y cobros | C | ✅ Hecho (2026-12-11; 395 tests en la web, 1860 en la API) | `feat/f5-agenda` | Día/Semana/Mes, cita y pendiente, detalle con estados, "¿Te pagó?", Citas y cobros, "Debe $X". Cambio de API autorizado: `patientName` en cada evento. Plan: `docs/superpowers/plans/2026-12-10-f5-agenda.md` |
| F6 — Inicio, Ajustes y Cuenta | C | ✅ Hecho (2026-12-11; 477 tests en la web, 1870 tests en la API) | `feat/f6-home-settings` | Inicio, Ajustes completos (nombre, cuota, logo, color, WhatsApp, etiquetas, Telegram, aviso) y Cuenta. Tema elegible (Ultravioleta por defecto; Carmín, Tiza): requiere un campo `theme` en la API, autorizado el 2026-12-11. Plan: `docs/superpowers/plans/2026-12-11-f6-home-settings.md` |
| F7a — Libreta del paciente (web) | C | ✅ Hecho y mergeado a `main` (`7fe8077`) | `feat/f7a-week-history`, `feat/f7a-plan-summary` | Sesión compartida en Hoy (hecho), Semana e Historial (bloque 2), Mi plan y Mi resumen (bloque 3, con mensaje de ánimo si hubo ejercicios comparados y ninguno progresó). Sin cambios en la API. Plan: `docs/superpowers/plans/2026-12-11-f7-workout-log.md` |
| F7x — Medida del ejercicio, registro con tiempo y varias sesiones por día | C | ✅ Hecho y mergeado a `main` (`8c62481`) | `feat/f7x-measure`, `feat/f7x-time-log`, `feat/f7x-multi-session` | `measure` (`reps_weight` o `time`) en ejercicios y planes, registro con tiempo y cronómetro, y varios registros por día (`patientId + date + sessionDay`). Plan: `docs/superpowers/plans/2026-12-12-f7x-measure-and-multi-session.md` |
| F7b — Libreta de la dueña (web) | C | ✅ Hecho y mergeado a `main` (`0fc01d4`) | `feat/f7b-owner-log`, `fix/f7b-time-rer-units` | Rutinas, editor, sesión, Semana e Historial en `/libreta`. Reutiliza la sesión compartida de F7a. RER opcional en series de tiempo; resúmenes y detalle del set en la unidad que ella usa (kg/lb) |
| F7c — Registros en el expediente (web) | C | ✅ Hecho y mergeado a `main` | `feat/f7c-file-log` | Pestaña Libreta del expediente: últimos 30 días bajo el acceso, detalle por sesión y "Tu comentario" por serie y ejercicio (`PUT /:logId/comments` con `version`, 409 inline). Series en kg. Los videos siguen por WhatsApp; subirlos queda para una segunda etapa |
| B13a — Videos: almacenamiento y modelo (API) | A | ✅ Hecho, revisado y mergeado a `main` (aws4fetch 1.0.20 verificado; 107 tests nuevos) | `feat/b13a-video-storage` | R2, puerto `VideoStorage` con stub, modelo `WorkoutVideo`. Plan: `docs/superpowers/plans/2026-12-15-f8-workout-videos.md` |
| B13b — Videos: subida, confirmación y lectura (API) | A | ✅ Hecho, revisado y mergeado a `main` (2026-12-15) | `feat/b13b-video-upload` | Presigned PUT, confirmación con tipo y bytes, URL de lectura, `videos` en el registro |
| B13c — Videos: vencimiento, cascada y revisión (API) | A | ✅ Hecho, revisado y mergeado a `main` (2026-12-15) | `feat/b13c-video-expiry` | Job horario, cascada, auditoría y revisión de seguridad |
| F8a1 — Grabar video (web) | C | ✅ Hecho y mergeado a `main` (2026-12-15) | `feat/f8a1-video-recorder` | Grabación en la app, 720p, 60 s. Checkpoint en Android (2026-12-15): 19.28 MB en 60 s, `video/mp4`, 2.57 Mbit/s. Safari en iPhone sin probar |
| F8a2 — Subir y ver video (web, paciente) | C | ✅ Hecho y mergeado a `main` (2026-12-15). Probado en Android: grabar, subir y ver | `feat/f8a2-video-upload` | Subida con avance, Cancelar y Reintentar; ver, reemplazar y borrar en Hoy; solo lectura en Historial; WhatsApp solo como plan B (fuera de `SetDoneDialog`). Maqueta: `docs/design/mockups/videos-paciente.html` (elegido A y A) |
| F8b — Ver y comentar video (web, expediente) | C | ✅ Hecho y mergeado a `main` (2026-12-15). Recorrido completo en local con Edge; sin probar en iPhone | `feat/f8b-file-video` | Ficha "Ver video" junto a "Tu comentario" (abre diálogo) y aviso "1 video" en la sesión cerrada. Sin cambios en la API. Maqueta: `docs/design/mockups/videos-expediente.html` (elegido A y sí) |
| P1a-1 — Optimización: íconos y lista duplicada (web) | D | ✅ Hecho y mergeado a `main` (2026-12-15) | `feat/p1a-icons` | Hallazgos 1 y 5 de `docs/audits/2026-12-15-optimization.md`. Cada pantalla: 27–37 KB menos de JS comprimido, ~0.12 s antes; `/pacientes` pide la lista una vez |
| P1a-2 — Optimización: carga diferida de diálogos (web) | D | ✅ Hecho y mergeado a `main` (2026-12-15) | `feat/p1a-lazy-dialogs` | Hallazgo 2. Panel: 20–47 KB menos de JS comprimido antes de que la pantalla esté lista; `/inicio`, `/pacientes` y `/agenda` 0.1–0.25 s antes. `/mi-libreta` casi igual |
| P1a — Optimización: "Mostrar más" en pacientes (web) | D | ✅ Hecho y mergeado a `main` (2026-12-16) | `feat/p1a-patient-list-pages` | Cada toque pide solo la página nueva (antes repetía las anteriores). Libreta del paciente medida de nuevo para decidir P1a-3 |
| P1a-3 — Optimización: peticiones de la libreta del paciente (web) | D | ✅ 3a hecho y mergeado a `main` (2026-12-16) | `feat/p1a-portal-parallel` | Hallazgo 3: los datos se piden junto con `me`; 0.16–0.2 s antes en local, 0.3–0.37 s con la base lejos. Hallazgo 4 (comprobaciones de acceso) se decide ya desplegado |
| P1b — Auditoría de seguridad de todo el sistema | D | ✅ Informe hecho y mergeado a `main` (2026-12-16) | `feat/p1b-security-audit` | `docs/audits/2026-12-16-security.md`: sin críticos, 2 altos (límites por IP y segundo factor), 1 medio, 4 bajos |
| P1b-2 — Correcciones de seguridad | D | ✅ Hecho y mergeado a `main` (2026-12-16; 2072 tests en la API, 759 en la web) | `fix/p1b-2-security-fixes` | A1, A2, M1, B3 y B4 corregidos; B1 y B2 se quedan (`TODO.md`). La API ya no usa `TRUST_PROXY_HOPS` sino `PROXY_SHARED_SECRET`. Todas las páginas de la web pasan a dinámicas por el nonce de la CSP Segunda pasada (run-2): el bloqueo por `filterXSS` y los bajos, corregidos; sin hallazgos nuevos en la revisión |
| P1c — Enlace personal y PIN del portal | D | 🟡 Hecho en la rama, pendiente de tu revisión y merge (2090 tests en la API, 767 en la web) | `feat/portal-personal-link` | El enlace identifica y el PIN comprueba: sirve mientras dure el acceso y reconoce hasta 5 navegadores. **Cambia datos**: `deviceHash` pasa a `devices[]`; correr `pnpm --filter @app/api migrate-portal-devices` en `fitluz_dev` (los accesos ya activos conservan su equipo pero necesitan invitación nueva para otro navegador). Spec: `docs/superpowers/specs/2026-12-16-portal-personal-link-design.md` |
| F8c — R2 real | D | ⏳ Pendiente | — | Al final, con credenciales y visto bueno |
| P1 — Producción | D | ⏳ Pendiente | — | Decidir respaldos de Atlas antes de cargar pacientes reales |

---

## B0 — Fundaciones y seguridad

Plan: `docs/superpowers/plans/2026-12-03-b0-foundations.md` (16 tareas, tres bloques).

| Bloque | Tareas | Estado |
|---|---|---|
| B0-a | 1–6: monorepo y `shared`, esqueleto de `apps/api`, AppError/asyncHandler/sendResponse, `loadEnv`, logger sin PII, cifrado AES-256-GCM | ✅ Hecho |
| B0-b | 7–12: sanitizers NoSQL/XSS, verifyOrigin/rateLimit/validate/notFound, errorHandler, conexión a DB, AuditLog, `buildApp` y health | ✅ Hecho |
| B0-c | 13–16: `parseListQuery`, `server.ts`, `.env` de ejemplo, Dockerfile, README y verificación final | ✅ Hecho y mergeado (`eb0d7cc`). Los conteos de tests y la verificación de la imagen Docker no se reconfirmaron al actualizar este tablero |

**Decisiones y datos del entorno**
- TypeScript 7.0.2 (el plan no fijaba versión). También: vitest 5.1.2, mongoose 9.13.1, pino 10, joi 18, Express 5.3.0, Node 22.16.
- `pnpm-workspace.yaml`: `allowBuilds` con `esbuild: true` y `mongodb-memory-server: false` (solo se usa en tests y descarga mongod al primer uso). Decidido por Manuel el 2026-12-03.
- Un solo test: `pnpm --filter @app/api exec vitest run <archivo>` (`test -- archivo` no filtra).
- Aviso inofensivo de vitest sobre `configLoader: 'native'`; opción futura: renombrar a `vitest.config.mts`.

**Observaciones de seguridad abiertas (revisar antes de B2)**
- Resuelto (2026-12-03): `fieldCipher` usa payload versionado `v1:ivHex:tagHex:cipherHex`, llave por propósito con HKDF-SHA256 (`'totp' | 'clinical'` en `info`, sal fija documentada) y AAD obligatorio con formato `coleccion:id:campo`. Un payload sin `v1:` o malformado se rechaza, sin compatibilidad hacia atrás. El TOTP quedó migrado (propósito `'totp'`, AAD `user:<id>:twoFactor.secret`); en dev, quien tenga un secreto viejo corre `reset-2fa` y vuelve a escanear el QR. El propósito `'clinical'` solo existe en el tipo, para B2.
- Resuelto: `JWT_SECRET` y `ENCRYPTION_KEY` exigen 48 caracteres como mínimo (commit `a4109bc`).

---

## B1 — Auth + 2FA

Plan: `docs/superpowers/plans/2026-12-03-b1-auth.md` (15 tareas, cuatro bloques; 🧪 = TDD obligatorio). Rama `feat/b1-auth`, creada desde `main`.

| Bloque | Tareas | Estado |
|---|---|---|
| B1-a Base | 1–5: dependencias, constantes y tipos compartidos · `tokenHash` y política de contraseña 🧪 · modelo `User` 🧪 · modelo `RefreshToken` · `jwtService` 🧪 | ✅ Hecho |
| B1-b Servicios | 6–9: `sessionService` (rotación, reuso, tope de 30 d) 🧪 · `totpService` (anti-replay) 🧪 · `authService` 🧪 · cookies y limitador de solo fallos | ✅ Hecho |
| B1-c HTTP | 10–12: guards `protect` y `requireChallenge` 🧪 · validators y suite HTTP en rojo 🧪 · controlador, rutas y cableado (suite en verde) | ✅ Hecho |
| B1-d Scripts y cierre | 13–15: `adminAccountService` 🧪 · scripts `create-admin`, `reset-password`, `reset-2fa` · README y verificación final (typecheck, test, build, audit, recorrido con curl) | ✅ Hecho |

**Decisiones (2026-12-03)**
- Sesión: access JWT de 15 min que se renueva solo con el refresh; refresh opaco de 7 días sin usar, con tope de 30 días por familia. Rotación atómica con detección de reuso (revoca toda la familia).
- Login en dos pasos con cookies de reto de 5 min (como BW Bikes). No se entra al CRM sin 2FA activo; el primer acceso solo permite configurarlo y activarlo.
- Bloqueo solo por IP: 5 intentos fallidos / 15 min, compartidos entre login, código y alta del 2FA. Sin bloqueo por cuenta.
- Sin códigos de recuperación: se recupera con `reset-2fa`.
- Scripts leen `ADMIN_EMAIL` / `ADMIN_PASSWORD` del entorno (variables de Railway). Contraseña: mínimo 12 caracteres, al menos una mayúscula y un símbolo, máximo 72 bytes.
- `reset-password` y `reset-2fa` suben `sessionVersion` y revocan todos los refresh: el acceso se invalida de inmediato.
- Auditoría mínima de seguridad (sin correo, contraseña, código ni tokens). Librerías: `bcryptjs` 3, `jsonwebtoken` 9, `otplib` 13.

**Antes de producción (P1):** confirmar `TRUST_PROXY_HOPS` con logs reales (el bloqueo es por IP) y cómo correr los scripts dentro de Railway.

---

## B2 — Pacientes, ajustes y consentimiento

Plan: `docs/superpowers/plans/2026-12-03-b2-patients.md` (20 tareas, cuatro bloques; 🧪 = TDD obligatorio). Rama `feat/b2-patients`.

| Bloque | Tareas | Estado |
|---|---|---|
| B2-a Base | 0–8: endurecer el saneador y el orden de middlewares · tipos compartidos · `appendOnly` · utilidades · modelos (`Settings`, `Tag`, `Patient`, `PrivacyNotice`, `Consent`, `ConsentToken`) · `clinicalCodec` · fixtures | ✅ Hecho |
| B2-b Servicios | 9–14: `settingsService` · `tagService` · `privacyNoticeService` · `patientService` y mapper · `consentService` (carreras) · cableado en `container.ts` | ✅ Hecho |
| B2-c HTTP | 15–18: `objectIdParam` y validators · suites de rutas en rojo · controladores, rutas y cableado | ✅ Hecho |
| B2-d Cierre | 19–20: documentación · revisión de código y verificación final (typecheck, test, build, audit, recorrido con curl) | ✅ Hecho |

**Decisiones (2026-12-03)**
- Logo: `Settings.logo` queda `null` y es de solo lectura; la subida llega en B4 (Cloudinary), antes de los PDF de B8.
- Borrado definitivo (ARCO) solo de pacientes inactivos; conserva los `Consent`. Los hitos siguientes suman su cascada.
- Enlace de consentimiento: token CSPRNG, solo se guarda su hash, un solo uso, 7 días, uno vigente por paciente.
- Aviso de privacidad: versiones inmutables publicadas por endpoint protegido (texto + SHA-256); sin aviso publicado no se generan enlaces; una versión nueva deja a todos en `renewal_required`.
- Campos clínicos planos con límites de 800 caracteres (`injuries`, `allergies`, `conditions`) y 2000 (`notes`).
- Texto libre guardado tal cual; el validador rechaza marcado HTML (`noMarkup`).

---

## B3 — Seguimiento y exportaciones

Plan: `docs/superpowers/plans/2026-12-04-b3-tracking.md` (19 tareas, cuatro bloques; 🧪 = TDD obligatorio). Rama `feat/b3-tracking`.

| Bloque | Tareas | Estado |
|---|---|---|
| B3-a Base | 1–7: tipos compartidos y config · `computeBmi` 🧪 · `calendarDay` 🧪 · `csv` anti-fórmulas 🧪 · modelos `MetricDefinition` y `Measurement` 🧪 · `measurementCodec` 🧪 · fixtures | ✅ Hecho (432 tests) |
| B3-b Servicios | 8–13: `metricDefinitionService` 🧪 · mapper y `trackingAnalytics` 🧪 · `measurementService` escritura 🧪 y lectura 🧪 · `patientExportService` y cascada en `patientService` 🧪 · cableado | ✅ Hecho |
| B3-c HTTP | 14–17: validators · suites de rutas en rojo 🧪 · controladores y rutas · suite en verde | ✅ Hecho |
| B3-d Cierre | 18–19: documentación · revisión de código y verificación final (typecheck, test, build, audit y recorrido con curl) | ✅ Hecho |

**Decisiones (2026-12-04)**
- Exportaciones: B3 solo CSV (lista de pacientes sin clínicos e historial de seguimiento). Los PDF del expediente y del historial pasan a B8, junto con `@react-pdf/renderer`.
- Cifrado: toda la medición va en un solo blob cifrado (`clinical`, AAD `measurement:<id>:data`); solo `patientId` y `date` quedan en claro.
- Una medición por día por paciente (día de calendario en America/Mexico_City); un segundo registro el mismo día da 409.
- Métricas base en código (`config/tracking.ts`); en la base solo las personalizadas, que se archivan y no se borran.
- Se resuelve en B3 la deuda de `patientService.remove` (auditar antes de purgar, purgas con `allSettled`).
- Tras cambiar tipos en `packages/shared`, correr `pnpm --filter @app/shared build` (la API lee `dist`).
- Revisión de código (2026-12-04): sin hallazgos críticos ni importantes. Menores aplicados: la clave de `series` ya no distingue mayúsculas. Menores dejados a propósito: mensaje de descifrado fallido igual que en `clinicalCodec` (B2); métricas archivadas aún se pueden usar en registros nuevos si se envía su id; el CSV de pacientes se corta en 5000 filas sin aviso.
- Verificación: recorrido con curl en una base temporal (métrica, dos mediciones, IMC ignorado del cliente, 409 por día repetido, serie, comparación, ambos CSV, borrado del paciente inactivo con purga de mediciones); `measurements.data` empieza con `v1:` y la auditoría no contiene valores ni notas.

---

## B4 — Biblioteca (ejercicios y alimentos)

Plan: `docs/superpowers/plans/2026-12-04-b4-library.md` (22 tareas, cuatro bloques; 🧪 = TDD obligatorio). Rama `feat/b4-library`.

| Bloque | Tareas | Estado |
|---|---|---|
| B4-a Base | 0–7: dependencias · tipos y config · `env` con Cloudinary 🧪 · `detectImageType` 🧪 · storage 🧪 · `imageUpload` y `errorHandler` 🧪 · modelos 🧪 · fixtures | ✅ Hecho (592 tests) |
| B4-b Servicios | 8–14: categorías y equipos 🧪 · ejercicios 🧪 · imagen 🧪 · alimentos 🧪 · logo 🧪 · seed 🧪 · cableado | ✅ Hecho (662 tests) |
| B4-c HTTP | 15–19: validators · suites de rutas en rojo 🧪 · controladores y rutas · script `seed-defaults` · suite en verde | ✅ Hecho (728 tests) |
| B4-d Cierre | 20–21: documentación · revisión de código y verificación final (typecheck, test, build, audit y recorrido con curl) | ✅ Hecho (730 tests) |

**Decisiones (2026-12-04)**
- Uploads por la API: `multer` en memoria con límite → verificación de bytes reales → SDK de Cloudinary con secretos solo en el servidor. El navegador nunca habla con Cloudinary.
- Categorías y equipos son colecciones editables por ella (ya no son enums de `shared`); se archivan, no se borran. Cada ejercicio pertenece a una categoría y un equipo.
- `Exercise.media` pierde el tipo `icon`: un ejercicio sin foto muestra el ícono de su categoría (se define en D1/F3). Queda `image: { url, publicId } | null`.
- Cloudinary es obligatorio en producción (las URLs del stub romperían la interfaz y el PDF); en desarrollo y test es opcional.
- Formatos: ejercicio JPG/PNG/WebP hasta 2 MB y GIF hasta 5 MB; logo PNG/JPG/WebP hasta 2 MB, sin SVG. Un solo `uploadLimiter` (20 / 15 min) para foto y logo.
- Sin banco de fotos con licencia clara (`free-exercise-db`, `wrkout` y `wger` no cubren las imágenes para reventa): ella sube las suyas. El seed es de prueba (12/8/36), sin fotos.
- Alimentos: borrado real; `saveIfMissing` queda listo para B5.
- `Settings.logo` ya se edita con `PUT|DELETE /settings/logo` (`PATCH /settings` lo sigue ignorando).
- Sin cascadas: la biblioteca no contiene datos del paciente.
- Extras de implementación: `imageSwapper.ts` (subir → guardar → borrar anterior, compartido por ejercicio y logo) y `settingsStore.ts` (singleton extraído de `settingsService`).
- Tras cambiar tipos en `packages/shared`, correr `pnpm --filter @app/shared build`.
- Revisión de código (2026-12-04): sin hallazgos críticos ni importantes. Corregidos: el seed ya no crea ejemplos nuevos en una categoría o equipo archivado, y `PATCH /exercises/:id` compara los ids sin distinguir mayúsculas. Dejados a propósito: dos `PUT` de imagen simultáneos pueden dejar una subida huérfana en Cloudinary (una sola usuaria); la validación es por firma, sin decodificar (B8 debe fallar de forma controlada ante un logo corrupto); el 413 de multer (>5 MB) no distingue el tope de 2 MB del logo.
- Verificación: recorrido con curl en una base temporal con `StubStorage` (seed dos veces, categoría y equipo, ejercicio, foto subida, reemplazada y quitada, HTML disfrazado de PNG → 400, categoría archivada → 400, alimento y autocompletar, logo subido y quitado); la auditoría no contiene URLs, `publicId` ni nombres. Pendiente con credenciales reales de Cloudinary: una subida real y confirmar en la consola que la anterior se borra.

---

## B5 — Planes y plantillas

Plan: `docs/superpowers/plans/2026-12-04-b5-plans.md` (19 tareas, cuatro bloques; 🧪 = TDD obligatorio). Rama `feat/b5-plans`.

| Bloque | Tareas | Estado |
|---|---|---|
| B5-a Base | 0–6: arranque · tipos y config · `planWeeks` 🧪 · `planCodec` 🧪 · modelos 🧪 · `snapshotsByIds` 🧪 · fixtures | ✅ Hecho |
| B5-b Servicios | 7–12: `planContent` 🧪 · plantillas 🧪 · `planService` 🧪 · `planLifecycle` 🧪 · cascada 🧪 · cableado | ✅ Hecho |
| B5-c HTTP | 13–16: validators · suites de rutas · controladores, rutas y parser de 64 kb · suite en verde | ✅ Hecho (891 tests) |
| B5-d Cierre | 17–18: documentación · revisión de código y verificación final | ✅ Hecho |

**Decisiones (2026-12-04)**
- Contenido cifrado: rutina y dieta en un solo blob `content` (propósito `clinical`, AAD `plan:<id>:content`). En claro: `patientId`, `title`, fechas, `status`, `copiedFromPlanId`, `templateRefs`. Las plantillas no se cifran (no pertenecen a un paciente).
- Cada ejercicio guarda `nameSnapshot`, `categoryNameSnapshot` y `equipmentNameSnapshot` (reemplaza a `muscleGroupSnapshot` de la spec); los resuelve el servidor, el cliente solo manda `exerciseId`.
- Un solo plan activo por paciente (índice parcial único). Activar archiva el activo anterior; con carrera se compensa y responde 409. Al vencer no se archiva solo: la API marca `isExpired`.
- Se puede borrar cualquier plan (borrado real, auditado). Un plan archivado no se edita, pero sí se duplica y se borra.
- Duplicar copia semana base y dieta, sin excepciones, a un borrador con fechas nuevas. Aplicar plantilla reemplaza la sección completa (copia profunda con `structuredClone`).
- Duración de 1 a 182 días; la semana `n` sale de la fecha real de inicio (un plan que empieza en miércoles tiene semana 1 de miércoles a martes).
- Parser de 64 kb para `/plans`, `/patients/:id/plans` y las dos rutas de plantillas; el resto sigue en 10 kb.
- Alimentos: tras guardar una dieta se llama `foodService.saveIfMissing` con `allSettled`; si falla solo se loguea un conteo.
- Cascada: `plans` se suma a las purgas al borrar un paciente.
- Auditoría (módulo `plans`): solo ids, nombres de campo y conteos; nunca títulos, nombres ni alimentos.
- Una semana inválida (`/weeks/x`, `0` o fuera de rango) responde 404, no 400.
- Los PDF del plan llegan en B8, que usará `resolveWeek` y el detalle del plan.

---

## B6 — Agenda y cobros

Plan: `docs/superpowers/plans/2026-12-05-b6-agenda.md` (19 tareas, cuatro bloques; 🧪 = TDD obligatorio). Rama `feat/b6-agenda`.

| Bloque | Tareas | Estado |
|---|---|---|
| B6-a Base | 0–6: arranque · tipos y config · `zonedTime` 🧪 · `appointmentStatus` 🧪 · `calendarEventCodec` 🧪 · modelos 🧪 · fixtures | ✅ Hecho |
| B6-b Servicios | 7–12: etiquetas y `seed-defaults` 🧪 · `calendarEventService` 🧪 · `appointmentLifecycle` 🧪 · `chargeService` 🧪 · cascada 🧪 · cableado | ✅ Hecho |
| B6-c HTTP | 13–16: validators · suites de rutas en rojo 🧪 · controladores y rutas · suite en verde | ✅ Hecho (1100 tests) |
| B6-d Cierre | 17–18: documentación · revisión de código y verificación final | ✅ Hecho (1100 tests) |

**Decisiones (2026-12-04)**
- Estados de la cita: `pending_confirmation`, `confirmed`, `attended`, `cancelled`, `no_show`. Los tres últimos se pueden regresar a `confirmed` para corregir un error, esté o no pagada. `attended` y `no_show` exigen que la cita ya haya empezado. La transición se aplica con actualización condicional (409 si cambió mientras tanto).
- Reagendar = misma cita, nueva fecha: vuelve a `pending_confirmation`, limpia `reminder.sentAt`, conserva el cobro; no se permite desde `attended`.
- Cobro solo como registro (el pago ocurre fuera del sistema): monto en centavos MXN y `paid`/`pending`. Saldo y cobros pendientes = solo citas atendidas sin pagar con monto > 0. El monto no se edita con la cita pagada.
- Cifrado: título y notas en un blob `content` (`clinical`, AAD `calendarEvent:<id>:content`), en citas y tareas. El resto queda en claro.
- Tareas: del día, hora opcional (sin hora = todo el día, medianoche de Mexico City, `endAt: null`), estados `open`/`done`, paciente opcional, sin cobro.
- Etiquetas: 5 precargadas con `seed-defaults` (Primera consulta, Seguimiento, Actualizar rutina, Actualizar dieta, Pendiente); ella las renombra, recolorea o archiva.
- Tiempo: UTC en la base; la API exige instantes con zona. La conversión día → instante usa `Intl` (`utils/zonedTime.ts`), sin dependencias nuevas. Consulta por rango de hasta 62 días y 1000 eventos; sin chequeo de traslapes.
- Cascada: `calendarEvents` se suma a las purgas al borrar un paciente.
- `GET /charges` responde `data = { items, meta, pendingCents }` (forma del DTO `ChargeList`), a diferencia de las otras listas, donde `meta` va al nivel de arriba.
- Auditoría (módulo `calendar`): solo ids, nombres de campo y estados; nunca títulos, notas ni montos.
- Los colores por estado (rojo para cancelada o no asistió, borde amarillo para por confirmar) son de la interfaz (F5); la API solo entrega `status`.
- Tras cambiar tipos en `packages/shared`, correr `pnpm --filter @app/shared build`.
- Revisión de código (2026-12-04): sin hallazgos críticos ni importantes. Corregidos: pasar a `attended`/`no_show` ahora también condiciona la escritura a que `startAt` no haya cambiado (un reagendado simultáneo ya no se cuela), y `GET /charges` dejó de aceptar un `sort` que ignoraba. Dejados a propósito: editar `feeCents` mientras otra petición marca el pago puede saltarse el 409 (una sola usuaria); el tope de 1000 eventos del rango no avisa al cortar.
- Verificación: recorrido con curl en una base temporal (seed dos veces con 5 etiquetas, paciente, cita de mañana → `attended` 409, confirmar, reagendar y ver `pending_confirmation`, cita de ayer atendida con cobro pendiente en `/charges?status=pending` y en el saldo, marcarla pagada, corrección a `confirmed`, tarea de todo el día y con hora en el rango, borrar un evento, borrar al paciente inactivo con purga de sus eventos); `calendarevents.content` empieza con `v1:` y ni la auditoría ni los logs contienen títulos, notas ni montos.

---

## B7 — Recordatorios

Plan: `docs/superpowers/plans/2026-12-06-b7-reminders.md` (20 tareas, cuatro bloques). Rama `feat/b7-reminders`.

**Decisiones (2026-12-04 y 2026-12-07)**
- Telegram es solo para ella (un único chat). A los pacientes se les recuerda por WhatsApp con enlaces `wa.me`, sin la API de Meta.
- Avisos: resumen del día (7:00), antes de cada cita (30 min), pendientes con hora, y recordatorio al paciente 24 h y 2 h antes con botón. La hora y los minutos se editan en Ajustes.
- Tolerancia de 1 h; `lead` nunca sale después de que empiece la cita; `task_start` tiene la hora completa.
- `reminder.sentAt` pasa a cuatro marcas (`dayBeforeSentAt`, `twoHoursSentAt`, `leadSentAt`, `taskStartSentAt`); mover un evento las limpia.
- Los mensajes solo llevan hora, nombre y etiqueta. El job nunca descifra el contenido.
- `setInterval` de 60 s (sin `node-cron`), una sola réplica. El webhook se autentica con el header secreto (sin raw body) y admite 64 kb.
- `TELEGRAM_*` van las tres o ninguna.

**Cierre (2026-12-07)**
- Revisión de código: sin hallazgos críticos. Corregidos: los índices de los avisos se crean al arrancar (producción usa `autoIndex: false` y sin ellos el resumen se repetía cada minuto); un evento que falla ya no corta el resto del tick; mover una tarea limpia las marcas aunque se reclamen a mitad del guardado; el aviso de 2 h dice "Su cita es pronto" (puede salir hasta 1 h tarde); un resumen largo se recorta a 4096 caracteres con "y N más"; el apagado espera el tick en curso. Pendiente de decidir: invalidar el enlace de vinculación al desvincular (`docs/TODO.md`).
- Verificación: typecheck, build, 1282 tests y `pnpm audit --prod` sin vulnerabilidades; recorrido con curl en una base desechable (secreto malo → 401, vincular, avisos de 24 h y 2 h liberados con un token falso y enviados una sola vez con respuesta simulada, reagendar limpia las marcas, enlace de WhatsApp, `/stop`); ni los logs ni `AuditLog` contienen `chatId`, tokens, teléfono, título ni notas.
- Falta fuera del código: prueba con un bot real antes del despliegue.

---

## B8 — PDF e Inicio

Plan: `docs/superpowers/plans/2026-12-07-b8-pdf-overview.md` (17 tareas, cuatro bloques). Rama `feat/b8-pdf-overview`.

**Decisiones (2026-12-07)**
- La revisión de seguridad de todo el backend sale de B8 y es el hito B9.
- Tres PDF: plan del paciente (lo que ella le manda), expediente (interno, con clínicos) e historial de seguimiento.
- El PDF del paciente usa el diseño A "Marcador", adelantado de D1: carta; página 1 vertical (progreso), 2 (dieta) y 3 (rutina) horizontales. Dieta y rutina se ajustan a una hoja.
- Métricas base nuevas: metabolismo basal y calorías diarias (kcal).
- Sin `lineHeight` a nivel de página en react-pdf (rompe los documentos largos).
- Límite de 20 PDF cada 15 min; nada se guarda y no hay enlaces públicos.
- Inicio: planes por renovar según el plan que termina más tarde de cada paciente activo (un borrador más nuevo lo quita de la lista).

**Cierre (2026-12-07)**
- Revisión de código: sin hallazgos críticos. Corregidos: un nombre de comida largo ("Postentrenamiento") se encimaba con el lunes y un título de descanso se salía de su columna; un nombre de paciente largo con logo partía la primera página en dos; el logo se pide a Cloudinary a un máximo de 600×300; `engines.node` pasa a `>=22.12`. Pendientes anotados en `docs/TODO.md`.
- Verificación: typecheck, build, 1376 tests y `pnpm audit --prod` sin vulnerabilidades; recorrido con curl contra `node dist/server.js` en una base desechable (login con TOTP, paciente, dos mediciones, plan con rutina, excepciones y dieta, los tres PDF revisados a la vista, overview, 401 sin sesión, 404 con id inexistente o mal formado, 429 en la descarga 21); ni `AuditLog` ni los logs contienen datos del paciente.
- Falta fuera del código: ver el PDF con el logo real una vez configurado Cloudinary.

---

## B9 — Revisión de seguridad del backend

Plan con los hallazgos: `docs/superpowers/plans/2026-12-07-b9-security-review.md`. Rama `feat/b9-security-review`.

**Resultado (2026-12-07):** sin hallazgos críticos; uno alto (índices ausentes en producción), cinco medios y varios bajos. `pnpm audit --prod` sin vulnerabilidades.

**Decisiones**
- Los índices de todos los modelos se crean al arrancar; si uno falla, la API no levanta.
- Historial en PDF: últimas 52 mediciones.
- Telegram: desvincular anula el enlace pendiente; un enlace no reemplaza un chat vinculado.
- Producción exige `TRUST_PROXY_HOPS` y no admite apagar cookies seguras ni rate limit.
- Planes, citas y mediciones de un paciente borrado responden 404.
- El filtro XSS solo actúa sobre textos que podrían abrir una etiqueta (en lugar de anotar campo por campo como decía el plan).
- Login: además del límite por IP, 10 fallos por hora por correo.
- El mínimo de caracteres distintos de un secreto es 10, no 16: 16 rechazaría secretos hexadecimales válidos.
- El corte de la descarga del logo (B4 del plan) era un falso positivo: salir del bucle ya cancela el stream.

**Cierre (2026-12-07)**
- Revisión de código: sin hallazgos críticos ni altos. Corregidos: los restos de un paciente borrado respondían 404 también al borrarlos; sus cobros seguían contando; el enlace de WhatsApp daba 409 en lugar de 404; un índice que fallara al arrancar no decía cuál.
- Verificación: typecheck, build, 1405 tests y `pnpm audit --prod` sin vulnerabilidades; recorrido contra `node dist/server.js` en modo producción con una base desechable (arranques inválidos abortan, índices creados, `RPE >8` y `<70 kg` intactos, token de Telegram anulado, 404 en restos, 429 en el 6.º login); los logs no contienen datos del paciente.
- PDF del historial con 365 mediciones y 20 métricas: de 8.7 s a 0.4 s en la máquina de desarrollo.

## B10a — Acceso del paciente a la libreta

Spec: `docs/superpowers/specs/2026-12-07-workout-log-design.md`. Rama `feat/b10a-portal-access`.

**Cierre (2026-12-07)**
- Revisión de seguridad: sin hallazgos graves. Corregidos: un bloqueo que quedara a medias ahora se completa; una renovación en curso ya no sobrevive al cierre de sesión. Queda por decidir si reagendar una cita pasada debe revivir un acceso vencido (ver `TODO.md`).
- Verificación: typecheck, build, 1467 tests y `pnpm audit --prod` sin vulnerabilidades; recorrido contra `node dist/server.js` en modo producción con una base desechable (invitación, PIN, bloqueo, 429, aislamiento, vencimiento por agenda y cascada); los logs no contienen datos del paciente.

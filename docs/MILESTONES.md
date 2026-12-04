# FitLuz — Tablero de milestones

Fuente de verdad de qué está realmente hecho. La spec completa vive en
`docs/superpowers/specs/2026-12-03-fitluz-crm-design.md`; el plan de cada hito vive en
`docs/superpowers/plans/`. Los pendientes legales y de respaldos están en `docs/TODO.md`.

**Cómo se trabaja:** cada hito es una rama propia. Se ejecuta por bloques de tareas (contexto fresco en cada
chat). Un chat nuevo arranca leyendo este tablero y el plan del hito; no depende de un prompt largo.
Los commits los hace Manuel; las tareas se encadenan sin esperar un commit entre una y otra.

| Hito | Fase | Estado | Rama | Notas |
|---|---|---|---|---|
| B0 — Fundaciones y seguridad | A | ✅ Hecho y mergeado a `main` (Tasks 1–16 + correcciones de la revisión final) | `feat/b0-execution` (mergeada) | Ver detalle abajo |
| B1 — Auth + 2FA | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 1–15, 202 tests) | `feat/b1-auth` | Plan: `docs/superpowers/plans/2026-12-03-b1-auth.md` |
| B2 — Pacientes, ajustes, consentimiento | A | ✅ Hecho, revisado y mergeado a `main` (Tasks 1–20, 384 tests) | `feat/b2-patients` | Plan: `docs/superpowers/plans/2026-12-03-b2-patients.md` |
| B3 — Seguimiento y exportaciones | A | ✅ Hecho y revisado, pendiente de merge a `main` (Tasks 1–19, 535 tests) | `feat/b3-tracking` | Plan: `docs/superpowers/plans/2026-12-04-b3-tracking.md` |
| B4 — Biblioteca (ejercicios y alimentos) | A | ⏳ Pendiente | — | |
| B5 — Planes y plantillas | A | ⏳ Pendiente | — | |
| B6 — Agenda y cobros | A | ⏳ Pendiente | — | |
| B7 — Recordatorios | A | ⏳ Pendiente | — | |
| B8 — PDF e Inicio, revisión de seguridad | A | ⏳ Pendiente | — | Suma los PDF del expediente y del historial de seguimiento (movidos desde B3) |
| D1 — Dirección visual | B | ⏳ Pendiente | — | Sección por sección, shell primero, iconos Phosphor |
| F0–F6 — Frontend | C | ⏳ Pendiente | — | |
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

# FitLuz — Tablero de milestones

Fuente de verdad de qué está realmente hecho. La spec completa vive en
`docs/superpowers/specs/2026-12-03-fitluz-crm-design.md`; el plan de cada hito vive en
`docs/superpowers/plans/`. Los pendientes legales y de respaldos están en `docs/TODO.md`.

**Cómo se trabaja:** cada hito es una rama propia. Se ejecuta por bloques de tareas (contexto fresco en cada
chat). Un chat nuevo arranca leyendo este tablero y el plan del hito; no depende de un prompt largo.
Los commits los hace Manuel; las tareas se encadenan sin esperar un commit entre una y otra.

| Hito | Fase | Estado | Rama | Notas |
|---|---|---|---|---|
| B0 — Fundaciones y seguridad | A | 🟡 En curso: bloque B0-a hecho (Tasks 1–6) | `feat/b0-execution` | Ver detalle abajo |
| B1 — Auth + 2FA | A | ⏳ Pendiente | — | |
| B2 — Pacientes, ajustes, consentimiento | A | ⏳ Pendiente | — | Decidir antes: llave derivada (KDF) y AAD del cifrado de campos |
| B3 — Seguimiento y exportaciones | A | ⏳ Pendiente | — | |
| B4 — Biblioteca (ejercicios y alimentos) | A | ⏳ Pendiente | — | |
| B5 — Planes y plantillas | A | ⏳ Pendiente | — | |
| B6 — Agenda y cobros | A | ⏳ Pendiente | — | |
| B7 — Recordatorios | A | ⏳ Pendiente | — | |
| B8 — PDF e Inicio, revisión de seguridad | A | ⏳ Pendiente | — | |
| D1 — Dirección visual | B | ⏳ Pendiente | — | Sección por sección, shell primero, iconos Phosphor |
| F0–F6 — Frontend | C | ⏳ Pendiente | — | |
| P1 — Producción | D | ⏳ Pendiente | — | Decidir respaldos de Atlas antes de cargar pacientes reales |

---

## B0 — Fundaciones y seguridad

Plan: `docs/superpowers/plans/2026-12-03-b0-foundations.md` (16 tareas, tres bloques).

| Bloque | Tareas | Estado |
|---|---|---|
| B0-a | 1–6: monorepo y `shared`, esqueleto de `apps/api`, AppError/asyncHandler/sendResponse, `loadEnv`, logger sin PII, cifrado AES-256-GCM | ✅ Hecho (suite: 4 archivos, 27 tests; typecheck limpio) |
| B0-b | 7–12: sanitizers NoSQL/XSS, verifyOrigin/rateLimit/validate/notFound, errorHandler, conexión a DB, AuditLog, `buildApp` y health | ⏳ Pendiente |
| B0-c | 13–16: `parseListQuery`, `server.ts`, `.env` de ejemplo, Dockerfile, README y verificación final (typecheck, test, build, audit, curl, Docker) | ⏳ Pendiente |

**Decisiones y datos del entorno**
- TypeScript 7.0.2 (el plan no fijaba versión). También: vitest 5.1.2, mongoose 9.13.1, pino 10, joi 18, Express 5.3.0, Node 22.16.
- `pnpm-workspace.yaml`: `allowBuilds` con `esbuild: true` y `mongodb-memory-server: false` (solo se usa en tests y descarga mongod al primer uso). Decidido por Manuel el 2026-12-03.
- Un solo test: `pnpm --filter @app/api exec vitest run <archivo>` (`test -- archivo` no filtra).
- Aviso inofensivo de vitest sobre `configLoader: 'native'`; opción futura: renombrar a `vitest.config.mts`.

**Observaciones de seguridad abiertas (revisar antes de B2)**
- `fieldCipher` deriva la llave con `sha256(secret)` sin sal ni KDF, sin versión en el payload y sin AAD que ate el cifrado a su campo/registro. Aceptable con `ENCRYPTION_KEY` aleatoria, pero conviene decidirlo antes de cifrar datos clínicos reales, porque cambiar el formato obliga a migrar.

**Pendiente de B0 al cerrar:** merge a `main` tras tu revisión, y luego B1.

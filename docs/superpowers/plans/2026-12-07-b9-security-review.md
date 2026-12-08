# B9 — Revisión de seguridad del backend: hallazgos y propuesta

## Contexto

B0–B8 están en `main` (3dee08f). B9 revisa todo `apps/api` y `packages/shared`, no solo un diff. La revisión se hizo contra `BACKEND_SECURITY_GUIDELINES.md` y la sección Seguridad de la spec, e incluye los tres pendientes ya anotados. Hasta ahora solo hubo lectura de código y `pnpm audit --prod`; no se cambió nada. Cada hallazgo de abajo se leyó en el código. Los de mayor peso (índices, sanitizador, Telegram, cascada, PDF) los confirmé yo mismo en el código.

**Resultado general:** no hay hallazgos críticos. El núcleo de auth está bien: el 2FA se exige antes de abrir sesión, el refresh rota de forma atomica y detecta reuso, el TOTP no se puede reusar y el cifrado AES-GCM usa AAD. `pnpm audit --prod` da "No known vulnerabilities found". Solo los `.env.*.example` están versionados.

---

## Hallazgos por severidad

### Alta

**A1. En producción solo existen los índices de los recordatorios. Bloquea el despliegue.**
- `config/db.ts:36` usa `autoIndex: false` en prod. `server.ts:54` solo crea los índices de `DigestRun`, `TelegramLink` y `TelegramLinkToken`, y solo si Telegram está configurado. El script `sync-indexes` está anotado para P1, pero no existe.
- Sin esos índices se pierden varias garantías:
  - Un solo plan activo por paciente (`Plan.ts:34`, índice único parcial; `planLifecycle.ts` depende de él).
  - Una medición por paciente y fecha (`Measurement.ts:16`).
  - Nombres únicos (`nameKey`) en Tag, CalendarLabel, Food y Exercise.
  - `ConsentToken`: único por paciente y por hash, más su TTL. Sin el índice único, dos `consent-link` simultáneos pueden dejar dos enlaces válidos, y los tokens vencidos se acumulan.
- En desarrollo y en los tests no se nota, porque ahí `autoIndex` está activo.

### Media

**M1. El PDF del historial no tiene tope y bloquea el servidor (pendiente B8).**
- Ruta: `measurementRoutes.ts:47` → `trackingPdfService.ts:26` llama a `measurements.history(patientId)` sin `limit`. `measurementReader.ts:53-56` ya acepta `limit` y se queda con los registros más recientes.
- `renderToBuffer` de react-pdf corre en el hilo principal. Mientras arma el PDF, se detienen el login, el webhook de Telegram y el scheduler. Tus ~27 s con 365 registros encajan con esto; yo no lo volví a medir.
- Lo agrava `pdfRenderer.ts:29-34`: ante cualquier falla, vuelve a armar el documento completo sin el logo, aunque la falla no tenga que ver con el logo.
- El limitador cuenta peticiones (20 cada 15 min). No limita cuántos PDF se arman a la vez.

**M2. Desvincular Telegram no invalida el enlace pendiente (pendiente B7). Y hay algo más grave en el mismo flujo.**
- `telegramLinkService.ts:57-60`: `unlink` borra solo el `TelegramLink`. El `TelegramLinkToken` sigue vivo sus 10 minutos.
- `telegramLinkService.ts:47-54`: `consume` hace upsert de `chatId` sin revisar si ya hay un chat vinculado. Cualquier token vigente **reemplaza en silencio** el chat de ella.
- Efecto: los avisos (nombre del paciente, teléfono en el botón de WhatsApp, horario de la cita) llegan al chat del atacante y ella no se entera.

**M3. `loadEnv` acepta en producción valores que apagan protecciones.**
- `NODE_ENV` puede ser `development` o `test` en el despliegue (`env.ts:97-98`). Con `development`, la cookie deja de ser `Secure`, el rate limit se apaga, `localhost:3000` entra a la whitelist y los errores devuelven el stack. Con `test`, no se registra ningún log. El Dockerfile pone `production`, pero una variable de Railway lo puede sobrescribir.
- Con `NODE_ENV=production`, aún se aceptan `COOKIE_SECURE=false` y `RATE_LIMIT_ENABLED=false` (`env.ts:123-124`).
- `TRUST_PROXY_HOPS` vale 0 por defecto (`env.ts:126-132`).
  - Si queda en 0 detrás del proxy de Railway, todos comparten una sola IP: 5 logins fallidos bloquean a ella 15 min, y el límite global se reparte entre todos.
  - Si queda más alto que los saltos reales, un `X-Forwarded-For` falso esquiva todos los limitadores.

**M4. Paciente borrado con una cascada fallida: sus datos clínicos siguen accesibles.**
- `patientService.ts:158-167` borra al paciente primero y después corre las cascadas con `allSettled`. Si una falla, solo queda en el log y en `AuditLog`; nunca se reintenta.
- Las lecturas de hijos por id no revisan que el paciente exista: `GET /plans/:id`, `GET /calendar-events/:id`, el rango del calendario y la medición por id. Siguen devolviendo contenido descifrado después de una cancelación ARCO.

**M5. `<` y `>` se guardan como `&lt;` y `&gt;` (pendiente B8). Es integridad de datos, no una vulnerabilidad.**
- `middlewares/sanitizeInput.ts` exenta por nombre de clave y corre **antes** que Joi (`app.ts:64-67`). Dos consecuencias:
  - En los campos no exentos, `noMarkup` nunca ve el `<` original, porque ya llega escapado.
  - Los `max()` miden el texto ya escapado: una meta de 299 caracteres con dos `>` se rechaza por "larga".
- Campos afectados:
  - Dentro del plan: `load`, `reps`, `rest`, título y nombres de comidas y porciones.
  - Título de la cita.
  - `Patient.goal` (su validador no tiene `noMarkup`) y título del plan.
  - Nombres de biblioteca, etiquetas y métricas.
  - De Ajustes: `clinicName`, que sale en el encabezado del PDF, y `waMessageTemplate`.
- Hoy no hay ninguna salida que interprete HTML. El PDF usa `Text`, el CSV va entrecomillado, Telegram va sin `parse_mode`, WhatsApp va con `encodeURIComponent`, y `apps/web` todavía no existe.

### Baja

- **B1.** El login solo se limita por IP; no hay bloqueo por cuenta (`authRoutes.ts:24-29`). Un ataque desde muchas IP no tiene tope sobre la contraseña, aunque el TOTP sigue protegiendo la sesión.
- **B2.** `JWT_SECRET` y `ENCRYPTION_KEY` solo se validan por longitud: se aceptan iguales entre sí, o 48 veces la misma letra (`env.ts:89-106`).
- **B3.** `page` sin tope de dígitos en ejercicios y alimentos (`exerciseValidators.ts:41`, `foodValidators.ts:35`). Un `skip` enorme probablemente devuelve 500 en vez de 400. No lo comprobé corriendo el servidor.
- **B4.** `fetchLogo.ts:20-30` no cancela la descarga al pasar los 2 MB; el timeout de 5 s la termina de todos modos.

### Informativos (sin cambio de código; se anotan en TODO)

- A Telegram, que es un tercero, llegan nombre, teléfono y horario. El aviso de privacidad debe nombrarlo como encargado.
- `goal` y los nombres de etiquetas van en claro. La spec lo permite, pero una etiqueta "Diabetes" es dato sensible. Decisión de ella o de su asesor.
- Un enlace de consentimiento filtrado permite aceptar en nombre del paciente durante 7 días. No hay forma de revocarlo salvo generar uno nuevo.
- El logout no invalida el JWT de acceso: sigue sirviendo hasta 15 min. Es una concesión aceptada por el estándar.
- Tras un `reset-2fa`, la contraseña sola alcanza para enrolar un TOTP nuevo hasta que ella lo haga.
- No se audita la lectura de datos clínicos; las exportaciones y los PDF sí se auditan.
- `AuditLog` guarda IPs y no tiene plazo de conservación.
- La edición de pacientes tiene la misma carrera de lectura-escritura que ya está anotada para planes y mediciones.
- La imagen base `node:22-slim` no está fijada a una versión.
- Cuando exista `apps/web`, las páginas de consentimiento necesitan `Referrer-Policy: no-referrer`, porque el token va en la URL.

### Verificado como correcto (resumen)

- **Sesión y auth:** cookies HttpOnly, SameSite=strict y Secure por variable de entorno; JWT HS256 fijo y con `purpose`; `sessionVersion` revisado en cada request; bcrypt 12 y señuelo de hash contra la enumeración; limitador 5/15 min compartido por login y TOTP.
- **Entrada:** `mongoSanitize` recursivo (arrays y prototype pollution); Joi con `stripUnknown` en todas las rutas; regex escapadas y `sort` en lista blanca.
- **Pipeline:** helmet → CORS → verifyOrigin con una sola whitelist → límites de body.
- **Consentimiento:** token de 256 bits guardado como hash, de un solo uso y atómico; 404 genérico; limitador propio.
- **Webhook de Telegram:** secreto comparado con `timingSafeEqual`.
- **Uploads:** detección por magic bytes y SVG rechazado.
- **Logo del PDF sin SSRF:** solo `res.cloudinary.com`, sin redirecciones.
- **Logs y auditoría:** pino con redacción; `AuditLog` append-only y best-effort.
- **Contenedor:** corre como `USER node`.

---

## Propuesta de corrección

Marco con ⚖️ los puntos que cambian comportamiento y que decides tú; va mi recomendación en cada uno. Lo que no lleva marca es corrección sin decisión de negocio.

| # | Hallazgo | Propuesta | Decisión |
|---|---|---|---|
| 1 | A1 | Al arrancar, crear los índices de **todos** los modelos con `createIndexes()`, sin importar si hay Telegram. Se generaliza `reminderIndexes.ts` a `ensureIndexes.ts`. Si falla, el proceso no arranca. Así el `sync-indexes` de P1 deja de hacer falta para la integridad. | ⚖️ Recomiendo crearlos al arrancar en lugar de un script aparte. |
| 2 | M1 | El PDF del historial toma las **últimas 52 mediciones** (≈1 año semanal) vía `limit`, con una nota en el PDF: "Últimas 52 mediciones; el CSV tiene el historial completo". `pdfRenderer` reintenta sin logo solo si la falla viene del logo. Se mide el peor caso antes y después. | ⚖️ El número N es tuyo (recomiendo 52). Si con 52 sigue tardando más de unos 3 s, propongo además armar un solo PDF a la vez (503 "Hay otro PDF generándose"). |
| 3 | M2 | `unlink` borra primero el `TelegramLinkToken` y después el link. `consume` **rechaza** el token si ya hay un chat vinculado: ella tiene que desvincular antes. | ⚖️ Recomiendo ambas cosas. |
| 4 | M3 | Con `NODE_ENV=production`, `loadEnv` rechaza `COOKIE_SECURE=false` y `RATE_LIMIT_ENABLED=false`, y exige `TRUST_PROXY_HOPS` explícito, sin default. Para cubrir un `NODE_ENV` mal puesto, el Dockerfile fija `APP_RUNTIME=container` y `loadEnv` exige `production` cuando esa marca existe. | ⚖️ Hay que poner `TRUST_PROXY_HOPS` en Railway (anotar en el runbook de P1). |
| 5 | M4 | Helper `assertPatientExists` en las lecturas por id de planes, eventos y mediciones: responden 404 si el paciente ya no existe. El reintento de la cascada queda como TODO. | ⚖️ Recomiendo el 404. |
| 6 | M5 | Exención declarativa: un helper `plainText(max)` en Joi (= `noMarkup` + `max`), y `sanitizeInput` exenta las rutas de los campos que lo usan. Se aplica a los campos de la lista de arriba. **No** se exenta la clave `name` en bloque: los nombres pasan a `plainText` uno por uno. Los datos actuales de desarrollo se reinician; aún no hay pacientes reales, así que no hace falta migración. | ⚖️ Alternativa: quitar por completo el `xss` en la entrada y confiar en el escape de salida. Se aparta de tu estándar §5, así que no la recomiendo. |
| 7 | B1 | Contador de fallos por correo (10 por hora), con mensaje genérico y el mismo tiempo de respuesta. | ⚖️ Opcional; recomiendo hacerlo, es una sola cuenta admin. |
| 8 | B2 | `loadEnv` rechaza `JWT_SECRET === ENCRYPTION_KEY` y los valores con menos de 16 caracteres distintos. | — |
| 9 | B3 | `page` pasa a `^\d{1,6}$`, como en las demás listas. | — |
| 10 | B4 | `fetchLogo` cancela la lectura al pasar el tope. | — |
| 11 | Informativos | Se anotan en `docs/TODO.md` (privacidad o Telegram, etiquetas en claro, Referrer-Policy en F1, plazo del `AuditLog`, imagen fijada en P1). Sin código. | — |

---

## Pasos previos (antes de cualquier código de B9)

1. Renumerar la libreta de entrenamiento de B9 a **B10**:
   - `docs/MILESTONES.md`: fila "B10 — Libreta de entrenamiento (API)", 📝 Diseño por aprobar, "Va después de B9".
   - `docs/TODO.md`: encabezado "Libreta de entrenamiento (B10 / F7)".
   - `docs/superpowers/specs/2026-12-07-workout-log-design.md:75`: "B10 Libreta (API)".
   - Buscar otros "B9" en la spec nueva.
2. `git switch main` (los cambios sin commitear se llevan), `git pull`, `git switch -c feat/b9-security-review`.
3. Commit solo de esos 4 docs: `docs: add workout log design (B10, pending approval)`, sin Co-Authored-By. No se implementa nada de B10.
4. Escribir el plan de B9 en `docs/superpowers/plans/2026-12-07-b9-security-review.md` con las decisiones que tomes aquí.

## Ejecución

- TDD por punto. Para cada uno, primero un test que falle:
  - Índices: un test que verifique que existen con `autoIndex: false`.
  - Telegram: el token muere al desvincular, y `consume` rechaza si ya hay un chat vinculado.
  - Paciente borrado: 404 en las lecturas de hijos.
  - `loadEnv`: casos de producción.
  - `sanitizeInput`: "RPE >8" y "<70 kg" se guardan tal cual; `<script>` se rechaza con 400.
  - PDF: N registros.
  - `page`: 400.
- Archivos principales: `services/reminderIndexes.ts` → `ensureIndexes.ts`, `server.ts`, `config/env.ts`, `apps/api/Dockerfile`, `services/telegramLinkService.ts`, `services/trackingPdfService.ts`, `services/pdfRenderer.ts`, `integrations/logo/fetchLogo.ts`, `middlewares/sanitizeInput.ts`, `validators/plainText.ts` y los validadores de plan, paciente, ajustes, biblioteca y calendario; `services/planService.ts`, `calendarEventService.ts`, `measurementLookups.ts`; `validators/exerciseValidators.ts`, `foodValidators.ts`.
- Se reutiliza: `measurementReader.history({ limit })`, `noMarkup` (`validators/plainText.ts`), el patrón de `ensureReminderIndexes` y `createRateLimiter`.
- `requesting-code-review` al final.

## Verificación

- Typecheck, build, la suite completa y `pnpm audit --prod`. Si fallan `tagService.test.ts` o `exerciseService.test.ts`, se repiten antes de darlos por intermitentes.
- Recorrido con curl contra `node dist/server.js`, con las variables pasadas por entorno en la línea de comando y una base desechable (`fitluz_b9_tmp`, que se borra al final). Sin tocar `.env.*.local`.
  - Arranque con `NODE_ENV=production` y `TRUST_PROXY_HOPS` sin poner: debe abortar con un mensaje claro.
  - Arranque válido: los índices existen (`getIndexes`).
  - Plan con "RPE >8" y meta "<70 kg": se guardan bien y salen bien en el PDF.
  - `<script>`: 400.
  - Historial de 365 mediciones: tiempo del PDF antes y después del tope.
  - Desvincular y luego usar el token viejo: rechazado.
  - Paciente borrado: 404 en los hijos.
- Cierre: B9 ✅ en `docs/MILESTONES.md` con decisiones y verificación; `docs/TODO.md` actualizado; los commits, el merge a `main` y el push los hago yo con tu permiso del proyecto, sin Co-Authored-By.

## Decisiones (aprobadas el 2026-12-07)

Plan aprobado con todas las recomendaciones: índices al arrancar, tope de 52 mediciones, ambas correcciones de Telegram, variables obligatorias en producción, 404 en hijos de paciente borrado, exención declarativa y límite de login por correo.

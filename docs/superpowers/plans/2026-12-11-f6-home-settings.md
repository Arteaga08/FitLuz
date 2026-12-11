# F6 — Inicio, Ajustes y Cuenta (plan)

> Plan aprobado el 2026-12-11.

## Contexto

Inicio es un `EmptyState`, Cuenta es un diálogo con la línea de 2FA fija y "Ajustes" deshabilitado, y Ajustes no existe. La API ya tiene casi todo (`/overview`, `/settings` y logo, `/calendar-labels`, `/telegram`, `/privacy-notices`, `GET /public/privacy-notice`, `/auth/me`). Solo falta el tema.

Decidido contigo (2026-12-11):
- **Cambio de API autorizado: `theme` en Settings** (`ultravioleta | carmin | tiza | pulso`, `ultravioleta` por defecto). Cualquier otro cambio, con permiso.
- **Etiquetas en Ajustes:** las de la **agenda** (citas y pendientes): crear, renombrar, recolorear y archivar. Las de pacientes (`/tags`) no se tocan.
- **Maqueta primero:** lo que falta se dibuja en `docs/design/mockups/` y no hay código de la web hasta que la apruebes.

Fuera de alcance: etiquetas de pacientes, F3b, tema para el paciente (sigue en Ultravioleta), cambiar contraseña, pruebas con bot o Cloudinary reales (van al final).

## Se reutiliza

- F5: `PaidPromptDialog`, `lib/agenda/markAttended.ts`, `AgendaProvider` (`revision`, `changed()`, `openEvent`), `useWhatsappReminder`, `calendarApi.setStatus`, `appointmentActions.ts`, `useFileParams.openRecord`, `eventLook.tagStyle`.
- Kit: `useResource`, `Dialog`, `ConfirmDialog`, `TextField`, `TextArea`, `Select`, `Chip`, `Button`, `InlineError`, `EmptyState`, `Skeleton`, `LoadError`, `useToast`, `formatMoney`, `SignOutButton`, `lib/brand/brandColors.ts`.
- Temas: tablero `JQv282UruCSeUgBZ51SNAe` (`Ultravioleta`, `Carmin`, `Tiza` y `Main` = "3. Pulso"), solo lectura.

## Cambio en la API (autorizado: `theme`)

Pruebas primero en `tests/{models/Settings,validators/settingsValidators,services/settingsService}.test.ts`.
- Nuevo `config/theme.ts` (`THEMES`, `DEFAULT_THEME`).
- `models/Settings.ts` (enum con default), `validators/settingsValidators.ts` (`valid(...THEMES)`, mensaje en español), `services/settingsStore.ts` (`doc.theme ?? DEFAULT_THEME`: las lecturas `lean` no aplican el default).
- `packages/shared`: `ThemeId` y `theme` en `SettingsDto`; luego `pnpm --filter @app/shared build`.
- Sin script de conversión.

## Cómo lo resuelve la web

1. **Inicio** (`lib/home/homeSections.ts` 🧪): `GET /overview` con `useResource('overview', …, revision)`; fecha en el subtítulo. Citas con estado, Confirmar, Atendida ("¿Te pagó?" si `asksPayment`), WhatsApp y Ver expediente (Seguimiento); tocar la fila abre el detalle de F5. Pendientes con casilla. Planes por renovar ("En N días" o "Vencido") abren Planes. "Sin pagar" solo si `count > 0`, con total; abre Citas y cobros. Todo cambio llama `changed()`.
2. **Cuenta:** 2FA real (`user.twoFactorEnabled`); "Ajustes" activo, abre un panel.
3. **Ajustes, general** (`lib/settings/settingsForm.ts` 🧪): pesos a centavos, solo se manda lo cambiado, "Hola {nombre}," fijo (vacío = mensaje por defecto), `router.refresh()` al guardar, errores junto al campo.
4. **Logo:** JPEG, PNG o WebP de 2 MB; vista y Quitar. En desarrollo la API usa su stub y la imagen no se ve.
5. **Color:** "Color del tema" (`null`) y las muestras que pasan contraste contra el tema activo.
6. **Tema:** bloques en `app/tokens.css` (colores, fuentes, esquinas); `OwnerShell` lo aplica en el servidor con `html:has([data-owner-theme='…'])`; fuentes con `next/font` y `preload: false` fuera del tema por defecto; selector con 4 vistas previas.
7. **Etiquetas de la agenda:** `calendarApi.createLabel` y `updateLabel`; las archivadas siguen pintando los eventos viejos.
8. **Telegram:** sin configurar, sin vincular o vinculado; Vincular (enlace de 10 min), Desvincular con confirmación; hora del resumen (0–23) y aviso (5–120 min).
9. **Aviso de privacidad:** versión y fecha, "Ver aviso", "Publicar versión nueva" (50–50 000) con "Todos tus pacientes tendrán que volver a aceptarlo."

## Bloques

🧪 = TDD. Cada bloque termina en verde (`pnpm --filter @app/web test`, `typecheck`, `lint`; en el 4 además la suite de la API). En cada checkpoint, solo lo que hay que revisar en `pnpm dev` (3100, dev@fitluz.local). Al aprobar: commit, merge y push a `main`, sin Co-Authored-By.

- **Bloque 0 — Arranque.** Rama `feat/f6-home-settings`, este plan y la fila F6 en curso.
- **Bloque 1 — Maqueta (checkpoint de diseño).** Temas y selector, color filtrado por contraste, Etiquetas, Telegram, Aviso, casillas, vacíos y errores de Inicio, Cuenta sin 2FA. Puerto libre (no 3000, 3100 ni 4000).
- **Bloque 2 — Inicio.** `lib/home/homeSections.ts` 🧪, `lib/api/overview.ts`, `components/home/`, `messages.home`.
- **Bloque 3 — Cuenta y Ajustes generales.** `SettingsDialog`, `lib/settings/{settingsForm,waTemplate}.ts` 🧪, `lib/brand/swatches.ts` 🧪, `settingsApi.update/uploadLogo/removeLogo`.
- **Bloque 4 — Tema (API + web).** `theme` con pruebas primero, tokens y fuentes, `ThemePicker`, revisión en los 4 temas con un color de marca oscuro.
- **Bloque 5 — Etiquetas, Telegram, Aviso y cierre.** Tablero y plan al día, `requesting-code-review`, `verification-before-completion`, build, suite de la API y recorrido en el navegador.

## Cuándo abrir otro chat

Bloques 0 y 1 en el primer chat; después un bloque por chat, en **modo normal**:

> FitLuz F6, bloque N. Lee `docs/MILESTONES.md` (fila F6), `docs/superpowers/plans/2026-12-11-f6-home-settings.md` y la maqueta aprobada en `docs/design/mockups/`. Rama `feat/f6-home-settings`. La API solo cambia en lo autorizado (`theme`); cualquier otro cambio, pídeme permiso. Reviso con mi `pnpm dev` (3100, dev@fitluz.local); no toques mi `.env.development.local` ni los puertos 3000, 3100 y 4000; los pacientes "Prueba …" y sus citas se quedan. Para tus pruebas usa otros puertos y Mongo local con `TSX_TSCONFIG_PATH` apuntando a `apps/api/tsconfig.json`, y apaga tus procesos por puerto. Detente en el checkpoint y dime solo lo que tengo que revisar. Al aprobar, commit, merge y push a `main`, sin Co-Authored-By.

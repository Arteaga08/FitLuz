# F7 — Libreta de entrenamiento, web (plan)

> Plan aprobado el 2026-12-11.

## Contexto

La API de libreta está completa (B10a, B10b, B10c-1/2/3, B11, B12): paciente en `/portal` (`week`, `plan`, `plan/pdf`, `summary`, `workout-logs`), dueña en `/me` (rutinas y registros) y expediente en `/patients/:id/workout-logs` (lectura y comentarios). En la web, las 5 rutas de `/mi-libreta` y `/libreta` son placeholders; `LibraryTab` del expediente solo tiene invitar y revocar acceso; no hay cliente de API de libreta.

"Sesión compartida" = la misma pantalla de sesión para paciente y dueña. Los dos escriben el mismo registro, con control de `version` (un 409 avisa que cambió).

Decidido contigo (2026-12-11):
- **Tres milestones**, cada uno con su fila: **F7a** paciente (`feat/f7-workout-log`), **F7b** libreta de la dueña (`feat/f7b-owner-log`), **F7c** registros en el expediente (`feat/f7c-file-log`). Cada rama sale de `main` con el milestone anterior ya mergeado.
- Orden: sesión compartida → Semana e Historial → Mi plan y Mi resumen → libreta de la dueña → expediente.
- Entran: nota por serie y por ejercicio, "Elegir sesión" en día de descanso y "Mandar video por WhatsApp".
- Mensaje de ánimo: solo si `exercisesCompared > 0 && exercisesProgressed === 0`; con `exercisesCompared === 0` va el texto de primeros registros.
- El dock del paciente es la única navegación de las 5 secciones; no hay tabs encima. El toggle Dieta/Rutina de Mi plan sí va dentro de la página.
- WhatsApp sin número: la API no expone ningún teléfono de la dueña, así que abre `https://wa.me/?text=…` y WhatsApp pide el contacto. Poner tu número requiere tocar `/portal/me`: solo con tu permiso.

Fuera de alcance: subir videos, cualquier cambio de API, `next.config.ts`.

## Se reutiliza

- `lib/api/client.ts` (`api`, `toErrorMessage`, sesión del paciente con refresh en `/portal/refresh`), `useResource`.
- Kit: `SegmentedControl`, `EmptyState`, `Skeleton`, `InlineError`, `Button`, `Dialog`, `ConfirmDialog`, `Chip`, `DatePicker`, `TextField`, `TextArea`, `Select`, `useToast`, `LoadError`, `lib/dates/format.ts`.
- `PatientGuard`/`PatientDock`, `components/shell/sections.ts`.
- `components/plans/RoutineEditor.tsx` y `lib/plans/routineDraft.ts` (filas de series del editor de la dueña).
- Tipos de `@app/shared`: `PortalWeekDto`, `ResolvedDay`, `WorkoutLogDto`, `WorkoutSummary`, `ExerciseProgress`, `PortalPlanDto`, `PortalSummaryDto`, `OwnerRoutineDto`, `OwnerWorkoutLogDto`. Los tipos de request (guardar, comentar, rango) no están en shared: se declaran en `lib/api/*`.
- Pruebas: stub de `fetch`, `src/test/apiResponses.ts`, `src/test/navigation.ts`.
- Copy en `lib/messages/es-MX.ts`, tomado de la maqueta (`docs/design/mockups/js/`: `workout`, `progress`, `summary`, `records`, `plan`, `mine`, `ownerLog`, `routine`, `file`).

Ajustes a la maqueta por DESIGN.md: el selector de sesión no usa Sora, se dibujan carga y error, y las horas de inicio y fin salen del servidor (`startedAt`/`finishedAt`).

## Bloques

🧪 = TDD. Cada bloque termina en verde (`pnpm --filter @app/web test`, `typecheck`, `lint`). En cada checkpoint, solo lo que hay que revisar en `pnpm dev` (3100, dev@fitluz.local, o un paciente "Prueba …" con acceso). Al aprobar: commit, merge y push a `main`, sin Co-Authored-By.

### F7a — Libreta del paciente

- **Bloque 0 — Arranque.** Rama, este plan y las filas F7a/F7b/F7c.
- **Bloque 1 — Sesión compartida en Hoy (checkpoint de diseño).**
  - `lib/api/portal.ts`.
  - 🧪 `lib/workout/{sessionDraft,restTimer,outcome,workoutWhatsApp}.ts`: sesión del plan + registro, valores del plan como sugeridos, payload de guardado; descanso con ±15 s que inicia con ✓; copy de progreso; enlace de WhatsApp.
  - `components/workout/`: `WorkoutSession`, `ExerciseCard`, `SetRow`, `RirHint`, `RestTimer`, notas, `SetDoneDialog`, `SessionDoneDialog`, comentario de la nutrióloga (solo lectura para la paciente). Props de capacidades `owner`/`patient`.
  - Guardado: `PUT` en cada ✓ con `version`; un 409 muestra error inline y recarga; fuera de la ventana de 7 días es solo lectura.
  - `components/portal/today/TodayPage.tsx` con "Hoy toca descanso" + "Elegir sesión" y "Aún no tienes rutina" (404).
- **Bloque 2 — Semana e Historial.** 🧪 `lib/workout/weekView.ts`, `WeekList`, `HistoryList`, selector de día (futuros deshabilitados en Historial, punto en días entrenados), rutas `semana` e `historial`.
  - Decidido el 2026-12-15 (tras F7x): Semana es la **semana del plan** (`/portal/week?week=n`, puede ir de miércoles a martes), con flechas y "Elegir día"; Historial muestra **una tarjeta por sesión** bajo el día, en el orden en que se empezaron; los dos son **solo lectura** (solo Hoy escribe). Se agrupa por `date` y se invierte la lista newest-first del servidor para ordenar por inicio (`lib/workout/logDays.ts`, `planWeek.ts`). La API solo deja ver 30 días, así que semanas más viejas salen sin marcas de "Hecho".
- **Bloque 3 — Mi plan y Mi resumen.** `PlanPage` (Dieta/Rutina, PDF, sin plan), `SummaryPage`, 🧪 `lib/workout/encouragement.ts`. Cierre de F7a: `requesting-code-review`, `verification-before-completion`.

### F7b — Libreta de la dueña (`feat/f7b-owner-log`)

- **Bloque 4 — `/libreta`.** `lib/api/me.ts`, rutinas ("Toca hoy" por `weekdays` reales, máximo 30), editor de rutina, Semana e Historial reutilizando el bloque 2, sesión con tipo de serie y "Agregar ejercicio" solo para ese entrenamiento, resumen. Cierre con review y verificación.

### F7c — Registros en el expediente (`feat/f7c-file-log`)

- **Bloque 5 — Pestaña Libreta.** Últimos 30 días bajo el acceso, detalle por sesión, "Tu comentario" por serie y ejercicio (`PUT /:logId/comments` con `version`, 409 inline). Prueba con 3 pacientes "Prueba …". Cierre con review y verificación.

## Cuándo abrir otro chat

Un bloque por chat, en **modo normal**:

> FitLuz F7, bloque N. Lee `docs/MILESTONES.md` (filas F7a/F7b/F7c), `docs/superpowers/plans/2026-12-11-f7-workout-log.md` y la maqueta en `docs/design/mockups/`. Rama de su milestone. La API no se toca sin mi permiso. Reviso con mi `pnpm dev` (3100, dev@fitluz.local); no toques mi `.env.development.local` ni los puertos 3000, 3100 y 4000; los pacientes "Prueba …" y sus citas se quedan. Para tus pruebas usa otros puertos y Mongo local con `TSX_TSCONFIG_PATH` apuntando a `apps/api/tsconfig.json`, y apaga tus procesos por puerto. Detente en el checkpoint y dime solo lo que tengo que revisar. Al aprobar, commit, merge y push a `main`, sin Co-Authored-By.

# B10c-1 Rutinas por serie (API) — Implementation Plan

> Rama `feat/b10c-1-routine-sets` desde `main` (`87e2f5b`, **1517 tests** en 147 archivos, medidos hoy). Al aprobarse,
> este plan se copia a `docs/superpowers/plans/2026-12-08-b10c-1-routine-sets.md` (Task 0) y se ejecuta por bloques
> con checkpoint.
>
> **Git:** permiso del proyecto para `git add`/`commit`/merge/push a `main`, **sin `Co-Authored-By`**. Un commit al
> cierre de cada bloque, en la rama; antes, `git status --short` y `git diff --stat`. Sin `stash` ni `reset`.
> **TDD** en las tareas 🧪 (primero el test que falla, luego el código). **No se tocan** los `.env.*.local`.
> **Fallos intermitentes conocidos:** `tagService.test.ts` y `exerciseService.test.ts`. Si reaparecen, se reportan y no se arreglan.

## Context

Spec D1, sección 11 (B10c, "Plan y plantilla"): para el descanso automático y las series de aproximación/fallo/drop
de la pantalla Entrenar, el ejercicio de plan y plantilla deja de ser `sets` (número) + `reps` + `load` + `rest`
(texto) y pasa a una **lista de series** con tipo, y `rest` pasa a **segundos enteros**. Solo API: validadores,
modelo, contenido cifrado, PDF de rutina y conversión de lo ya guardado. `WorkoutLog` (RER, `type` por serie, horas)
es B10c-2: aquí no se toca.

## Decisiones de diseño (se aprueban con el plan)

**Forma nueva** (`packages/shared/src/index.ts`):
```ts
type SetType = 'warmup' | 'working' | 'failure' | 'drop';
type RoutineSet = { type: SetType; reps: string; load: string };
type RoutineExercise = {
  exerciseId; nameSnapshot; categoryNameSnapshot; equipmentNameSnapshot; // sin cambios
  series: RoutineSet[];     // antes sets: number + reps + load
  rest: number | null;      // segundos; null = sin indicar
  notes: string;
};
```
- `reps` y `load` siguen siendo texto por serie (la meta puede ser "8-12" o "RIR 2"; la carga "40 kg" o "banda roja").
- El campo se llama `series` y no `sets` para que un cliente o un dato viejo con `sets: 4` falle de forma clara en vez de confundirse.
- Límites en `config/plans.ts`: `SET_TYPES` (las 4), `SETS_MAX = 20` series por ejercicio (mínimo 1), `REST_SECONDS_MAX = 600`.
  Se quita `REST_MAX` (texto). `REPS_MAX`/`LOAD_MAX` se conservan, ahora por serie.
- `null` y no `0` para "sin indicar": `0` es un descanso real (superserie).

**Validador** (`validators/planShapeValidators.ts`): `series: Joi.array().items({ type: valid(...SET_TYPES).default('working'), reps: text(...), load: text(...) }).min(1).max(SETS_MAX).required()`;
`rest: Joi.number().integer().min(0).max(REST_SECONDS_MAX).allow(null).default(null)`. Mensajes en español
("Agrega al menos una serie.", "Un ejercicio puede tener hasta 20 series.", "Revisa el tipo de serie.",
"El descanso debe ser un número de segundos entre 0 y 600."). `stripUnknown` ya quita `sets` viejo.

**Capas que cambian con la forma** (mismo patrón en todas: reemplazar `sets/reps/load/rest` por `series/rest`):
`models/planShapes.ts` (sub-schema `setSchema` con `enum: SET_TYPES`; `rest: { type: Number, default: null, min: 0, max }`),
`services/planContent.ts` (`ExerciseInput`, `toExercise`), `services/planMapper.ts` (`RawExercise`, `toRoutineDays`),
`services/planCodec.ts` (`isExercise` valida `series` como lista de `{type válido, reps string, load string}` y
`rest` número o null). Portal (`portalRoutineService`, `ResolvedDay`) solo pasa el tipo compartido: sin código propio.

**PDF de rutina** (`services/pdfViewModels/planSections.ts`, `utils/pdfFormat.ts`, `pdfViewModels/routineFit.ts`):
- `volume`: series consecutivas iguales (mismo tipo, reps y carga) se agrupan: `3 × 8-12`; los tipos no efectivos
  llevan etiqueta: `1 aprox. × 15 · 3 × 10 · 1 al fallo · 1 drop × 12`. Sin reps: `3 series`.
- `detail`: la carga va una vez si todas las series efectivas comparten la misma; si difieren, se escribe por grupo
  (`40 · 45 · 50 kg` tal como se capturó). Luego `desc. 90 s` / `desc. 1 min 30 s` con `formatRest(seconds)` nuevo en
  `pdfFormat.ts` (`null` → nada; `0` → `sin descanso`).
- `summarize` (excepciones) usa el mismo `volumeOf`.
- `routineFit.exerciseHeight` mide `volume` con `linesOf` (hoy asume una línea fija) porque el texto puede crecer.

**Conversión de lo guardado** — función pura + servicio + script de operador:
- `services/legacyRoutine.ts` 🧪: `parseRestSeconds(text)` acepta `60`, `60 s`, `60s`, `60 seg(undos)`, `1 min`,
  `1.5 min`/`1,5 min`, `2 minutos`, `1:30`, `1'30"`, `90''`; fuera de 0–600 o no reconocible → `null`.
  `upgradeExercise(old)`: `sets: N` → `N` series `working` con las `reps` y `load` de antes; `rest` → segundos; si el
  texto de descanso no se pudo leer, se agrega a `notes` como `Descanso: <texto>` (recortado a `EXERCISE_NOTES_MAX`)
  para no perder nada. Un ejercicio que ya tiene `series` se deja igual (idempotente).
- `services/routineSetsMigration.ts` 🧪 (base de pruebas real): plantillas por `RoutineTemplate.collection` (crudo,
  el schema nuevo no lee lo viejo); planes con `Plan` + `cipher` directo (no el codec, que exige la forma nueva):
  descifra, convierte `baseWeek` y `overrides`, vuelve a cifrar con el mismo AAD y guarda con filtro
  `{ _id, content: <cifrado anterior> }` para no pisar una edición concurrente. Devuelve conteos
  `{ templates, plans, skipped, failed }`; un plan que no descifra cuenta como `failed` y solo se registra su id.
  Una entrada de `AuditLog` con conteos (sin contenido).
- `scripts/migrateRoutineSets.ts` sobre `runScript` + `"migrate-routine-sets"` en `apps/api/package.json`. Seguro de
  volver a correr. Se corre **antes** de levantar la versión nueva (se anota en el README/MILESTONES); sin datos reales
  hoy, el riesgo es bajo.

## Bloques

**Bloque 0 — Arranque.** Rama, copia del plan a `docs/superpowers/plans/`, `pnpm -C apps/api test` de base (1517).

**Bloque 1 — Forma y validador** 🧪
1. Tests en `tests/validators/planValidators.test.ts`: lista válida, tipo inválido, 0 y 21 series, `rest` 0/600/601/
   decimal/null/omitido, `sets` viejo ignorado, markup en `reps`/`load` rechazado.
2. `SetType`/`RoutineSet`/`RoutineExercise` en shared; constantes en `config/plans.ts`; validador.
   Checkpoint: `pnpm -C apps/api typecheck` (fallará en las capas del bloque 2: se anota, se sigue).

**Bloque 2 — Modelo, contenido, mapper y codec** 🧪
1. Fixtures: `buildExerciseInput` en `tests/helpers/planFixtures.ts` y los de `tests/routes/workoutLogRoutes.test.ts`,
   `tests/services/pdfViewModels/fixtures.ts`, `tests/pdf/sampleViews.ts` a la forma nueva.
2. Tests nuevos/ajustados: `planModels.test.ts` (enum de tipo, `rest` null por defecto), `planContent.test.ts`
   (series y rest pasan tal cual, snapshots siguen), `planCodec.test.ts` (rechaza blob con `sets` viejo o tipo
   desconocido), `planRoutes`/plantillas/portal (ida y vuelta por HTTP).
3. Implementación en `planShapes`, `planContent`, `planMapper`, `planCodec`. Checkpoint: typecheck limpio + suite.

**Bloque 3 — PDF de rutina** 🧪
1. Tests en `tests/services/pdfViewModels/` (agrupación, etiquetas, carga única/por grupo, `formatRest`) y
   `tests/pdf/routineFit.test.ts` (volume largo sube la altura y baja el layout).
2. Implementación. Render real de `documents.test.tsx` sigue pasando. Checkpoint: suite.

**Bloque 4 — Conversión de lo guardado** 🧪
1. Tests de `legacyRoutine` (tabla de textos de descanso, idempotencia, nota recortada) y de `routineSetsMigration`
   (plantilla y plan viejos quedan nuevos y legibles por `planService`; segunda corrida = 0 cambios; plan corrupto =
   `failed` sin romper los demás; edición concurrente no se pisa).
2. Servicio, script y entrada en `package.json`. Checkpoint: suite.

**Bloque 5 — Cierre**
1. `requesting-code-review` sobre el diff de la rama; arreglos en commit aparte.
2. `verification-before-completion`: `pnpm -C apps/api typecheck`, `pnpm -C apps/api build`, `pnpm -C apps/api test`
   con **conteo real** de tests y archivos (contra 1517), `pnpm audit --prod`.
3. `docs/MILESTONES.md`: B10c-1 → ✅ con rama/commit y la nota de correr `migrate-routine-sets` antes del despliegue.
4. Merge a `main` cuando lo apruebes en el checkpoint.

## Archivos críticos

- `packages/shared/src/index.ts` — tipos.
- `apps/api/src/config/plans.ts`, `validators/planShapeValidators.ts`, `models/planShapes.ts`
- `apps/api/src/services/planContent.ts`, `planMapper.ts`, `planCodec.ts`
- `apps/api/src/services/pdfViewModels/planSections.ts`, `routineFit.ts`, `utils/pdfFormat.ts`
- Nuevos: `services/legacyRoutine.ts`, `services/routineSetsMigration.ts`, `scripts/migrateRoutineSets.ts`

## Verificación

- Suite completa de `apps/api` en verde con el conteo real reportado; typecheck y build limpios.
- Ida y vuelta por HTTP (tests de rutas): crear plantilla y plan con series de los 4 tipos y `rest: 90`, asignar la
  plantilla a un plan, leer el plan por `/plans/:id` y la rutina por `/portal`, bajar `/plans/:id/pdf` (200, PDF).
- Conversión probada contra la base de pruebas con documentos sembrados en la forma vieja (cifrados con el codec real).

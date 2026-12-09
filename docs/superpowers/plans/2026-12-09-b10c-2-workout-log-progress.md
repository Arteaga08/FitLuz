# B10c-2 Registro con RER, serie extra y progreso (API) — Implementation Plan

> Rama `feat/b10c-2-workout-log-progress` desde `main` (`cf274ff`, **1576 tests** en 149 archivos). Al aprobarse,
> este plan se copia a `docs/superpowers/plans/2026-12-09-b10c-2-workout-log-progress.md` (Bloque 0) y se ejecuta
> por bloques con checkpoint.
>
> **Git:** permiso del proyecto para `git add`/`commit`/merge/push a `main`, **sin `Co-Authored-By`**. Un commit al
> cierre de cada bloque, en la rama; antes, `git status --short` y `git diff --stat`. Sin `stash` ni `reset`.
> **TDD** en las tareas 🧪. **No se tocan** los `.env.*.local`.
> **Fallos intermitentes conocidos:** `tagService.test.ts` y `exerciseService.test.ts`: se reportan, no se arreglan.

## Context

Spec D1 §7 y §11 (B10c, puntos "WorkoutLog", "Serie extra" y "Progreso y totales"). La pantalla Entrenar necesita:
RER y tipo por serie, ✓ por serie con hora puesta por el sistema, serie extra fuera del plan, y el resultado
"Progresaste / Igual / Bajaste" con los totales del pop up "Entrenamiento terminado". Solo API. B10c-1 (series
tipadas en la rutina, `SetType` en shared) ya está en `main`.

Fuera de alcance: `abdomenCm` y WhatsApp (B10c-3), libreta de la dueña (B11), Mi plan / Mi resumen (B12), relleno
con los valores de la vez anterior (pantalla, F).

## Decisiones de diseño (se aprueban con el plan)

**Forma del registro** (`packages/shared/src/index.ts`):
```ts
type WorkoutSet = {
  id: string; type: SetType; extra: boolean; done: boolean;   // nuevos: type, extra, done
  reps?: number; weightKg?: number; rir?: number;             // nuevo: rir (0 a 5, "RER" en pantalla)
  note?: string; coachComment?: string;
};
type WorkoutLogDto = WorkoutContent & {
  id; date; sessionDay; version; updatedAt;
  startedAt: string | null; finishedAt: string | null;        // primer y último ✓ (ISO)
  summary: WorkoutSummary;
};
```
- Dentro del blob cifrado cada serie guarda además `doneAt` (ISO), **solo del lado API** (`StoredWorkoutSet`). El DTO
  nunca lo expone: `startedAt`/`finishedAt` son el mínimo y el máximo de los `doneAt` del registro, calculados al leer.
  Así desmarcar una serie mueve las horas solo, sin guardar dos veces lo mismo.
- Se conservan el `id` por serie, los comentarios y el control de versión (`version` + `writeIfUnchanged`).

**Qué manda el paciente** (`validators/workoutLogValidators.ts`): por serie se suman `rir: integer 0..WORKOUT_MAX_RIR (5)`
("El RER va de 0 a 5.") y `done: boolean` (por defecto `false`). `type` y `extra` **no** se aceptan (`stripUnknown`
los quita): los pone el servidor. `WORKOUT_MAX_SETS = 20` por ejercicio no cambia.

**Tipo y serie extra, puestos por el servidor** (`services/workoutContent.ts`, `mergeSets`):
- Una serie que ya existe (con `id`) conserva su `type` y su `extra`.
- Una serie nueva en la posición `i`: si `i <` número de series del plan para ese ejercicio, toma `type = plan[i].type`
  y `extra = false`; si no, `type = 'working'` y `extra = true` (el paciente agrega una serie Normal, spec §7).
- Las series del plan salen de `WorkoutSessionLookup`, que suma `series: Map<exerciseId, SetType[]>` a lo que ya
  devuelve. En una corrección cuyo plan ya cambió, se usan los tipos de las series no extra ya guardadas.
- El API no obliga a "solo se quita la serie extra": es regla de pantalla. Se mantiene la regla actual (no se quita
  lo que la dueña comentó).

**Hora del ✓** (decidido: la pone el servidor):
- Cuando una serie pasa de no hecha a hecha, el servidor guarda `doneAt = now()`, **solo si se guarda el mismo día
  del registro** (`today() === date`, zona `APP_TIMEZONE`). Una corrección de otro día la marca hecha sin hora.
- Una serie que sigue hecha conserva su `doneAt`; al desmarcarla, se borra. La pantalla guarda en cada ✓ (autoguardado).
- Duración = `finishedAt − startedAt` en minutos (redondeado); `null` sin horas. Si solo hay un ✓, la duración es `0`.

**Progreso y totales** — se calculan al leer, no se guardan. Módulo puro `services/workoutProgress.ts` 🧪, reusable
por `OwnerWorkoutLog` en B11 (`/me` todavía no tiene rutas de entrenamiento; las conecta B11 con este mismo módulo):
- **Vez anterior** (decidido): el registro inmediatamente anterior del mismo paciente (`date < actual`, sin importar
  la rutina). En las listas sale del mismo resultado ordenado, más un `findOne` para el más viejo. El filtro siempre
  lleva `patientId`.
- **Por serie** (`change`): solo series hechas, `working`/`failure`, no extra. La k-ésima de hoy se compara con la
  k-ésima elegible del mismo `exerciseId` en la vez anterior: manda el peso, luego las reps y al final el RER (más RER
  con igual peso y reps = subió). Si a un lado le falta un dato, se pasa al siguiente criterio; sin ninguno, `same`.
  Una serie extra → `'extra'`. Calentamiento, drop, no hecha o sin pareja → `null`. Cada serie lleva `previous`
  (`reps/weightKg/rir`) para la columna "Antes".
- **Por ejercicio** (`result`): `progressed` si alguna sube y ninguna baja; `regressed` si alguna baja y ninguna sube;
  `same` en otro caso; `null` sin vez anterior o si el ejercicio no estaba en ella.
- **Totales** (`summary`): `setCount` (series hechas, todos los tipos y extras), `volumeKg` (Σ reps × kg de las hechas,
  dato faltante = 0, 2 decimales), `previousVolumeKg` y `volumeDiffKg` (`null` sin vez anterior), `progressedCount`,
  `durationMinutes`.
```ts
type SetChange = 'up' | 'same' | 'down' | 'extra';
type ExerciseProgress = { entryId: string; result: 'progressed' | 'same' | 'regressed' | null;
  sets: { setId: string; change: SetChange | null; previous: { reps?: number; weightKg?: number; rir?: number } | null }[] };
type WorkoutSummary = { setCount: number; volumeKg: number; previousVolumeKg: number | null; volumeDiffKg: number | null;
  progressedCount: number; durationMinutes: number | null; exercises: ExerciseProgress[] };
```
- `summary` viaja en todas las respuestas que hoy devuelven un registro: `/portal/workout-logs` (lista, día, guardar)
  y `/patients/:id/workout-logs` (lista, uno, comentar). Guardar devuelve el resultado al momento, para el pop up
  "¡Set terminado!".
- Nota: el paciente puede ver en "Antes" valores de una vez anterior de hace más de 30 días. Son sus propios datos y
  solo sale la serie emparejada, no el registro.

**Registros ya guardados: sin conversión.** A diferencia de B10c-1 (la forma cambiaba de manera incompatible), aquí
solo se suman campos. El codec normaliza al descifrar: sin `type` → `'working'` (antes de B10c-1 no había tipos), sin
`extra` → `false`, sin `done` → `true` (una serie guardada era una serie hecha), sin `doneAt` → sin horas. Un script
tendría que descifrar y volver a cifrar cada registro clínico, con riesgo de escribir encima de una edición y sin
ganar nada. Los registros viejos se reescriben en la forma nueva la próxima vez que se guardan. El codec sigue
rechazando valores presentes pero inválidos (tipo desconocido, RER fuera de rango, `done` no booleano).

## Bloques

**Bloque 0 — Arranque.** Rama, copia del plan, `pnpm -C apps/api test` de base (esperado 1576/149).

**Bloque 1 — Tipos y validador** 🧪
1. Tests de validador: `rir` 0/5 válidos, -1/6/2.5/"x" rechazados con mensaje en español; `done` por defecto `false`;
   `type`/`extra`/`doneAt` enviados se ignoran; los 20 por ejercicio se mantienen.
2. Tipos en shared (`WorkoutSet`, `WorkoutSummary`, `ExerciseProgress`, `SetChange`, DTO), `WORKOUT_MAX_RIR` en
   `config/workoutLog.ts`, validador. Checkpoint: typecheck (puede fallar en las capas siguientes: se anota).

**Bloque 2 — Codec** 🧪 (`tests/services/workoutLogCodec.test.ts`)
1. Blob viejo → normalizado (`working`, `extra:false`, `done:true`); blob nuevo ida y vuelta con `doneAt`; tipo
   desconocido, `rir: 9` o `done: "si"` → error genérico, solo el id en el log.
2. `isWorkoutContent` + `normalizeSet` en `workoutLogCodec.ts`. Checkpoint: suite.

**Bloque 3 — Guardar: tipo, extra, ✓ y hora** 🧪
1. Tests (`workoutContent` y rutas con reloj fijo vía `now`): series nuevas toman el tipo del plan por posición; la
   21.ª se rechaza; las que pasan del plan son `working` + `extra`; una serie existente conserva tipo/extra aunque
   cambie el plan; `done` false→true el mismo día pone hora; otro día no; sigue hecha = misma hora; desmarcar la borra;
   `startedAt`/`finishedAt` en el DTO; `type: 'drop'` enviado por el paciente se ignora.
2. `WorkoutSessionLookup` suma `series`; `mergePatientExercises`/`mergeSets` reciben tipos del plan y `{ now, isLogDay }`.
   Checkpoint: suite.

**Bloque 4 — Progreso puro** 🧪 (`tests/services/workoutProgress.test.ts`)
1. Tabla de casos: peso manda sobre reps y reps sobre RER; datos faltantes; warmup/drop fuera; extra = `'extra'` y no
   cambia el resultado; menos series que la vez anterior; ejercicio ausente en la vez anterior = `null`; sin vez
   anterior = `null`; totales con todos los tipos; solo series hechas; redondeo a 2 decimales; duración.
2. `workoutProgress.ts` (`compareSet`, `exerciseProgress`, `summarizeWorkout(current, previous | null)`). Checkpoint: suite.

**Bloque 5 — Lectura con resumen e aislamiento** 🧪
1. Tests de rutas (`tests/routes/workoutLogRoutes.test.ts`):
   - `summary`, `startedAt`, `finishedAt` en lista/día/guardar del portal y lista/uno/comentar de la dueña.
   - La vez anterior es el registro previo aunque sea de otra rutina; en la lista, cada uno compara con el siguiente
     más viejo, y el más viejo con el de antes del rango.
   - **Aislamiento:** claves exactas del DTO, de cada serie y de `summary` (lista blanca) en `/portal` y `/patients`:
     sin `doneAt`, `patientId`, `planId`, `data`, `__v`, `createdAt`. La vez anterior nunca sale de otro paciente
     (paciente B con registro previo; el primero de A tiene `summary` sin vez anterior). El portal de A no ve
     registros ni resúmenes de B.
2. `workoutLogService`: `toDto` arma horas + `summary`; `findPrevious(patientId, date)`; `findRange` empareja por
   adyacencia. Checkpoint: suite.

**Bloque 6 — Cierre**
1. `requesting-code-review` sobre el diff de la rama; arreglos en commit aparte.
2. `verification-before-completion`: `pnpm -C apps/api typecheck`, `pnpm -C apps/api build`, `pnpm -C apps/api test`
   con **conteo real** de tests y archivos (contra 1576/149), `pnpm audit --prod`.
3. `docs/MILESTONES.md`: B10c-2 → ✅ con rama/commit; nota: sin script de conversión.
4. Merge a `main` cuando lo apruebes en el checkpoint.

## Archivos críticos

- `packages/shared/src/index.ts` — tipos (reusa `SetType`).
- `apps/api/src/config/workoutLog.ts`, `validators/workoutLogValidators.ts`
- `apps/api/src/services/workoutLogCodec.ts`, `workoutContent.ts`, `workoutSessionLookup.ts`, `workoutLogService.ts`
- Nuevo: `apps/api/src/services/workoutProgress.ts`
- Rutas/controladores sin cambio de forma (`portalRoutes.ts`, `workoutLogRoutes.ts`): solo cambia lo que devuelve el servicio.

## Verificación

- Suite completa de `apps/api` en verde con el conteo real reportado; typecheck y build limpios; audit.
- Ida y vuelta por HTTP: el paciente guarda dos días (plan con calentamiento + 3 normales + 1 drop, más una serie
  extra), marca ✓ con reloj fijo, y lee por `/portal` y la dueña por `/patients/:id/workout-logs`: tipos, extra,
  horas, duración, cambios por serie, resultado y totales correctos; claves exactas sin campos de más.
- Un registro sembrado en la forma vieja (cifrado con el codec real) se lee normalizado y se reescribe en la forma
  nueva al guardarse.

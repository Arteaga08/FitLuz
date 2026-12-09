# B11 Libreta privada de la dueña (API): plan de implementación

> Rama `feat/b11-owner-notebook` desde `main` (`05b4b70`, **1679 tests** en 154 archivos). Al aprobarse, este plan
> se copia a `docs/superpowers/plans/2026-12-09-b11-owner-notebook.md` (Bloque 0) y se ejecuta por bloques con
> checkpoint.
>
> **Git:** el proyecto me deja hacer `git add`, `commit`, merge y push a `main`, **sin `Co-Authored-By`**. Un commit al
> cierre de cada bloque, en la rama. Antes de cada commit, `git status --short` y `git diff --stat`. Sin `stash` ni
> `reset`. **TDD** en las tareas marcadas con 🧪. **No se tocan** los `.env.*.local`.
> **Fallos intermitentes conocidos:** `tagService.test.ts` y `exerciseService.test.ts`. Se reportan, no se arreglan.

## Context

Viene de la sección 11 (B11) del spec D1 y de la sección 9 ("Libreta de la dueña"). La dueña necesita su propia libreta:
varias rutinas suyas, con la forma de B10c, y el registro de cada sesión con lo de B10c-2 (RER, tipo, serie extra, ✓
con hora puesta por el servidor, progreso y totales calculados al leer). También puede sumar a una sesión un ejercicio
que no está en la rutina. Solo es API, detrás de `protect` y bajo un router `/me` nuevo (hoy solo existe `/auth/me`).
No se mezcla con pacientes.

Fuera de alcance: Mi plan y Mi resumen (B12) y cualquier pantalla.

## Decisiones (las tomaste tú o se aprueban con el plan)

1. **Vez anterior = el mismo ejercicio** (lo decidiste tú). Cada ejercicio de la sesión se compara con **la última vez
   que hizo ese mismo ejercicio** (`exerciseId`), en cualquier rutina. Cuenta la última vez en que tuvo al menos una
   serie hecha. "Antes" significa una fecha menor, o el mismo día pero guardada antes (`createdAt`). Las categorías ya
   existen en la Biblioteca y no participan. Dentro del ejercicio se compara serie por serie igual que en B10c-2: manda
   el peso, luego las reps, luego el RER, y solo cuentan las series Normal y Al fallo. Si el ejercicio sale dos veces en
   la sesión, la n-ésima vez se empareja con la n-ésima vez en ese registro anterior.
2. **Edición: últimos 7 días**, sin días futuros (lo decidiste tú; usa `WORKOUT_EDITABLE_DAYS`). La hora del ✓ solo se
   pone si guarda el mismo día. Puede consultar hasta 92 días por consulta (30 por defecto), como en `listForOwner`.
3. **Rutinas en texto plano** (lo decidiste tú), como `RoutineTemplate`. El registro (`OwnerWorkoutLog`) va cifrado con
   la clave `'clinical'`.
4. **Ejercicio extra** (spec B11). Un ejercicio que no está en la rutina tiene que existir en la Biblioteca. Queda
   marcado `extra: true` y la rutina no cambia. **No se compara ni sirve de "vez anterior"**: su progreso es `null`
   (el pop up dice "Es tu primer registro de este ejercicio") y no entra en la diferencia contra la vez anterior. Sí
   cuenta para series y peso total. *Choca un poco con la regla 1: si prefieres que un ejercicio extra también se
   compare con su última vez, dilo al aprobar.*
5. **Tipo de serie**. Una serie dentro de las de la rutina toma el tipo de la rutina por posición. Una serie de más
   (`extra: true`) toma el `type` que manda la dueña ("La dueña elige el tipo al agregarla"; si no manda ninguno, Normal).
   En un ejercicio extra todas las series son de la dueña: su tipo es el que manda y ninguna queda `extra`. Una serie
   que ya existe conserva su tipo. Sin comentarios ni video (spec §9).
6. **Un registro por rutina y día** (índice único `{userId, routineId, date}`). Dos rutinas el mismo día son dos
   registros separados.
7. **Borrar una rutina no borra sus registros.** El historial sigue mostrando `sessionTitle`, que es el nombre de la
   rutina copiado al guardar. Corregir un registro de una rutina borrada sigue funcionando con los nombres y tipos ya
   guardados. Para un registro nuevo hace falta que la rutina exista. Editar una rutina no cambia los registros
   pasados.
8. **`exerciseIds` en claro dentro del documento del registro**: los ejercicios de la rutina que tuvieron al menos una
   serie hecha. Son ids de la Biblioteca, sin pesos ni reps. Hacen falta porque la "vez anterior" se busca por
   ejercicio y el contenido está cifrado; sin este campo habría que descifrar todo su historial en cada lectura.
   Índice `{userId, exerciseIds, date, createdAt}`.
9. **Todo se filtra por `req.auth.userId`.** Hoy hay una sola usuaria (`adminAccountService`), pero las pruebas crean
   dos para comprobar el aislamiento.
10. **Sin conversión de datos.** Las dos colecciones son nuevas y no hay nada que convertir. `Settings` no tiene ningún
    campo de "mi rutina" (lo revisé en el modelo y el validador), así que no hay nada que quitar. `WorkoutLog` y su
    codec no cambian de forma: los refactors del Bloque 3 son internos y los cubre la suite que ya existe.

## Forma (en `packages/shared/src/index.ts`)

```ts
type OwnerRoutineDto = { id: string; name: string; weekdays: Weekday[]; exercises: RoutineExercise[]; updatedAt: string };
type OwnerRoutineListDto = { today: string; routines: OwnerRoutineDto[] };   // today para "Toca hoy" (APP_TIMEZONE)
type OwnerWorkoutSet = Omit<WorkoutSet, 'coachComment'>;
type OwnerWorkoutExercise = { id: string; exerciseId: string; nameSnapshot: string; extra: boolean;
  sets: OwnerWorkoutSet[]; note?: string };
type OwnerWorkoutLogDto = { id: string; routineId: string; date: string; version: number; updatedAt: string;
  sessionTitle: string; exercises: OwnerWorkoutExercise[];
  startedAt: string | null; finishedAt: string | null; summary: WorkoutSummary };
```
Para el resumen de la dueña: `previousVolumeKg` es la suma del peso de las entradas anteriores que encontraron pareja, y
`volumeDiffKg` es el peso de hoy de esas mismas entradas menos esa suma. Los dos son `null` si ninguna encontró pareja.
`volumeKg`, `setCount` y `durationMinutes` suman todo, igual que en pacientes.

## Rutas (router nuevo `meRoutes.ts`, montado en `/me`, `router.use(protect, noStore)`)

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/me/routines` | `{ today, routines }` |
| POST | `/me/routines` | crea (máximo `OWNER_MAX_ROUTINES = 30`) |
| GET, PATCH, DELETE | `/me/routines/:routineId` | una rutina suya, si no 404 |
| GET | `/me/routines/:routineId/workout-logs/:date` | `{ log }` o `null` (para retomar la sesión) |
| PUT | `/me/routines/:routineId/workout-logs/:date` | guarda `{ version, exercises }`; una versión vieja da 409 |
| GET | `/me/workout-logs?from&to` | lista del más nuevo al más viejo, ≤ 92 días (30 por defecto) |
| GET | `/me/workout-logs/:logId` | un registro suyo, si no 404 |

Límites de cuerpo en `app.ts`: `/api/v1/me/routines/:routineId/workout-logs` usa `WORKOUT_BODY_LIMIT`, declarado antes que
`/api/v1/me/routines`, que usa `PLAN_BODY_LIMIT`. Validadores: la rutina reutiliza `exerciseSchema` de
`planShapeValidators.ts` (se exporta). El nombre es obligatorio (máximo 60) y los días no se repiten (0 a 7). El
registro reutiliza `set`/`note`/`entryId` de `workoutLogValidators.ts` y les suma `type` opcional (`SET_TYPES`).

## Qué se reutiliza (sin duplicar)

- `planContent.ts`: se expone `buildExercises(inputs)` (sobre `snapshotsFor` + `toExercise`), que copia los nombres de la
  Biblioteca para las rutinas. `exerciseService.snapshotsByIds` sirve para validar el ejercicio extra.
- `workoutContent.ts`: se exportan `createClaims`, `tickTime` y un `mergeSets(input, stored, slotFor, stampAt)`
  genérico. El paciente le pasa `slotOf(pos, types)` y su comportamiento no cambia. También `publicContent` y `optional`.
- `workoutLogCodec.ts`: se exportan `isStoredSet` y `normalizeSet`. El codec nuevo `ownerWorkoutLogCodec.ts` usa
  AAD `owner_workout_log:<id>:data`, exige `extra` booleano por ejercicio y da el mismo error genérico, con solo el id
  en el log.
- `workoutProgress.ts`: el núcleo pasa a `summarizeAgainst(current, pairs, previousVolume)`. `summarizeWorkout(current,
  previous)` se queda con la misma firma y el mismo resultado para pacientes. Se suma `summarizeOwnerWorkout(current,
  previousEntries)`, que deja fuera las entradas extra.
- `writeIfUnchanged`, `parseDay`, la ventana de 7 días y el rango de 92 días: el mismo patrón que `workoutLogService`.

## Bloques

**Bloque 0: arranque.** Rama nueva y commit chico aparte: en `docs/MILESTONES.md`, las filas B10c-1, B10c-2 y B10c-3
pasan a "✅ Hecho, revisado y mergeado a `main`" (`05b4b70` en B10c-3). Después se copia el plan y se corre la base,
`pnpm -C apps/api test` (se espera 1679/154).

**Bloque 1: tipos, configuración y validadores** 🧪
1. Pruebas de validador (`tests/validators/meValidators.test.ts`): rutina sin nombre, con días repetidos, con 31
   ejercicios o con series fuera de forma, rechazada con el mensaje en español. Los nombres que se mandan se ignoran.
   Registro con `type` válido o inválido. `extra`, `doneAt` y `coachComment` que se mandan se ignoran.
2. Tipos en shared, `config/ownerNotebook.ts` (`OWNER_MAX_ROUTINES`, `OWNER_ROUTINE_NAME_MAX`), se exporta
   `exerciseSchema` y se crea `validators/meValidators.ts`. Checkpoint: typecheck.

**Bloque 2: rutinas propias** 🧪
1. Pruebas de rutas (`tests/routes/meRoutineRoutes.test.ts`): crear, listar (`today` + rutinas, dos con el mismo día),
   ver, editar y borrar. Los nombres se copian de la Biblioteca y un ejercicio inexistente da 400. El tope de 30
   rutinas. Sin cookie da 401, y una cookie del portal también da 401. **La usuaria B recibe 404** al ver, editar o
   borrar lo de A, y su lista sale vacía. Las claves del DTO van exactas, sin `userId` ni `__v`.
2. Modelo `OwnerRoutine` (reusa el `exerciseSchema` de mongoose de `planShapes.ts`, que se exporta), `ownerRoutineService`,
   controlador, `meRoutes.ts`, montaje en `routes/index.ts`, `ensureIndexes`, límite de cuerpo. Checkpoint: suite.

**Bloque 3: refactors sin cambio de comportamiento** 🧪
1. Pruebas nuevas de las piezas exportadas (`mergeSets` con `slotFor` a la medida y `summarizeAgainst`). La suite de
   B10c-2 tiene que seguir verde sin tocarla.
2. Cambios en `workoutContent.ts`, `workoutLogCodec.ts` y `workoutProgress.ts`. Checkpoint: suite.

**Bloque 4: codec y armado del registro de la dueña** 🧪
1. `tests/services/ownerWorkoutLogCodec.test.ts`: ida y vuelta con `doneAt` y `extra`. Un payload copiado de otro
   registro o de un `WorkoutLog` del paciente se rechaza (AAD distinto), y la forma inválida da error genérico.
   `tests/services/ownerWorkoutContent.test.ts`: tipo de la rutina por posición; la serie de más es `extra` con el tipo
   que mandó la dueña; ejercicio fuera de la rutina = `extra: true`, con el nombre de la Biblioteca y series con su tipo
   y no extra; ejercicio inexistente da 400; la existente conserva tipo, extra y nombre; reglas del ✓ y su hora;
   `exerciseIds` = ejercicios de la rutina con alguna serie hecha.
2. `ownerWorkoutLogCodec.ts`, `ownerWorkoutContent.ts`. Checkpoint: suite.

**Bloque 5: progreso por ejercicio** 🧪 (pruebas puras en `workoutProgress.test.ts`)
1. Cada entrada se compara con su propia entrada anterior, aunque venga de registros distintos. El mismo ejercicio dos
   veces se empareja por ocurrencia. Una entrada extra da `result: null` y no cuenta en `previousVolumeKg` ni en
   `volumeDiffKg`. Sin ninguna pareja, los dos son `null`. `setCount` y `volumeKg` cuentan todo.
2. `summarizeOwnerWorkout`. Checkpoint: suite.

**Bloque 6: registro de la dueña (servicio y rutas)** 🧪 (`tests/routes/meWorkoutLogRoutes.test.ts`, con reloj fijo)
1. Guardar crea el registro y otra vez sube la versión. Una versión vieja da 409, y un alta simultánea también (llave
   duplicada). Se rechazan el día futuro y el de hace 8 días. Una rutina ajena o inexistente da 404. Se corrige un
   registro de una rutina ya borrada. Pierna y Brazo el mismo día son dos registros. **La vez anterior por ejercicio**:
   Press inclinado en "Pierna" el lunes y en "Empuje" el miércoles; el miércoles compara contra el lunes. El mismo
   día cuenta por `createdAt`. Una vez anterior que no se puede descifrar solo cuesta la comparación. En la lista,
   cada entrada empareja con su anterior aunque esté antes del rango. El rango de 92 días se respeta y GET por día
   devuelve `null` si no hay registro.
2. Modelo `OwnerWorkoutLog` (`userId`, `routineId`, `date`, `version`, `exerciseIds`, `data` con `select:false`,
   timestamps e índices), `ownerWorkoutLogService` (`getByRoutineDay`, `save`, `list`, `get`; búsqueda de la vez
   anterior con un `findOne` por ejercicio y en la lista un recorrido cronológico más un `findOne` por ejercicio sin
   pareja dentro del rango), cableado en `container.ts` con `createFieldCipher(env.encryptionKey, 'clinical')`.
   Checkpoint: suite.

**Bloque 7: aislamiento** 🧪 (en `meWorkoutLogRoutes.test.ts` y `workoutLogRoutes.test.ts`)
- La usuaria B no lee, lista, guarda ni corrige lo de A (404 o lista vacía), y A nunca empareja con registros de B.
- Nada sale por `/portal`: un paciente con sesión no ve registros ni rutinas de la dueña, y su "vez anterior" nunca
  sale de un `OwnerWorkoutLog` con el mismo `exerciseId`. Lo mismo al revés.
- Nada sale por `/patients`: `/patients/<userId>/workout-logs` y `/patients/<routineId>/...` dan 404, y la lista de un
  paciente no incluye registros de la dueña.
- Borrar un paciente no toca `OwnerWorkoutLog` ni `OwnerRoutine`.
- Claves exactas del DTO, de cada ejercicio, de cada serie y de `summary` en `/me`: sin `userId`, `exerciseIds`, `data`,
  `doneAt`, `coachComment`, `__v` ni `createdAt`.

**Bloque 8: cierre**
1. `requesting-code-review` sobre el diff de la rama; los arreglos van en un commit aparte.
2. `verification-before-completion`: `pnpm -C apps/api typecheck`, `build` y `test` con el **conteo real** de tests y
   archivos (contra 1679/154), más `pnpm audit --prod`. Si fallan los intermitentes conocidos, se reportan.
3. `docs/MILESTONES.md`: B11 → ✅ con rama y commit. Nota: sin script de conversión (colecciones nuevas).
4. Merge a `main` y push cuando lo apruebes en el checkpoint.

## Archivos críticos

- `packages/shared/src/index.ts`: tipos de la dueña (reusan `RoutineExercise`, `WorkoutSet` y `WorkoutSummary`).
- Nuevos: `apps/api/src/config/ownerNotebook.ts`, `models/OwnerRoutine.ts`, `models/OwnerWorkoutLog.ts`,
  `validators/meValidators.ts`, `services/ownerRoutineService.ts`, `ownerWorkoutLogCodec.ts`, `ownerWorkoutContent.ts`,
  `ownerWorkoutLogService.ts`, `controllers/meController.ts`, `routes/meRoutes.ts`.
- Se tocan: `models/planShapes.ts` y `validators/planShapeValidators.ts` (exports), `services/planContent.ts`
  (`buildExercises`), `workoutContent.ts`, `workoutLogCodec.ts`, `workoutProgress.ts`, `config/container.ts`,
  `routes/index.ts`, `app.ts` (límites de cuerpo), `services/ensureIndexes.ts`, `docs/MILESTONES.md`.
- Pruebas: los helpers `portalHttp.ts` (`buildTestApp`, `enroll`), `patientFixtures.ts` (`accessCookie`) y
  `authFixtures.ts` (`createTestUser`), más `libraryFixtures.ts` para los ejercicios.

## Verificación

- La suite completa de `apps/api` en verde, con el conteo real reportado contra 1679/154. Typecheck y build limpios,
  audit sin problemas.
- Ida y vuelta por HTTP: la dueña crea "Pierna" (lun, jue) y "Empuje" (lun), con Press inclinado en las dos. El lunes
  registra Pierna (calentamiento + 3 normales) y le suma una serie Drop extra y un ejercicio extra. El miércoles
  registra Empuje y marca ✓ con reloj fijo. Al leer por `/me` salen los tipos, `extra`, las horas, la duración, los
  cambios por serie contra el lunes, `null` en el ejercicio extra y los totales correctos, todo con claves exactas.
  Un paciente con sesión y otra usuaria no ven nada de esto.

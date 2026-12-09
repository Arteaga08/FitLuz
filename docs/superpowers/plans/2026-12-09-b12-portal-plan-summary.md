# B12 Mi plan y Mi resumen del paciente (API): plan de implementación

> Rama `feat/b12-portal-plan-summary` desde `main` (`6977a0f`, **1807 tests** en 160 archivos). Al aprobarse, este plan
> se copia a `docs/superpowers/plans/2026-12-09-b12-portal-plan-summary.md` (Bloque 0) y se ejecuta por bloques con
> checkpoint.
>
> **Git:** el proyecto me deja hacer `git add`, `commit`, merge y push a `main`, **sin `Co-Authored-By`**. Un commit al
> cierre de cada bloque, en la rama. Antes de cada commit, `git status --short` y `git diff --stat`. Sin `stash` ni
> `reset`. **TDD** en las tareas marcadas con 🧪. **No se tocan** los `.env.*.local`.
> **Fallos intermitentes conocidos:** `tagService.test.ts` y `exerciseService.test.ts`. Se reportan, no se arreglan.

## Context

Viene de la sección 11 (B12) y la sección 8 ("Solo del paciente") del spec D1. El paciente necesita dos secciones nuevas.
**Mi plan:** dieta y rutina de su plan activo, solo lectura, y Descargar PDF. **Mi resumen:** nombre y objetivo, próxima
y última consulta, las nueve medidas y su entrenamiento de los últimos 30 días. Hoy `/portal` solo da `/me`, `/week` y
`/workout-logs`: la dieta nunca sale, y ni las citas ni las mediciones tienen ruta para el paciente. Es solo API y
solo lectura, todo detrás de `portalProtect`. Fuera de alcance: cualquier pantalla (F0 en adelante).

## Decisiones (las tomaste tú o se aprueban con el plan)

1. **Ejercicios con progreso (30 días)** (lo decidiste tú). Cada ejercicio (`exerciseId`) cuenta una vez. Tiene
   progreso si **la última vez que se comparó dentro de los 30 días** salió "Progresaste" contra su vez anterior (la
   comparación que ya existe). El "de N" (`exercisesCompared`) es el número de ejercicios distintos que tuvieron
   al menos una comparación en la ventana. Si una sesión no tuvo vez anterior (resultado `null`), cuenta la comparación
   anterior. Si el ejercicio sale dos veces en un día, cuenta la última vez. El mensaje de ánimo cuando no hay progreso
   ("échale más ganas") es texto de pantalla: va en F0. La API solo da los números.
2. **Última consulta = la última cita `attended`** (lo decidiste tú), con cualquier etiqueta.
3. **Entrenamientos = registros de la ventana con al menos una serie hecha** (lo decidiste tú). Un registro que no se
   puede descifrar **se salta** en el resumen y se registra en el log solo con su id. `/portal/workout-logs` sigue igual.
4. **Próxima consulta** (spec): la primera cita (`kind: 'appointment'`) con `startAt >= ahora` y `status` distinto
   de `cancelled` (también excluye `no_show`, que no puede ser futura). Se exponen solo `startAt`, `endAt`, `allDay`,
   el nombre de la etiqueta y `status`, porque la maqueta muestra "Seguimiento · Por confirmar". **Nunca** `content`
   (título y notas), `feeCents`, `paymentStatus`, `paidAt` ni `reminder`. La consulta se arma con `.select()` explícito
   y no descifra nada.
5. **Las nueve medidas**, en el orden de la maqueta, fijas en `config/portal.ts` (`PORTAL_SUMMARY_METRICS`): `weightKg`,
   `bodyFatPct`, `visceralFat`, `bmi`, `musclePct`, `basalMetabolismKcal`, `waistCm`, `abdomenCm`, `hipCm`. Para cada
   una, `value` es el valor de la medición más reciente que la tiene y `change` es `value` menos el valor de la
   medición más antigua que la tiene, redondeado a 2 decimales. Es `null` si solo hay una medición con ese valor, y la
   entrada entera es `null` si nunca se midió. También van `firstDate` y `latestDate` (de la primera y la última
   medición). Se lee con `measurementReader.history(patientId, {})`, que ya descifra y ordena. Son de 3 a 5 pacientes
   con pocas mediciones, así que no hace falta una consulta más fina. **Nunca** `notes`, `custom` ni las otras siete
   métricas.
6. **Mi plan** (`GET /portal/plan`): el plan `status: 'active'` del paciente; si no tiene, 404 "Todavía no tienes un
   plan activo.". Devuelve `title`, `startDate`, `endDate`, `diet` y `routine` (`baseWeek` y `overrides`), armados
   con un **mapper que elige campo por campo** (`portalPlanMapper.ts`), nunca con `...content`. Hoy `resolveWeek` pasa
   los overrides por referencia; este mapper no. **Nunca** `id`, `patientId`, `status`, `templateRefs` ni
   `copiedFromPlanId`.
7. **PDF** (`GET /portal/plan/pdf`): **el mismo PDF que ya recibe el paciente** (`planPdfService`), del plan activo y
   sin id en la ruta. Ya incluye su tabla de progreso (sus propias medidas), y eso está bien porque son sus datos.
   `generate` se parte en `findOwned` + un `render(doc, audit)` interno y se suma `generateForPatient(patientId)`.
   Auditoría: `AuditLog.actorType` gana el valor `'patient'` (con `actorId` = id del paciente, acción
   `export.plan_pdf`). El controlador del portal usa su propio limitador con la misma configuración que `pdfLimiter`.
8. **Nombre:** `firstName` (la maqueta dice "Hola, Ana") y `goal`. Nada de `lastName`, teléfono ni campos clínicos.
9. **Una sola ruta de resumen** (`GET /portal/summary`) que arma las cuatro partes en paralelo. Más una que falle, todo
   falla (salvo la regla 3). `portalProtect` no cambia: acceso, consentimiento y vencimiento se revisan igual que hoy.
10. **Sin conversión de datos.** No cambia la forma guardada de `Plan`, `CalendarEvent`, `Measurement`, `WorkoutLog`
    ni `Patient`: todo es lectura de lo que ya existe. El único cambio de esquema es sumar `'patient'` al enum de
    `AuditLog.actorType`. Es aditivo y los documentos que ya existen siguen siendo válidos.

## Forma (en `packages/shared/src/index.ts`)

```ts
type PortalPlanDto = { title: string; startDate: string; endDate: string;
  diet: PlanDiet; routine: { baseWeek: RoutineDay[]; overrides: RoutineOverride[] } };
type PortalAppointment = { startAt: string; endAt: string; allDay: boolean; labelName: string | null;
  status: AppointmentStatus };
type PortalMetric = { value: number; change: number | null };
type PortalSummaryDto = {
  firstName: string; goal: string;
  nextAppointment: PortalAppointment | null;
  lastAppointment: PortalAppointment | null;
  measurements: { firstDate: string | null; latestDate: string | null;
    metrics: Record<PortalSummaryMetricKey, PortalMetric | null> };
  training: { from: string; to: string; workouts: number; exercisesProgressed: number;
    exercisesCompared: number; volumeKg: number };
};
```

## Rutas (en `portalRoutes.ts`, todas con `portalProtect`; el router ya tiene `noStore`)

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/portal/plan` | `PortalPlanDto` del plan activo, o 404 |
| GET | `/portal/plan/pdf` | PDF del plan activo (limitador de PDF), o 404 |
| GET | `/portal/summary` | `PortalSummaryDto` |

## Qué se reutiliza (sin duplicar)

- `planCodec.readContent` / `planService` (vía `findOwned` y `toDetail`) para leer el plan. `planMapper.toRoutineExercises`
  como base del mapper que elige campos.
- `planPdfService` y `PatientPlanDocument`, sin cambios en el documento.
- `measurementReader.history` (descifra y ordena de la más vieja a la más nueva).
- `workoutLogService`: `firstOfLast(WORKOUT_PATIENT_VISIBLE_DAYS)`, la búsqueda en rango y `findPreviousContent` para la
  vez anterior del registro más viejo, y `summarizeWorkout` de `workoutProgress.ts` (que ya da `result` por ejercicio,
  `setCount` y `volumeKg`). La cuenta nueva va en una función pura `summarizeTraining(sessions)` en `workoutProgress.ts`.
- `todayInZone`/`APP_TIMEZONE`, `formatCalendarDay`.
- Helpers de prueba: `portalHttp.ts` (`buildTestApp`, `enroll`), `portalFixtures.ts`, `seedActivePlan` de
  `portalRoutes.test.ts` (se mueve a `tests/helpers/planFixtures.ts` para reusarlo), `libraryFixtures.ts`.

## Bloques

**Bloque 0: arranque.** Rama nueva, se copia el plan y se corre la base, `pnpm -C apps/api test` (se espera 1807/160).

**Bloque 1: tipos y configuración.** Tipos en shared, `PORTAL_SUMMARY_METRICS` en `config/portal.ts`, `'patient'` en
`AuditLog.actorType` y en el tipo de `auditService`. Checkpoint: typecheck.

**Bloque 2: Mi plan** 🧪 (`tests/routes/portalPlanRoutes.test.ts`)
1. Pruebas: devuelve dieta y rutina (con un override) del plan activo, con **claves exactas** en el DTO, en cada día,
   comida, alimento, ejercicio, serie y override. Un campo de más guardado en `content` no sale. Sin plan activo da
   404, y un plan en borrador o archivado no se ve. La paciente A nunca ve el plan de B, ni siquiera mandando
   `?patientId=`. Sin cookie da 401.
2. `portalPlanMapper.ts`, `portalPlanService.getPlan(patientId)` (o un método en `portalRoutineService`), controlador y
   ruta. Checkpoint: suite.

**Bloque 3: PDF del plan** 🧪 (en `portalPlanRoutes.test.ts` y `pdfServices.test.ts`)
1. Pruebas: `application/pdf` con el nombre `plan-<hoy>.pdf`. Sin plan activo da 404. Se audita con
   `actorType: 'patient'` y solo ids. El PDF de la dueña (`/plans/:id/pdf`) sigue igual. A no descarga el de B.
2. Partir `planPdfService.generate`, `generateForPatient`, ruta con limitador. Checkpoint: suite.

**Bloque 4: citas** 🧪 (`tests/services/portalSummaryService.test.ts`)
1. Pruebas: la próxima es la primera no cancelada desde ahora; una cancelada más cercana se salta; una de ayer no es
   próxima. La última es la `attended` más reciente; una `pending_confirmation`, `confirmed` o `no_show` pasada no
   cuenta. Las tareas (`kind: 'task'`) nunca cuentan. Sale el nombre de la etiqueta. Ninguna cita de otro paciente.
2. `services/portalSummaryService.ts` (parte de citas). Checkpoint: suite.

**Bloque 5: medidas** 🧪 (pruebas puras de `buildMetricSummary` + servicio)
1. Último valor y cambio desde el primero, por medida. Una medida que falta en la última medición toma la más reciente
   que la tiene. Una sola medición da `change: null`, y ninguna medición da todo `null` con fechas `null`. El redondeo
   es a 2 decimales. Solo las nueve claves, nunca `notes` ni `custom`.
2. `buildMetricSummary` (pura, en `services/portalMetricSummary.ts`) y su uso en el servicio. Checkpoint: suite.

**Bloque 6: entrenamiento de 30 días** 🧪 (puras en `workoutProgress.test.ts` + servicio con reloj fijo)
1. Pruebas puras de `summarizeTraining`: el ejemplo Sentadilla ×4 (última Progresaste) y Press ×3 (última Igual) da
   `1 de 2`. Un resultado `null` al final cae a la comparación anterior. Un ejercicio que nunca se comparó no entra en
   el "de N". Un registro sin series hechas no cuenta como entrenamiento ni suma peso. `volumeKg` suma todos los tipos.
   Pruebas del servicio: la ventana es de hoy a hace 29 días (un registro de hace 30 no cuenta), el registro más viejo
   de la ventana se compara con su anterior fuera de ella, y un registro que no se puede descifrar se salta y no tumba
   el resumen.
2. `summarizeTraining` en `workoutProgress.ts` y `workoutLogService.trainingStatsForPatient(patientId)`, reusando la
   búsqueda en rango (con descifrado tolerante solo para esta lectura). Checkpoint: suite.

**Bloque 7: ruta del resumen y aislamiento** 🧪 (`tests/routes/portalSummaryRoutes.test.ts`)
- `GET /portal/summary` arma las cuatro partes. **Claves exactas** en el DTO, en cada cita, en `measurements`, en cada
  medida y en `training`.
- **Aislamiento entre pacientes:** A y B con plan, citas, mediciones y registros; cada uno ve solo lo suyo en
  `/plan`, `/plan/pdf` y `/summary`, aunque mande `?patientId=` de la otra.
- **Nada de más:** el JSON de la respuesta no contiene el título ni las notas de la cita, `feeCents`, `paymentStatus`,
  las notas de la medición, `injuries`, `allergies`, `conditions` ni `notes` del paciente, `lastName` ni `phone`.
- **Nada de la dueña:** con una `OwnerRoutine` y un `OwnerWorkoutLog` sembrados con el mismo `exerciseId`, ni sus
  nombres ni su peso entran en el resumen del paciente.
- **Reglas de acceso sin cambios:** en las tres rutas nuevas, paciente inactivo, consentimiento retirado o acceso
  vencido dan la misma respuesta (y el mismo cierre) que hoy da `/portal/week`. Una cookie de la dueña da 401.

**Bloque 8: cierre**
1. `requesting-code-review` sobre el diff de la rama; los arreglos van en un commit aparte.
2. `verification-before-completion`: `pnpm -C apps/api typecheck`, `build` y `test` con el **conteo real** de tests y
   archivos (contra 1807/160), más `pnpm audit --prod`. Si fallan los intermitentes conocidos, se reportan.
3. `docs/MILESTONES.md`: B12 → "✅ Hecho, revisado y mergeado a `main`" con rama, conteo y nota: sin script de
   conversión (solo lectura; el enum de auditoría es aditivo).
4. Merge a `main` y push cuando lo apruebes en el checkpoint. La fila queda como mergeada.

## Archivos críticos

- `packages/shared/src/index.ts`: `PortalPlanDto`, `PortalSummaryDto` y sus piezas.
- Nuevos: `apps/api/src/services/portalPlanMapper.ts`, `portalSummaryService.ts`, `portalMetricSummary.ts`,
  `controllers/portalSummaryController.ts` (o métodos en `portalController.ts`), pruebas
  `tests/routes/portalPlanRoutes.test.ts`, `portalSummaryRoutes.test.ts`, `tests/services/portalSummaryService.test.ts`.
- Se tocan: `config/portal.ts`, `models/AuditLog.ts`, `services/auditService.ts`, `services/planPdfService.ts`,
  `services/portalRoutineService.ts` (si ahí vive `getPlan`), `services/workoutLogService.ts`,
  `services/workoutProgress.ts`, `routes/portalRoutes.ts`, `routes/index.ts` y `config/container.ts` (dependencias),
  `tests/helpers/planFixtures.ts`, `docs/MILESTONES.md`.

## Verificación

- La suite completa de `apps/api` en verde, con el conteo real reportado contra 1807/160. Typecheck y build limpios,
  audit sin problemas.
- Ida y vuelta por HTTP con reloj fijo: Ana tiene un plan activo con dieta y un override, una cita `attended` hace 8
  días, una cancelada mañana y una `pending_confirmation` en 20 días, tres mediciones (una sin cintura) y registros en
  el mes con Sentadilla y Press. `/portal/plan` da dieta y rutina; `/portal/plan/pdf` da el PDF; `/portal/summary` da
  "Ana", su objetivo, la cita de 20 días como próxima, la de hace 8 como última, las nueve medidas con su cambio y
  `1 de 2` ejercicios con progreso, todo con claves exactas. Eva, con su propia sesión, no ve nada de Ana.

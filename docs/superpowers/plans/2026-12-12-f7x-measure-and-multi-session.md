# F7x — Exercise measure (reps/weight vs time) and several sessions per day

Status: DRAFT, waiting for Manuel's approval. No API or shared code touched yet.
Runs AFTER the F7a checkpoint and after the in-progress exercise-categories work is committed.

## Decisions (already agreed)
- `measure` lives on each exercise, not on the category. The category only suggests the default in the form.
- Values: `reps_weight` (default, today's behaviour) | `time` (seconds + RER).
- Existing exercises are migrated, never deleted (plans reference them by id).
- A patient can have more than one session per day.

## Open (needs Manuel)
1. Several sessions per day: (a) one card per planned session of the day, each with its own start button,
   (b) patient can add another session whenever, (c) other.
2. Time: coach sets the target in the plan ("plancha 3 × 45 s"); patient logs the real time. Seconds in storage,
   shown as mm:ss / min. Confirm.

## Block 1 — `measure` on exercises (API + shared)
- `packages/shared`: `ExerciseMeasure`, `measure` on exercise DTO, plan exercise and logged exercise/set.
- `Exercise` model: `measure` enum, default `reps_weight`. Validators (Joi, stripUnknown) + mapper.
- Plan content stores a snapshot of `measure` next to `categoryNameSnapshot`, so editing an exercise later does not
  change old plans.
- Plan editor: the row shows reps/weight or duration depending on `measure`.
- Library form: "¿Cómo se mide?" selector; the category suggests the default.
- Migration script (idempotent, dry-run first): everything `reps_weight`, then `time` for:
  Plancha, Caminata en caminadora, Bicicleta estática, Saltos de tijera, Movilidad de cadera,
  Rotación torácica, Estiramiento de isquiotibiales con banda. Manuel confirms this list before it runs.
- Tests: validator, mapper, migration idempotency, plan snapshot.

## Block 2 — workout log with time (API + web)
- Logged set for `time`: `durationSeconds` + RER; reps/weight not allowed for it (and the reverse).
- "Finalizar" completeness rule per measure; missing count stays as is.
- Stats: volume only from `reps_weight`; time exercises add minutes separately.
- Web modal: time field instead of reps/weight; stopwatch helper optional only if Manuel asks.

## Block 3 — several sessions per day (API + web)
- Unique index `patientId + date` becomes `patientId + date + sessionDay`. Index migration: drop the old one,
  existing logs keep their `sessionDay`.
- Endpoints identify the session: `GET/PUT /portal/workout-logs/:date?session=<sessionDay>` (shape to be settled
  with the answer to open question 1). Optimistic `version` stays per log.
- Today: cards per the chosen option; "Cambiar sesión" replace-confirmation goes away, since nothing is replaced.
- Week/History (F7b) read all logs of a day.

## Verification
Per block: API tests, web tests for touched routes, typecheck, and a check on a scratch DB. The real
`fitluz_dev` migration runs only with Manuel's go-ahead, after a dry run.

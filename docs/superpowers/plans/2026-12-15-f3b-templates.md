# F3b — Plantillas (web), plan

> Diseño aprobado el 2026-12-15. Sin cambios en la API: ya tiene `/routine-templates`, `/diet-templates` y `POST /plans/:id/apply-template`.

## Decidido contigo

- **Alcance:** pestaña Plantillas en Biblioteca (Rutina/Dieta: lista, buscar, crear, editar, borrar) y "Aplicar plantilla" en el editor del plan. No entra "guardar un plan como plantilla" ni elegir plantilla al crear el plan.
- **Aplicar (opción A):** usa `POST /plans/:id/apply-template`. La API reemplaza toda la sección (la rutina también borra las excepciones por semana), la guarda al instante y deja registro. Antes pide confirmar, y avisa si el editor tiene cambios sin guardar, que se pierden (nombre y fechas incluidos).
- Borrar una plantilla no toca los planes que ya la usaron: tienen su propia copia.

## Piezas

- `lib/plans/planDraft.ts`: se exponen `toRoutineDraft`, `toDietDraft`, `toBaseWeek` y `toDietContent`, que el plan y la plantilla comparten (misma forma).
- `lib/plans/templateDraft.ts` 🧪: borrador y cuerpo de cada plantilla, y el resumen "N días · M ejercicios/comidas".
- `lib/api/templates.ts`: cliente de las dos plantillas, con una lista que marca el tipo.
- `components/library/templates/`: `TemplateList`, `TemplateResults` y `TemplateRow` (compartidas con el selector del plan), `TemplateDialog`, `TemplateForm` (reutiliza `RoutineEditor` y `DietEditor`) y `useTemplateList`.
- `components/patients/file/plans/ApplyTemplate.tsx`: botón, selector y confirmación. `PlanEditor` y `PlanEditorDialog` vuelven a empezar desde el plan que devuelve la API.

## Cierre

Tests web, typecheck y lint. Checkpoint: revisar en `pnpm dev` (3100, dev@fitluz.local) la pestaña Plantillas y "Aplicar plantilla" en un borrador. Al aprobar: commit, merge y push a `main`, sin Co-Authored-By.

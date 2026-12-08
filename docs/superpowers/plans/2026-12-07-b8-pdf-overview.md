# B8 PDF e Inicio — Implementation Plan

> Rama `feat/b8-pdf-overview` desde `main` (`f7d9085`, 1282 tests). Al aprobarse, este plan se copia a
> `docs/superpowers/plans/2026-12-07-b8-pdf-overview.md` (Task 0) y se ejecuta por bloques con checkpoint.
>
> **Git:** permiso del proyecto para `git add`/`commit`/merge/push a `main`, **sin `Co-Authored-By`**. Commit al cierre de cada bloque en la rama; antes, `git status --short` y `git diff --stat`. Sin `stash` ni `reset`.
> **TDD** en las tareas 🧪. **No se tocan** los `.env.*.local`: la verificación pasa las variables por entorno y usa una base desechable.
> **Fallos intermitentes conocidos:** `tagService.test.ts` y `exerciseService.test.ts` (categoría que ya no existe). Si reaparecen, se reportan y no se arreglan.

## Context

B0–B7 están en `main`. B8 cierra la fase A en lo funcional: PDF y el endpoint de Inicio. En el brainstorming (2026-12-07) Manuel decidió:

- **Se divide en dos hitos**: **B8 = PDF + Inicio** (este plan) y **B9 = revisión de seguridad de todo el backend** (`security-review` + `pnpm audit`), que se planea cuando B8 esté mergeado para que cubra también el código de los PDF.
- **Tres PDF, no "plan / expediente / historial" tal cual en la spec**:
  1. **Plan del paciente** (lo que ella le manda después de la consulta, en un solo archivo): logo, nombre, fecha, **progreso** (última medición de las métricas clave y, si hay una anterior, el cambio contra ella; si es la primera, solo los valores; tabla de evolución por fecha), **rutina** (semana base y excepciones) y **dieta**. Sin fotos de ejercicios.
  2. **Expediente** (interno, para ella): todos los datos — básicos, etiquetas, clínicos, consentimiento, última medición, historial de planes y saldo pendiente.
  3. **Historial de seguimiento** (para ella): tabla de todas las métricas por fecha + fila de diferencia primera → última.
- **Dos métricas base nuevas** (salen en formularios, CSV y PDF): **Metabolismo basal (kcal)** y **Calorías diarias (kcal)**.
- Layout funcional; el estilo final llega en D1.

## Decisiones de diseño (se aprueban con el plan)

**Métricas nuevas** — en `config/tracking.ts` (después de `bodyAge`) y en `BuiltinMetricKey`/`MeasurementValues` de `packages/shared`:
`basalMetabolismKcal` · "Metabolismo basal" · kcal · 500–5000 · entero; `dailyCaloriesKcal` · "Calorías diarias" · kcal · 800–6000 · entero. El resto (validators, codec, catálogo, CSV, comparación) ya se deriva de `BUILTIN_METRICS`; solo se ajustan los tests que cuentan métricas o columnas. Sin migración (no hay datos reales).

**Métricas clave del PDF del paciente**: peso, IMC, grasa corporal, masa muscular, grasa visceral, metabolismo basal y calorías diarias (constante `PATIENT_PDF_METRICS` en `config/pdf.ts`). Progreso = última medición vs. la inmediata anterior; evolución = últimas 12 mediciones (el historial completo está en su propio PDF).

**Stack PDF**: `@react-pdf/renderer` + `react` (deps) y `@types/react` (dev), versiones exactas verificadas contra el registro oficial (integridad + `pnpm audit`). `apps/api/tsconfig*.json` suma `"jsx": "react-jsx"`; las plantillas son `.tsx`. Task 0 es un **spike**: react-pdf v4 es solo ESM y la API compila a CJS; se confirma `typecheck`, `vitest`, `build` y `node dist` (require de ESM en Node 22.16). Si falla, `renderPdf` usa `await import()` dinámico y se documenta.
Fuente: Helvetica integrada (cubre acentos y `²`); D1 registra tipografías. El texto libre se pinta tal cual (sin markup posible: `noMarkup`).

**Estructura** (nueva capa de presentación PDF, separada de servicios):
- `src/pdf/theme.ts` — estilos funcionales (D1 los reemplaza).
- `src/pdf/components/` — `DocumentHeader` (logo + `clinicName` + título), `PageFooter` ("Página X de Y" + fecha), `Section`, `DataTable`, `KeyValueList`, `RoutineSection`, `DietSection`, `ProgressSection`.
- `src/pdf/documents/` — `PatientPlanDocument.tsx`, `PatientRecordDocument.tsx`, `TrackingHistoryDocument.tsx`. Solo reciben **view models** ya formateados; no consultan nada.
- `src/pdf/renderPdf.ts` — `renderToBuffer` envuelto.
- `src/services/pdfViewModels/` (funciones puras 🧪): `progressSummary.ts`, `trackingTable.ts`, `planSections.ts`, `recordSections.ts`.
- `src/services/pdfBranding.ts` — lee `Settings` (`clinicName`, `logo`) y baja el logo.
- `src/services/planPdfService.ts`, `patientRecordPdfService.ts`, `trackingPdfService.ts`, `overviewService.ts`.
- `src/utils/pdfFormat.ts` (números y fechas `es-MX`, días de la semana, edad) y `src/utils/sendPdf.ts` (gemelo de `sendCsv`).

**Logo (anti-SSRF)** — `src/integrations/logo/fetchLogo.ts` 🧪: solo `https:` y host `res.cloudinary.com` (otros, incluido `stub.invalid` → sin logo); reescribe `/upload/` → `/upload/f_png/` (react-pdf no lee WebP); `fetch` con `AbortSignal.timeout(5000)`, `redirect: 'error'`, tope de 2 MB leyendo el stream; bytes verificados con `detectImageType` (PNG/JPEG). Cualquier fallo → `null` y `logger.warn({ errorName })` sin URL. Cumple la nota de B4 ("fallar de forma controlada ante un logo corrupto"); si react-pdf aun así falla con la imagen, se reintenta el render sin logo una vez.

**Datos que leen los servicios** (reutilizando lo existente):
- Plan: `planService.findOwned` + `readContent` + `toDetail`; paciente con `Patient.findById` (sin clínicos); progreso con `measurementService.history(patientId)`; catálogo con `metricDefinitionService.catalog`.
- Expediente: `patientService.get` (ya descifra clínicos), `consentService` (lista de consentimientos), `measurementService.history(patientId, {}, 1)` (última), `planService.listForPatient`, `chargeService.balanceForPatient`, nombres de `Tag`.
- Historial: lo mismo que `trackingReportService.exportCsv`; columnas = métricas base con al menos un valor + estatura + personalizadas usadas (A4 horizontal); sin notas (siguen en el CSV).
- Excepciones del plan: se listan ordenadas por semana/día con su rango de fechas (`weekRange` de `utils/planWeeks.ts`); `session: null` = "Descanso".

**Endpoints** (todos con `protect`, `noStore`, `objectIdParam`, 404 ante id ajeno o malformado):
| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/api/v1/plans/:id/pdf` | PDF del paciente para ese plan |
| GET | `/api/v1/patients/:id/record.pdf` | Expediente (antes de `/:id` en el router) |
| GET | `/api/v1/patients/:id/measurements/export.pdf` | Historial |
| GET | `/api/v1/overview` | `OverviewDto` |

`sendPdf`: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="plan-YYYY-MM-DD.pdf"` (`expediente-…`, `seguimiento-…`; sin nombres del paciente), `Cache-Control: no-store`. Nada se guarda en disco ni en caché.
Rate limit: un `pdfLimiter` propio de **20 / 15 min** (render es CPU), compartido por los tres PDF (`PDF_RATE_LIMIT` en `config/pdf.ts`).
Auditoría (módulo `exports`, solo ids y conteos): `export.plan_pdf` (`targetId: planId`, `after: { patientId }`), `export.patient_record_pdf` (`targetId: patientId`), `export.measurements_pdf` (`targetId: patientId`, `after: { count }`).

**Overview** — `overviewService.get(now)` 🧪 con reloj inyectable:
```ts
type OverviewDto = {
  date: string;                        // hoy, YYYY-MM-DD en America/Mexico_City
  appointments: CalendarEventDto[];    // citas de hoy, todos los estados (la UI colorea)
  tasks: CalendarEventDto[];           // pendientes de hoy
  pendingCharges: { items: ChargeDto[]; count: number; totalCents: number }; // 10 más recientes
  plansToRenew: PlanToRenewDto[];      // { planId, patientId, patientName, title, endDate, isExpired }
};
```
Reutiliza `calendarEventService.listRange({ from: hoy, to: hoy })` (separado por `kind`) y `chargeService.list({ status: 'pending', limit: 10 })`. **Planes por renovar**: por paciente **activo**, el plan con `endDate` más lejano (cualquier estado); entra si ese `endDate ≤ hoy + 7 días` (incluye vencidos sin plan más reciente; un borrador nuevo con fecha futura lo saca). Agregación sobre `Plan` sin leer `content`, ordenado por `endDate` asc, tope 50.

**Fuera de alcance**: fotos de ejercicios, gráficas en PDF, estilo final (D1), enlaces públicos al PDF, revisión de seguridad (B9).

## Bloques y tareas

**B8-a Base (Tasks 0–5)**
0. Arranque: rama, copia del plan a `docs/`, dependencias exactas (verificar en npm registry), `jsx` en tsconfig, spike de render (test de humo `%PDF-`), `build` y `node dist`.
1. 🧪 Métricas nuevas (config + shared + `pnpm --filter @app/shared build`) y ajuste de tests que cuentan métricas/columnas.
2. Tipos compartidos `OverviewDto`, `PlanToRenewDto`; `config/pdf.ts`.
3. 🧪 `pdfFormat` y `sendPdf`.
4. 🧪 `fetchLogo` (host, `f_png`, timeout, tope, firma, redirect) con `fetch` simulado.
5. 🧪 View models: `progressSummary` (primera medición sin cambio, con anterior, métricas ausentes), `trackingTable` (columnas con datos, diferencia primera→última), `planSections` (orden de días, excepciones con fechas, descanso, dieta vacía), `recordSections`.
**Checkpoint B8-a** → commit.

**B8-b Documentos y servicios (Tasks 6–11)**

> **Diseño aprobado el 2026-12-07 (propuesta A "Marcador"), reemplaza el layout funcional.** Tamaño **carta**, no A4.
> PDF del paciente: **1)** vertical: nombre, plan, vigencia, edad, estatura, fechas de la consulta anterior y de esta, y cada medida anterior / actual / cambio (sin la tabla de evolución de 12 mediciones: queda solo en el historial);
> **2)** horizontal: dieta en calendario (7 días × comidas) con las indicaciones al pie; **3)** horizontal: rutina semanal por día, descansos angostos y excepciones al pie.
> Barlow y Barlow Condensed incluidas en `apps/api/assets/fonts` (OFL). El color es `Settings.primaryColor`. Expediente e historial usan el mismo tema.
> La dieta se ajusta a una hoja (`dietFit.ts`): las filas se reparten el alto y la letra baja de 11.5 a 9.5 px como mínimo; si aun así no cabe, sigue en otra hoja con letra normal.
> La rutina igual (`routineFit.ts`): aprieta márgenes, junta equipo con series y baja la letra hasta 82 %.
> Notas técnicas: sin `lineHeight` a nivel de página (rompe react-pdf en documentos largos); las filas de dieta muy altas se parten en el view model.
6. `theme` y componentes compartidos.
7. `PatientPlanDocument` (+ `ProgressSection`, `RoutineSection`, `DietSection`).
8. `PatientRecordDocument` y `TrackingHistoryDocument`; test de humo de render de los tres con view models de ejemplo (buffer `%PDF-`, sin lanzar con logo `null` y con texto largo).
9. 🧪 `pdfBranding`, `planPdfService`, `patientRecordPdfService`, `trackingPdfService` (404, auditoría sin contenido, render sin logo si falla).
10. 🧪 `overviewService` (hoy en Mexico City cerca de medianoche, cobros, regla de renovación: vence en 7 días, vencido, con borrador más nuevo, paciente inactivo).
11. Cableado en `config/container.ts`.
**Checkpoint B8-b** → commit.

**B8-c HTTP (Tasks 12–14)**
12. 🧪 Suites de rutas en rojo: 401 sin sesión, 404 id ajeno/malformado, headers (`application/pdf`, `attachment`, `no-store`), cuerpo `%PDF-`, 429 del `pdfLimiter`, auditoría; overview con datos sembrados.
13. Controladores (`pdfController` o métodos en los existentes), rutas (`record.pdf` antes de `/:id`; `export.pdf` en `measurementRoutes`), `overviewRoutes` montado en `routes/index.ts`.
14. Suite completa en verde.
**Checkpoint B8-c** → commit.

**B8-d Cierre (Tasks 15–16)**
15. Documentación: README (rutas nuevas, dependencias), `MILESTONES.md` (B8 + fila **B9 — Revisión de seguridad**), `TODO.md` (quitar el pendiente de PDF de B3), spec (línea de B8 y sección PDF con los tres documentos y las métricas nuevas).
16. `requesting-code-review` → correcciones → `verification-before-completion`.
**Checkpoint B8-d** → commit, merge a `main` y push.

## Archivos críticos
- Nuevos: `apps/api/src/pdf/**`, `src/services/pdfViewModels/*`, `src/services/{planPdf,patientRecordPdf,trackingPdf,overview}Service.ts`, `src/services/pdfBranding.ts`, `src/integrations/logo/fetchLogo.ts`, `src/utils/{pdfFormat,sendPdf}.ts`, `src/config/pdf.ts`, `src/routes/overviewRoutes.ts`, `src/controllers/{pdf,overview}Controller.ts`.
- Modificados: `apps/api/package.json`, `tsconfig.json`/`tsconfig.build.json`, `config/tracking.ts`, `packages/shared/src/index.ts`, `config/container.ts`, `routes/{index,patientRoutes,planRoutes,measurementRoutes}.ts`.
- Reutilizados: `planService` (`findOwned`, `readContent`, `toDetail`), `utils/planWeeks.ts` (`weekRange`), `measurementService.history`, `metricDefinitionService.catalog`, `trackingAnalytics.readMetric`, `chargeService.list`/`balanceForPatient`, `calendarEventService.listRange`, `patientService.get`, `detectImageType`, `createRateLimiter`, `noStore`, `objectIdParam`, `todayInZone`, `zonedTime`.

## Verification
- `pnpm --filter @app/shared build`, `pnpm -r typecheck`, `pnpm --filter @app/api test` (1282 + nuevos), `pnpm -r build`, `pnpm audit --prod`.
- Recorrido con curl contra `node dist/server.js` con variables pasadas por entorno y una base desechable (`mongodb-memory-server` o una DB temporal): login con TOTP → paciente → dos mediciones (con kcal) → plan con rutina, excepción y dieta → descargar los tres PDF y el overview → leer cada PDF con la herramienta Read para revisar el contenido visualmente → id ajeno 404 → 21.ª descarga 429.
- Confirmar que ni `AuditLog` ni los logs contienen nombres, valores, URL del logo ni contenido del plan.

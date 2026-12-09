# B10c-3 — Abdomen y plantilla de WhatsApp (API)

## Contexto
Último pedazo de B10c (spec D1, §11). Dos cambios de API sin relación entre sí:
1. Una medida nueva fija, `abdomenCm`, que se comporta igual que cintura y cadera, y aparece en el CSV y en el PDF.
2. Ajustes rechaza una plantilla de WhatsApp no vacía que no empiece con `"Hola {nombre},"`. Así coincide con la pantalla de Ajustes, donde ese saludo va fijo y no se puede borrar.

**Requisito previo:** `feat/b10c-2-workout-log-progress` **todavía no está en `main`** (main = `cf274ff`, merge de B10c-1). Antes de abrir la rama hay que hacer el merge (tú lo haces). Luego: `git checkout main && git pull` → `git checkout -b feat/b10c-3-abdomen-whatsapp-template`. Primer paso de la ejecución: copiar este plan a `docs/superpowers/plans/2026-12-09-b10c-3-abdomen-whatsapp-template.md`.

## Hallazgos (por qué el cambio es chico)
- Toda la lógica de medidas sale de **una sola lista**: `BUILTIN_METRICS` en `apps/api/src/config/tracking.ts`. La consumen:
  - validadores (`measurementValidators.ts`, con `INPUT_METRICS`/`BUILTIN_METRIC_KEYS`, incluido el regex de `metric` para las series),
  - codec (`measurementCodec.ts`, `OPTIONAL_KEYS`),
  - armado y fusión de valores (`measurementValues.ts`),
  - catálogo (`metricDefinitionService.ts`) → CSV (`trackingReportService.ts`, una columna por cada métrica fija del catálogo) y PDF (`pdfViewModels/trackingTable.ts`, solo columnas con datos).
- El modelo `Measurement` guarda todo en un solo blob cifrado `data`: **no cambia el esquema de Mongo**.
- El tipo vive en `packages/shared/src/index.ts`: la unión `BuiltinMetricKey` y `MeasurementValues`.
- La plantilla se valida en `apps/api/src/validators/settingsValidators.ts` (`waMessageTemplate: text(500, 'El mensaje')`). El texto por defecto en `utils/whatsappLink.ts` ya empieza con `"Hola {nombre}, "`.

## Decisión sobre registros ya guardados: **sin script de conversión**
- **Medidas:** `abdomenCm` es opcional. Si el campo falta, el codec lo acepta (`OPTIONAL_KEYS.some(k => value[k] !== undefined && …)`). `readMetric` devuelve `undefined`, que en el CSV sale como celda vacía y en el PDF como "—" (o sin columna si nadie la tiene). Los registros viejos se leen tal cual, igual que en B10c-2. Una prueba del codec descifra un blob sin `abdomenCm` para dejarlo cubierto.
- **Plantilla:** la regla aplica solo **al guardar** (PATCH de ajustes). Una plantilla vieja que no cumpla se sigue usando para los enlaces y recordatorios (`renderTemplate` no cambia). Tampoco bloquea un PATCH que cambie otros campos, porque Joi solo valida `waMessageTemplate` si viene en la petición. La dueña tendrá que ajustarla la próxima vez que la edite. Convertirla automáticamente sería reescribir su texto sin que ella lo vea, así que no hace falta. (Cómo muestra Ajustes una plantilla vieja que no cumpla le toca al frontend, fuera de este hito.)

## Bloques (TDD: primero la prueba en rojo, luego el código)

### Bloque 1 — `abdomenCm`
Pruebas primero, extendiendo los archivos que ya existen:
- `tests/validators/measurementValidators.test.ts`: acepta 30 y 250; rechaza 29.9 y 250.1 con el mismo mensaje que cintura; en el update, `null` lo borra; `abdomenCm` es válido como `metric` de una serie.
- `tests/services/measurementCodec.test.ts`: un blob viejo sin `abdomenCm` se descifra igual; uno con un valor no numérico se rechaza.
- `tests/services/measurementService.write.test.ts` / `.read.test.ts`: se crea, se actualiza y se borra con `null`; se lee de vuelta.
- `tests/routes/measurementRoutes.test.ts`: el catálogo incluye `abdomenCm` (Abdomen, cm), una sola prueba.
- CSV (prueba del servicio de reporte): encabezado `Abdomen (cm)` en su lugar y el valor en su columna.
- `tests/services/pdfViewModels/trackingTable.test.ts`: la columna sale si hay datos y no sale si nadie la tiene.

Implementación:
- `packages/shared/src/index.ts`: `'abdomenCm'` en `BuiltinMetricKey` y `abdomenCm?: number` en `MeasurementValues`, entre `waistCm` y `hipCm`.
- `apps/api/src/config/tracking.ts`: `{ key: 'abdomenCm', label: 'Abdomen', unit: 'cm', min: 30, max: 250 }` **entre Cintura y Cadera**. Es el orden de arriba abajo del cuerpo y también el de las columnas del CSV y de los selectores.
- Reconstruir `packages/shared` si la API lo consume desde `dist`.
- No se espera tocar otro archivo. Si alguna prueba revela una lista escrita a mano, se corrige ahí mismo.

### Bloque 2 — Plantilla de WhatsApp
Pruebas primero (`tests/validators/reminderValidators.test.ts`, en el `describe` de ajustes, o en un `settingsValidators.test.ts` nuevo si queda más claro):
- Se aceptan: `''`, `'   '` (después del trim queda vacío), `'Hola {nombre}, te espero el {fecha}'`, `'  Hola {nombre}, …'` (con espacios al inicio) y exactamente `'Hola {nombre},'`.
- Se rechazan: `'{nombre}, hola'`, `'Hola, {nombre}'`, `'hola {nombre},'`, `'Hola {nombre} sin coma'` y `'Te recuerdo tu cita'`. Mensaje: **`El mensaje tiene que empezar con "Hola {nombre},". Escribe lo demás después.`**
- Un PATCH con solo `clinicName` pasa aunque no traiga plantilla.
- Si existe una prueba de ruta de ajustes, se agrega un caso que devuelve 400 con ese mensaje.

Implementación:
- Constante `WA_TEMPLATE_GREETING = 'Hola {nombre},'`, en `config/reminders.ts` junto a los otros rangos de recordatorios.
- En `settingsValidators.ts`, `waMessageTemplate` sigue usando `text(500, 'El mensaje')` y se le agrega `.custom()`: deja pasar `''` o un texto que empiece con la constante; si no, `helpers.error('string.greeting')`, con su entrada en `.messages()`.
- Sin cambios en `whatsappLink.ts`, ni en el modelo ni en `settingsService`.

### Bloque 3 — Cierre
- `docs/MILESTONES.md`: fila B10c-3 → ✅ con el conteo real y la nota "sin script de conversión".
- `requesting-code-review` sobre el diff de la rama y corrección de lo que salga.
- `verification-before-completion`: suite completa de la API (`pnpm --filter api test`, o el comando del repo), typecheck y lint. Se reporta el conteo real contra **1660 tests / 153 archivos**; lo esperado es más tests y el mismo número de archivos, o uno más si se crea el de ajustes. Si `tagService.test.ts` o `exerciseService.test.ts` fallan de forma intermitente, se reportan y no se arreglan.
- Sin `git add`/`commit` sin tu visto bueno: te muestro `git status`/`git diff` y los commits propuestos por bloque.

## Fuera de alcance
B11 (libreta de la dueña), B12 (Mi plan / Mi resumen) y cualquier pantalla.

# F8 — Videos de la libreta (plan)

> Plan aprobado el 2026-12-15. Spec: `docs/superpowers/specs/2026-12-15-workout-videos-design.md`.

## Contexto

Videos de ejecución por ejercicio, grabados dentro de la app y guardados en Cloudflare R2 por 14 días. Cada hito
tiene su rama desde `main` con el anterior ya mergeado, su fila en `docs/MILESTONES.md` y un chat en modo normal.
🧪 = TDD. Cada hito termina en verde. Al aprobar el checkpoint: commit, merge y push a `main`, sin Co-Authored-By.

## Hitos

| Hito | Rama | Contenido |
|---|---|---|
| B13a — Almacenamiento y modelo (API) | `feat/b13a-video-storage` | Variables R2 en `loadEnv()` (todas o ninguna, obligatorias en producción); puerto `VideoStorage` (firmar PUT y GET, HEAD, rango, borrar) con `aws4fetch`, `StubVideoStorage` y bucket falso fuera de producción; modelo `WorkoutVideo` con índices; `WorkoutVideoDto` en `shared` 🧪. |
| B13b — Subida, confirmación y lectura (API) | `feat/b13b-video-upload` | Pedir subida, confirmar (tamaño, tipo, firma de bytes), reemplazo, URL de lectura (paciente y ella), borrar; validadores, límite propio, `videos` en `WorkoutLogDto`, no quitar un ejercicio con video 🧪 aislamiento entre pacientes y ventana de 7 días. |
| B13c — Vencimiento, cascada y revisión (API) | `feat/b13c-video-expiry` | Job horario que arranca siempre, limpieza de `pending`, paso de cascada, auditoría, revisión de seguridad y verificación (typecheck, test, build, audit, curl contra el stub). |
| F8a1 — Grabar (web) | `feat/f8a1-video-recorder` | `useVideoRecorder` 🧪 y `VideoRecorder` (720p, 3-2-1, corte a 60 s, Usar/Repetir, cámara sin permiso). Checkpoint en el iPhone: tamaño real y duración. |
| F8a2 — Subir y ver (web, paciente) | `feat/f8a2-video-upload` | Cliente de API, subida con avance, Cancelar y Reintentar, ver/reemplazar/borrar en Hoy, solo lectura en Historial, WhatsApp como plan B y fuera de `SetDoneDialog`. |
| F8b — Ver y comentar (web, expediente) | `feat/f8b-file-video` | Reproductor en `FileExercise`, "ya no está disponible", renovación de URL. |
| F8c — R2 real | — | Al final, con visto bueno y credenciales: bucket privado, token restringido, CORS, lifecycle de 15 días; subir, ver, reemplazar, vencer y cascada contra R2 real; consola sin objetos sobrantes. |

## Reglas de cada chat

La API solo se toca en B13a–c, con permiso explícito. No tocar `next.config.ts` ni `apps/api/.env.development.local`
ni los puertos 3000, 3100 y 4000; para pruebas usar otros puertos y Mongo local con `TSX_TSCONFIG_PATH` apuntando a
`apps/api/tsconfig.json`, y apagar los procesos por puerto. No escribir en `fitluz_dev` ni en R2 real sin visto bueno.

## Pendientes fuera del código

Aviso de privacidad con los videos incluidos (ver el spec); confirmar si R2 pide tarjeta; fijar la versión de `aws4fetch`.

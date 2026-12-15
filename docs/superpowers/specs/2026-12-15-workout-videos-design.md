# FitLuz — Videos de la libreta · Diseño (aprobado el 2026-12-15)

## Contexto

Hoy el paciente manda el video por WhatsApp y ella lo revisa fuera de FitLuz. La etapa 2 del spec de la libreta
(`2026-12-07-workout-log-design.md`) fijó Cloudflare R2, enlaces privados que caducan y borrado automático. Este
diseño deja el video junto al ejercicio que ella comenta en el expediente.

## Decisiones

| Tema | Decisión |
|---|---|
| Quién sube | Solo el paciente, desde su sesión (Hoy). |
| Dónde va | Un video por ejercicio registrado, máximo 60 s. Uno nuevo reemplaza al anterior. |
| Cómo se graba | Dentro de la app (`getUserMedia` + `MediaRecorder`, sin librerías): cámara trasera a 720p con bitrate acotado, cuenta regresiva de 3 s, corte a los 60 s, "Usar" o "Repetir". ~15–30 MB; nunca se rechaza un video ya grabado. Sin galería. |
| Borrado | 14 días desde la subida. El registro y el comentario de ella se quedan; se ve "El video ya no está disponible". |
| Borrar paciente | Sus videos se borran de R2 en ese momento. |
| Revocar, desactivar, consentimiento vencido | Los videos se quedan hasta vencer; ella los sigue viendo y comentando. |
| Falla de subida | Barra de avance, Cancelar, error inline con Reintentar; un intento a medias se limpia solo. |
| WhatsApp | Solo plan B: cámara que no abre o subida fallida dos veces. |
| Propuestas aprobadas con el diseño | El paciente ve su video (Hoy e Historial) y lo borra o reemplaza dentro de sus 7 días de edición; no se quita un ejercicio con video; ella no borra videos. |

## Precios de R2 (revisados el 2026-12-15, developers.cloudflare.com)

- Standard: $0.015/GB-mes; $0.0185 desde el 1 de enero de 2027 (cuentas nuevas) o el 15 de marzo de 2027 (existentes).
- Clase A $4.50 por millón; Clase B $0.36 por millón; salida gratis; borrar gratis.
- Capa gratis mensual: 10 GB, 1 millón de Clase A, 10 millones de Clase B.
- Presigned URLs: 1 s a 7 días; GET, HEAD, PUT, DELETE; sin POST con política de tamaño; Content-Type firmado se exige;
  el tamaño no está confirmado, por eso se verifica al confirmar.
- Lifecycle por prefijo en días enteros; borra dentro de las 24 h siguientes.
- Por confirmar al crear la cuenta: si pide tarjeta aunque se use solo la capa gratis.

Estimado (~20 MB por video, 4 sesiones por semana, ~4 videos por sesión, 14 días guardados): 3 pacientes ~2 GB, $0;
30 pacientes ~20 GB, ~$0.19; 100 pacientes ~68 GB, ~$1.07; 100 pacientes con 60 MB por video ~200 GB, ~$3.50 al mes.

## Enfoque elegido

**A. Subida directa a R2 con presigned PUT + colección `WorkoutVideo`.** La API firma, el navegador sube directo y la
API confirma. Descartados: **B** subir a través de la API (30–100 MB cruzarían Next y Railway) y **C** Cloudflare
Stream (costo mensual mínimo y otro producto que asegurar; la grabación en la app ya resuelve formato y duración).

## Diseño técnico

**`WorkoutVideo`:** `patientId`, `logId`, `entryId` (id fijo del ejercicio), `key`, `status` (`pending` | `ready` |
`expired`), `contentType`, `sizeBytes`, `createdAt`, `readyAt`, `expiresAt`. Nada clínico en claro. Índices
`{logId, entryId, status}`, `{status, expiresAt}`, `{patientId}`. El documento `expired` se queda para pintar "ya no
está disponible" y se borra con el paciente.

**Objeto:** `workout-videos/<crypto.randomUUID()>`; sin paciente, ejercicio ni fecha. El aislamiento lo da la base: una
`key` solo se firma tras comprobar que el video es del paciente de la sesión.

**Paciente** (`/api/v1/portal`, ninguna ruta recibe id de paciente):
1. `POST /portal/workout-logs/:logId/videos` `{entryId, contentType, sizeBytes}`: Joi `stripUnknown`; log del paciente
   dentro de 7 días; `entryId` existente; `video/mp4` o `video/webm`; ≤ 100 MB; máximo 30 por paciente por día. Crea
   `pending` y devuelve `{videoId, uploadUrl, expiresAt}` (PUT firmado 10 min con Content-Type y Content-Length). Si el
   registro no existe, la web guarda antes la sesión.
2. PUT directo a R2 (XHR, para el avance).
3. `POST /portal/workout-videos/:videoId/confirm`: HEAD (tamaño y tipo) y GET por rango de 16 bytes (`ftyp` de MP4 o
   EBML de WebM). Si no cumple, borra objeto y `pending` y responde 400 en lenguaje normal. Si cumple: `ready`,
   `expiresAt = readyAt + 14 días`, y el video anterior de ese ejercicio se borra y queda `expired`.
4. `GET /portal/workout-videos/:videoId/url` (GET firmado 10 min, `inline`, `no-store`) y
   `DELETE /portal/workout-videos/:videoId` dentro de 7 días.

**Ella:** `GET /patients/:id/workout-videos/:videoId/url` con `protect`; el video debe ser de ese paciente o 404.
`WorkoutLogDto` suma `videos` (`id`, `entryId`, `status`, `readyAt`, `expiresAt`), sin URLs.

**Seguridad:** bucket privado sin `r2.dev`; token restringido al bucket (leer y escribir objetos); `R2_ACCOUNT_ID`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` todas o ninguna en `loadEnv()`, obligatorias en producción,
nunca `NEXT_PUBLIC_*`; CORS solo al origen de `CLIENT_URL` (PUT, GET, HEAD; `Content-Type`); URLs firmadas de 10 min,
sin guardarse ni registrarse en logs; límite propio de 20 peticiones de subida cada 15 min; cifrado en reposo de R2;
firma con `aws4fetch` (versión e integridad verificadas contra npm antes de instalar).

**Borrado:** job `videoExpiry` cada hora (arranca siempre, no solo con Telegram) que borra lo `ready` vencido y los
`pending` de más de 1 h; regla de lifecycle de R2 a 15 días como respaldo; paso de cascada nuevo en `runCascades`. Si R2
falla, queda `patient.cascade_failed` y la regla de 15 días lo termina.

**Auditoría** (módulo `workouts`, sin `key`, URL ni nombres): `workout_video.uploaded`, `.deleted`, `.viewed`,
`.expired` (solo conteo) y el paso de cascada.

**Sin R2 real:** `StubVideoStorage` con un bucket falso en memoria servido por una ruta que no existe en producción.
R2 real solo al final, con credenciales y visto bueno de Manuel.

## Web

- Hoy: "Grabar video" en `ExerciseCard`; `VideoRecorder` y `useVideoRecorder` (mp4 si el navegador lo soporta, si no
  webm); avance, Cancelar, Reintentar; a la segunda falla, WhatsApp. Con video: miniatura, Reemplazar y Borrar.
- `SetDoneDialog` deja de mostrar el botón de WhatsApp. Historial: solo lectura mientras no venza.
- Expediente: reproductor en `FileExercise` junto a "Tu comentario"; pide la URL al dar play y la renueva una vez si caducó.
- `next.config.ts` no se toca: hoy no hay `connect-src`, `media-src` ni `Permissions-Policy` que bloqueen R2, `blob:` o la cámara.

## Aviso de privacidad (lo redacta su asesor)

Debe decir: que el paciente puede grabar videos de su ejecución, que pueden mostrar cara y cuerpo y que es opcional;
la finalidad (revisar la técnica, sin otro uso ni compartirse); quién los ve (solo ella y el propio paciente); que
Cloudflare (R2) los guarda y que hay transferencia fuera de México; que se borran a los 14 días o antes al borrar al
paciente, y que el comentario de ella se conserva; y cómo ejercer ARCO sobre ellos.

## Hitos

B13a almacenamiento y modelo · B13b subida, confirmación y lectura · B13c vencimiento, cascada y revisión · F8a1
grabar · F8a2 subir y ver (paciente) · F8b ver y comentar (expediente) · F8c R2 real. Detalle en
`docs/superpowers/plans/2026-12-15-f8-workout-videos.md`. TDD obligatorio en aislamiento entre pacientes,
confirmación, ventana de 7 días, vencimiento y cascada.

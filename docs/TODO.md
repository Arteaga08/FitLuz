# Pendientes

## Legal / privacidad (se retoma en B2, Pacientes)
- [ ] Texto del aviso de privacidad: lo entrega la nutrióloga o su asesor. No se inventa.
- [ ] Mientras llega, en desarrollo se publica solo un aviso provisional (`apps/api/src/config/provisionalNotice.ts`) al generar el primer enlace. Producción sigue exigiendo el real. Borrar ese archivo cuando exista el definitivo; no vale como consentimiento de pacientes reales.
- [ ] Preparar la lista de contenido requerido para que lo redacten: responsable, finalidades, datos sensibles, cómo ejercer ARCO, transferencias y contacto.
- [x] Versiones inmutables del aviso con hash del texto; el consentimiento guarda versión, hash, fecha, IP y navegador (B2).
- [x] Casilla de aceptación sin marcar (consentimiento expreso para datos sensibles), en `/consentimiento/:token` (F1).
- [x] Marcar "requiere nuevo consentimiento" cuando se publique una versión nueva (`renewal_required`, B2).
- [ ] Confirmar con el asesor si los registros de consentimiento deben conservarse tras un borrado definitivo (hoy se conservan).

## Producción (se decide antes de cargar pacientes reales)
- [ ] Respaldos: Atlas M0 no los trae. Subir de plan o runbook de `mongodump` cifrado.
- [ ] Revisar a mano en Atlas que los campos clínicos aparecen como `v1:…` y que no hay texto plano.

## Deuda técnica menor (revisión de B2, no bloqueante)
- [x] `patientService.remove`: audita `patient.deleted` antes de purgar; las purgas corren con `allSettled` y una falla deja `patient.cascade_failed` (B3).
- [ ] `consentService.createLink`: dos `POST /consent-link` simultáneos del mismo paciente pueden dar un 409 genérico; reintentar el upsert una vez ante clave duplicada.
- [ ] `consentService.preview` convierte cualquier error de base de datos en 404; solo debería hacerlo cuando no hay aviso publicado.
- [ ] `consentService.ts` (166 líneas) y `patientService.ts` (163) pasan un poco de las ~150: extraer `createLink` y `markAccepted`.


## Deuda técnica menor (B3, no bloqueante)
- [ ] `measurementService.update`: dos ediciones simultáneas del mismo registro hacen read-modify-write sobre el blob cifrado y gana la última (se pierde la otra). Riesgo bajo (una sola usuaria); si hiciera falta, agregar control de versión optimista.

## Biblioteca (B4)
- [ ] No hay banco gratuito de fotos de ejercicios con licencia clara para reventa (`free-exercise-db` y `wrkout` son Unlicense pero no cubren las imágenes; `wger` usa una licencia por imagen sin verificar). Las sube ella al crear cada ejercicio; el seed trae 36 ejemplos de prueba sin fotos. Cargar el catálogo completo después con el mismo formato de `config/libraryDefaults.ts`.
- [ ] Antes de producción: poner las tres variables `CLOUDINARY_*` (obligatorias) y hacer una subida real para confirmar que la imagen anterior se borra en Cloudinary.

## Planes (B5)
- [ ] `planService.update`: dos ediciones simultáneas del mismo plan hacen read-modify-write sobre el blob cifrado y gana la última (se pierde la otra). Riesgo bajo (una sola usuaria); si hiciera falta, agregar control de versión optimista.
- [ ] Guardar de nuevo un plan viejo refresca los nombres de los ejercicios al valor actual de la biblioteca (aceptado). Si ella necesita congelar el historial, guardar los snapshots solo al crear.
- [ ] El título del plan va en claro (el historial y el PDF lo muestran sin descifrar). Si se decide cifrarlo, entra al blob y la lista descifra cada plan.

## Agenda (B6)
- [ ] `calendarEventService.update`: dos ediciones simultáneas del mismo evento hacen read-modify-write sobre el blob cifrado (título y notas) y gana la última (se pierde la otra). Riesgo bajo (una sola usuaria); si hiciera falta, agregar control de versión optimista.
- [ ] Un evento que cruza la medianoche aparece en la agenda solo el día en que empieza (la consulta por rango filtra por `startAt`). Una cita dura hasta 8 h, así que en la práctica casi no pasa; revisar en F5 si la vista lo necesita.

## Recordatorios (B7)
- [ ] Probar con un bot real antes del despliegue (`telegram-webhook set`, vincular, ver los avisos y abrir el botón de WhatsApp en el teléfono).
- [ ] El scheduler vive en memoria: correr una sola réplica. Si el proceso está caído más de 1 h, los avisos de ese lapso se omiten.
- [ ] Si el proceso muere entre reclamar un aviso y enviarlo, ese aviso se pierde (se prefiere a duplicarlo).
- [x] Desvincular anula el enlace pendiente y un enlace nunca reemplaza un chat vinculado (B9).
- [x] Los índices de todos los modelos se crean al arrancar (B9); `sync-indexes` ya no hace falta para la integridad.
- [ ] F6 pinta el QR de vinculación, los botones de WhatsApp y el formulario de horarios.


## PDF (B8)
- [ ] Las tipografías del PDF no dibujan emojis (salen en blanco o como un signo raro). Si ella los usa en notas o nombres de comida, decidir en la interfaz: avisar al escribirlos o quitarlos al generar.
- [ ] La rutina no tiene una nota general al pie (la dieta sí, "Indicaciones"). Es un campo nuevo del plan; por decidir.
- [ ] Al copiar o buscar texto dentro del PDF se pierde la "i" de la ligadura "fi" ("Zafiro" sale como "Zafro"). A la vista y al imprimir está bien.
- [x] El historial en PDF toma las últimas 52 mediciones y lo dice; el CSV conserva todo (B9).
- [ ] Inicio muestra hasta 50 planes por renovar, los más antiguos primero: con 50 o más vencidos de pacientes activos, los de esta semana no aparecerían. Por decidir el orden.
- [ ] El expediente muestra solo el consentimiento vigente, no el historial de aceptaciones que mencionaba el plan de B8. Por decidir.
- [x] `<` y `>` se guardan tal cual cuando no pueden abrir una etiqueta (B9). Lo guardado antes con `&lt;`/`&gt;` no se migra: reiniciar los datos de desarrollo.
- [ ] Ver el PDF con el logo real de Cloudinary (en pruebas no hay logo descargable).

## Seguridad (revisión B9, sin cambio de código)
- [ ] El aviso de privacidad debe nombrar a Telegram como encargado: recibe nombre, teléfono y horario del paciente.
- [ ] `goal` y los nombres de etiquetas van en claro (permitido por la spec); una etiqueta como "Diabetes" es dato sensible. Lo decide ella o su asesor.
- [ ] Un enlace de consentimiento filtrado permite aceptar durante 7 días; solo se anula generando otro.
- [ ] Si falla un paso del borrado en cascada no se reintenta: los restos ya no se pueden leer (404) ni cuentan como cobros, pero siguen en la base hasta borrarlos. Ver `patient.cascade_failed` en la bitácora.
- [ ] No se audita la lectura de datos clínicos (sí exportaciones y PDF).
- [ ] `AuditLog` guarda IPs sin plazo de conservación.
- [ ] La edición de pacientes tiene la misma carrera de lectura-escritura que planes y mediciones.
- [x] La página de consentimiento manda `Referrer-Policy: no-referrer` (F1).
- [ ] P1: fijar la versión de la imagen base `node:22-slim`.
- [ ] P1: generar `PROXY_SHARED_SECRET` (`openssl rand -base64 48`) y poner el mismo en API y web. Quitar `TRUST_PROXY_HOPS`, que ya no se lee.
- [ ] P1: fijar `CLIENT_IP_HEADER` en la web (`x-real-ip`, o `cf-connecting-ip` con la nube naranja de Cloudflare). La documentación de Railway no dice si sobrescribe un `X-Real-IP` enviado por el cliente: en el primer despliegue, mandar `X-Real-IP` y `X-Forwarded-For` falsos y confirmar en `AuditLog` que se guarda la IP real.
- [ ] P1: el webhook de Telegram se registra contra el dominio de la API, donde la IP que se ve es la del proxy de Railway: quien llame directo a ese dominio comparte sus límites. Registrarlo contra el dominio de la web si la API no necesita dominio público.
- [ ] P1: con la CSP puesta, probar subida y reproducción con R2 real (F8c) y una foto y el logo de Cloudinary real. En local solo se probó con los stubs.
- [ ] La web manda HSTS con `includeSubDomains` (igual que la API): afecta a todos los subdominios del dominio final.

## Seguridad (auditoría P1b): se quedan como están
- B1: quien sepa su correo puede dejarla fuera una hora (10 contraseñas malas). Decisión aceptada; si llegara a pasar, se puede exceptuar un equipo ya reconocido.
- B2: un video confirmado se puede sobrescribir durante los 10 minutos del enlace (solo un video propio; tipo y tamaño van firmados). Aceptado; cerrarlo exige copiar el objeto a una clave nueva al confirmar.

## Libreta de entrenamiento (B10 / F7)
- [ ] El aviso de privacidad debe incluir el registro de entrenamientos y su plazo de conservación (antes de la prueba con 3 pacientes).
- [ ] Etapa 2: videos en Cloudflare R2. Diseño aprobado el 2026-12-15 (precios revisados): hitos B13a–c y F8a1–F8c en `docs/MILESTONES.md`.
- [ ] El aviso de privacidad debe incluir los videos (cara y cuerpo, Cloudflare como encargado fuera de México, 14 días de conservación, ARCO). Ver el spec de videos. La voz ya no hace falta mencionarla: se graba sin sonido.
- [ ] F8a1: probar el grabador en Safari de iPhone (formato, tamaño y permiso de cámara); solo se probó en Chrome de Android.
- [ ] Volver a probar la grabación en Chrome de Android con la CSP puesta (build de producción) y sin micrófono: grabar, repasar, subir y reproducir.
- [ ] F8a2: probar la subida y la reproducción en Safari de iPhone. La ruta falsa del stub no responde a `Range`, que Safari pide para reproducir: la reproducción se revisa con R2 real en F8c.
- [ ] Al crear la cuenta de R2, confirmar si pide tarjeta aunque se use solo la capa gratis.
- [x] La página de invitación manda `Referrer-Policy: no-referrer` (F0).
- [ ] F7: probar en iPhone que el celular siga reconocido: Safari y la app instalada no comparten cookies, así que el enlace se abre en uno y no sirve en el otro.
- [ ] F7: mostrarle a ella el acceso `ended` con su motivo (`endReason`) y el botón para invitar de nuevo.
- [ ] F7: ante un `409` de la libreta, recargar el registro sin perder lo que se estaba escribiendo.
- [ ] F7: al corregir un registro, devolver el `id` de cada ejercicio y serie; sin él, uno ya comentado responde `400`.
- [ ] F7: mostrar `note` y `coachComment` como texto, nunca como HTML.

## Web (revisión F0)
- [x] La API recibe la IP del visitante desde la web, con un secreto compartido (P1b-2).
- [ ] P1: probar en el dominio real el login y el PIN. Con `CLIENT_URL` distinto del dominio (por ejemplo, con y sin `www`), el paciente leería que su acceso venció.
- [ ] P1: si `API_ORIGIN` al correr no es el mismo con el que se compiló, el panel puede quedarse en el esqueleto.

## Pruebas
- [ ] Prueba intermitente (anterior a P1b-2; falla igual con mongod 8.2 y 8.3): `exerciseRoutes.test.ts`, "filters, searches and hides archived unless asked". La lista se ordena por categoría y las categorías de la prueba no tienen un orden fijo.
- [ ] Prueba intermitente (previa a F1): `exerciseService.test.ts`, "answers 400 for an archived or missing category or equipment". `exerciseService.create` valida categoría y equipo en paralelo, así que cuando fallan los dos puede ganar cualquiera de los mensajes.

## Acceso y cuentas (2026-12-16)
- [ ] Enlace personal y PIN del paciente: diseño aprobado, sin construir (`docs/superpowers/specs/2026-12-16-portal-personal-link-design.md`).
- [ ] Perfil de Manuel aparte del de ella, solo para desarrollo y mejoras. Por decidir: (a) separar por entorno, sin código (él con `dev@fitluz.local` y datos ficticios, ella en una base de producción aparte; recomendado), o (b) una segunda cuenta en producción, que requiere roles y permisos, deja ver a sus pacientes y debe contemplarse en el aviso de privacidad. Hoy el sistema admite una sola cuenta.

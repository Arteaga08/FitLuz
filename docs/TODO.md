# Pendientes

## Legal / privacidad (se retoma en B2, Pacientes)
- [ ] Texto del aviso de privacidad: lo entrega la nutrióloga o su asesor. No se inventa.
- [ ] Preparar la lista de contenido requerido para que lo redacten: responsable, finalidades, datos sensibles, cómo ejercer ARCO, transferencias y contacto.
- [x] Versiones inmutables del aviso con hash del texto; el consentimiento guarda versión, hash, fecha, IP y navegador (B2).
- [ ] Casilla de aceptación sin marcar (consentimiento expreso para datos sensibles). Queda para F1: el backend ya exige `noticeVersion`.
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
- [ ] Desvincular desde el CRM no invalida el enlace pendiente: quien ya tenga el QR puede vincular otro chat durante sus 10 minutos. Propuesta: borrar `TelegramLinkToken` al desvincular (por decidir).
- [ ] `sync-indexes` (P1): al arrancar solo se crean los índices de los avisos (`DigestRun`, `TelegramLink`, `TelegramLinkToken`); los demás modelos siguen sin índices en producción hasta ese script.
- [ ] F6 pinta el QR de vinculación, los botones de WhatsApp y el formulario de horarios.


## PDF (B8)
- [ ] Las tipografías del PDF no dibujan emojis (salen en blanco o como un signo raro). Si ella los usa en notas o nombres de comida, decidir en la interfaz: avisar al escribirlos o quitarlos al generar.
- [ ] La rutina no tiene una nota general al pie (la dieta sí, "Indicaciones"). Es un campo nuevo del plan; por decidir.
- [ ] Al copiar o buscar texto dentro del PDF se pierde la "i" de la ligadura "fi" ("Zafiro" sale como "Zafro"). A la vista y al imprimir está bien.
- [ ] El historial en PDF no tiene tope de mediciones y el servidor se queda ocupado mientras lo arma: con 365 registros y 20 métricas propias son unos 27 s. Con uso normal tarda menos de 1 s. Por decidir: limitar a las últimas N (el CSV conserva todo).
- [ ] Inicio muestra hasta 50 planes por renovar, los más antiguos primero: con 50 o más vencidos de pacientes activos, los de esta semana no aparecerían. Por decidir el orden.
- [ ] El expediente muestra solo el consentimiento vigente, no el historial de aceptaciones que mencionaba el plan de B8. Por decidir.
- [ ] Revisar en B9: `<` y `>` en campos fuera de la lista de texto libre (p. ej. la carga "RPE >8" o el objetivo "<70 kg") se guardan como `&lt;`/`&gt;` y así salen en el PDF.
- [ ] Ver el PDF con el logo real de Cloudinary (en pruebas no hay logo descargable).

## Libreta de entrenamiento (B10 / F7)
- [ ] El aviso de privacidad debe incluir el registro de entrenamientos y su plazo de conservación (antes de la prueba con 3 pacientes).
- [ ] Decidir si el paciente ve lo que hizo la vez anterior.
- [ ] Etapa 2: videos en Cloudflare R2; revisar precios antes de construir.

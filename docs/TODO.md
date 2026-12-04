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
- [ ] `patientService.remove`: si `onRemoved` falla tras borrar al paciente, no se escribe la auditoría `patient.deleted`. Auditar primero o registrar el fallo de la purga.
- [ ] `consentService.createLink`: dos `POST /consent-link` simultáneos del mismo paciente pueden dar un 409 genérico; reintentar el upsert una vez ante clave duplicada.
- [ ] `consentService.preview` convierte cualquier error de base de datos en 404; solo debería hacerlo cuando no hay aviso publicado.
- [ ] `consentService.ts` (166 líneas) y `patientService.ts` (163) pasan un poco de las ~150: extraer `createLink` y `markAccepted`.


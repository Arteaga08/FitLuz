# FitLuz — Libreta de entrenamiento · Diseño (aprobado el 2026-12-07)

## Contexto

La nutrióloga quiere que sus pacientes anoten lo que hicieron en cada entrenamiento y que ella pueda revisarlo y
comentarlo. Cambia una decisión de la spec principal (`2026-12-03-fitluz-crm-design.md`): hasta ahora los
pacientes no entraban al sistema. Sigue siendo privado: solo entra quien ella invita y cada quien ve lo suyo.

Se prueba primero con **3 pacientes** para recoger retroalimentación. Si ella quiere anotar su propio
entrenamiento, se da de alta como paciente; no requiere nada extra.

## Alcance de la etapa 1

- Acceso del paciente por invitación y PIN.
- Rutina de la semana, con registro de repeticiones y peso por serie.
- Nota opcional por serie y una nota por ejercicio.
- **Comentario de ella** debajo de cualquiera de esas notas.
- Cronómetro de descanso ajustable.
- Botón para mandarle un video por WhatsApp.
- Ella revisa los registros en el expediente.

**Fuera de la etapa 1:** subir videos a la app, registro de comidas, gráficas, modo sin internet y avisos al
paciente.

**Vez anterior (decidido en B10b):** el paciente ve sus registros de los últimos 30 días, en solo lectura; corrige
solo los de los últimos 7.

## Acceso y seguridad

Aprobado el 2026-12-07. Se descartó una cuenta con correo y contraseña: cambia dos llaves (celular y PIN) por una
y suma proveedor de correo y recuperación de contraseña.

- Ella da el acceso paciente por paciente. Requiere paciente activo y consentimiento vigente.
- **Un acceso por consulta:** en cada consulta ella manda una invitación (token CSPRNG, solo su hash, un uso,
  7 días). El paciente crea ahí su PIN de 6 dígitos (bcrypt) y su celular queda reconocido. Una invitación nueva
  anula la anterior, su PIN, su celular y sus sesiones. Un celular a la vez.
- **Vence con la agenda:** sirve hasta el final del día (hora de Ciudad de México) de la primera cita no cancelada
  posterior al día de la invitación, con tope de 60 días. Se calcula en cada petición: mientras el acceso sigue
  vigente, mover o cancelar la cita mueve el vencimiento. **Una vez vencido queda cerrado** hasta una invitación
  nueva, aunque después se mueva, cancele o borre esa cita.
- Sesión: token de 15 minutos con renovación; tras 7 días sin uso vuelve a pedir el PIN.
- 5 PIN fallidos seguidos bloquean el acceso hasta una invitación nueva, además del límite por IP.
- **Dos pantallas de entrada distintas:** la de ella (correo, contraseña y TOTP) y la de los pacientes (PIN). No
  comparten formulario ni dirección.
- Rutas (`/api/v1/portal`), cookies y tokens separados de los de ella. Una sesión nunca sirve en el otro lado.
- El paciente sale de su sesión, nunca de un id en la URL.
- El paciente solo ve su rutina y sus registros. Nada de expediente, notas clínicas, dieta ni cobros.
- Cortan de inmediato: revocar, desactivar o borrar al paciente y un consentimiento que ya no está vigente.
  Reactivar al paciente o volver a aceptar el aviso no devuelve el acceso: hace falta una invitación nueva.
- La bitácora registra invitar, revocar, el bloqueo por PIN y el cierre automático, sin PIN ni tokens.

## Datos

Colección nueva `WorkoutLog`, un registro por paciente y día:

- En claro: `patientId`, `planId`, `date`, `sessionDay` (día del plan que se entrenó) y número de versión.
- Cifrado (`clinical`): ejercicios con `exerciseId`, `nameSnapshot`, series (`reps`, `weightKg`, `note`,
  `coachComment`), `note` y `coachComment` del ejercicio.

Reglas:

- El paciente escribe repeticiones, peso y sus notas. Solo ella escribe `coachComment`.
- Los dos escriben en el mismo registro, así que lleva **control de versión**: guardar sobre una versión vieja da
  409 en vez de borrar lo del otro.
- La rutina sale de `resolveWeek` sobre el plan activo. El paciente elige la sesión de su semana (por defecto la
  de hoy) y puede corregir registros de los últimos 7 días.
- Cambiar o archivar el plan no toca lo ya registrado, y ese registro se puede seguir corrigiendo.
- Al guardar, los comentarios de ella se conservan. Cada ejercicio registrado y cada serie llevan un `id` fijo y el
  comentario sigue a ese `id`, no a la posición (corregido tras la revisión de seguridad de B10b). El paciente no
  puede quitar una serie o un ejercicio ya comentado.
- La bitácora registra que ella comentó (fecha y cantidad), nunca el texto. Lo que anota el paciente no se registra.

## Cronómetro

Solo en el frontend. Arranca al guardar una serie y se ajusta de 15 en 15 segundos. Usa el descanso del plan si
es un número claro; si no, 90 segundos. Mantiene la pantalla encendida donde el navegador lo permita; con el
celular bloqueado la alarma no es confiable.

## Conservación

- Los registros se conservan mientras exista el paciente. No hay borrado por antigüedad.
- El borrado definitivo del paciente se lleva sus registros, su acceso y sus sesiones.
- El plazo de conservación lo debe decir el aviso de privacidad (confirmar con su asesor).

## Etapa 2: videos (después de la prueba)

Cloudflare R2, subida directa con enlaces privados que caducan, máximo 60 segundos y 100 MB, borrado automático
a los 7 o 14 días. El comentario de ella se conserva. Volver a revisar los precios antes de construirla.

## Hitos

- **B10a Acceso del paciente (API):** invitación, PIN, sesiones, bloqueo, revocación, aislamiento, cascada de acceso
  y rutina de la semana.
- **B10b Libreta (API):** `WorkoutLog`, comentarios, control de versión y su cascada.
- TDD obligatorio en invitación, PIN, sesiones, aislamiento entre pacientes y control de versión. Revisión de
  seguridad al cerrar cada uno.
- **F7 Libreta (web):** pantallas del paciente pensadas para celular, con cronómetro, y la vista de ella.

**Antes de dar acceso a los 3 pacientes:** aviso de privacidad publicado con este registro incluido, respaldos
resueltos y todo desplegado.

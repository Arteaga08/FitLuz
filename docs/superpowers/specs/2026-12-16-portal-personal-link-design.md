# Portal del paciente: enlace personal y PIN

Aprobado el 2026-12-16. Construido en `feat/portal-personal-link` (decisiones de "Por decidir" abajo).

## Problema

El paciente crea su PIN y después no puede entrar desde otro navegador o equipo, aunque el PIN sea correcto: lee
"Pídele a tu nutrióloga un enlace nuevo".

- `acceptInvitation` borra `invitationHash` (un solo uso). Desde ahí, solo la cookie `portal_device` dice quién es.
- `POST /portal/login` sin esa cookie responde 403, y `PinLoginForm` convierte cualquier 403 en "pide un enlace nuevo",
  incluido el de `verifyOrigin` (dirección distinta de `CLIENT_URL`).
- `PatientAccess.deviceHash` guarda un solo equipo.

Reproducido con build de producción en Edge: mismo navegador, entra; otro navegador u otra dirección, falla. No se
probó con `next dev`, y no se sabe por qué se perdió la cookie en las pruebas de Manuel en su propia computadora.

## Decisión

El enlace identifica al paciente y el PIN lo comprueba.

- Primera vez: abre el enlace y crea su PIN, como hoy. Sin crear el PIN, el enlace vence a los 7 días.
- Después: el mismo enlace sirve mientras dure el acceso; pide el PIN, entra y reconoce ese navegador.
- En un navegador reconocido sigue bastando el PIN en `/mi-libreta/entrar`.
- Usar un equipo no debe sacar a otro (celular y computadora).
- Se necesita un enlace nuevo solo si venció el acceso, se bloqueó por 5 PIN mal, ella lo revocó o se perdió.
- El mensaje de navegador no reconocido lo dice así y no da a entender que el acceso venció.

Descartado: entrar con teléfono y PIN (quien conozca el número podría probar PIN y bloquear la cuenta).

## Se conserva

Reglas de cierre (cita siguiente o 60 días, consentimiento, paciente inactivo), bloqueo a los 5 PIN, límite por IP,
revocar e invitar de nuevo invalidan enlace, PIN, equipos y sesiones.

## Decisiones tomadas en el plan

- **Qué muestra la página del enlace.** `GET /portal/invitations/:token` responde solo `{ step: 'create' | 'pin' }`
  (nada del paciente). Enlace malo, vencido, revocado o terminado: el mismo 404. Bloqueado: 423. Límite propio por IP
  (30 fallos / 15 min) para no gastar los 5 intentos de PIN.
- **El enlace sobrevive al PIN.** `acceptInvitation` ya no borra `invitationHash`; solo `invitationExpiresAt` (los 7 días
  aplican mientras no haya PIN). `POST /portal/invitations/:token/login` comprueba el PIN con el **mismo contador de 5**
  que `/portal/login` y reconoce el navegador.
- **Equipos.** `deviceHash` pasa a `devices[]` (hasta 5; el sexto saca al menos usado). Un navegador ya reconocido no se
  duplica. Conversión: `pnpm --filter @app/api migrate-portal-devices [--dry-run]`. Los accesos que ya estaban activos
  conservan su equipo, pero su enlace se borró antes: para otro navegador necesitan invitación nueva.
- **Navegador compartido por dos pacientes.** La cookie guarda un solo equipo: el del último que entró por su enlace.
  Si el segundo paciente entra por su propio enlace, la cookie pasa a él y ya no choca. Se acepta que, mientras no lo
  haga, un PIN de uno en `/entrar` cuente como fallo del otro; el bloqueo se resuelve invitando de nuevo. No se
  muestra el nombre en `/entrar`.
- **Mensajes.** `login` responde 403 con `code`: `portal_device_unknown` ("No reconocemos este navegador…") o
  `portal_access_ended`. Cualquier otro 403 (como el de origen) ya no dice "pide un enlace nuevo".
- **Riesgo aceptado.** El enlace es ahora un secreto de larga vida: quien lo tenga puede gastar los 5 intentos y bloquear
  el acceso, pero no entra sin el PIN.

## Verificado

Pruebas de API (2090) y web (767), typecheck y lint; revisión de seguridad del diff sin hallazgos; recorrido con
`next dev` en Edge y Chromium (crear PIN en uno, abrir el mismo enlace en el otro, `/entrar` en ambos, navegador limpio,
5 PIN mal entre enlace y equipo, invitar de nuevo y revocar); migración con un acceso en el formato viejo.

# Portal del paciente: enlace personal y PIN

Aprobado el 2026-12-16. Sin construir.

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

## Por decidir en el plan

- Cómo sabe la página del enlace si debe crear el PIN o pedirlo, sin revelar de quién es.
- Cuántos equipos reconocidos se guardan y la conversión de `deviceHash`.
- Navegador compartido por dos pacientes: en `/entrar` el PIN de uno cuenta como fallo del otro y 5 lo bloquean.
- Probar el recorrido también con `pnpm dev`.

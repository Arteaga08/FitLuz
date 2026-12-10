# D1: contenido de las secciones

Fecha: 2026-12-08. Maqueta de referencia: `docs/design/mockups/` (`index.html` para la dueña, `paciente.html`
para el paciente). Se sirve con `python3 -m http.server 4321 --bind 127.0.0.1` desde `docs/design`.
Datos ficticios y sin marca. Estilo: `DESIGN.md`.

La maqueta fija contenido y comportamiento, no código: la app se construye desde cero.

## 1. Mapa

**Dueña.** Dock: Inicio · Pacientes · [+] · Agenda · Libreta · Biblioteca. Solo iconos, para que el "+" no se
mueva al cambiar de sección (ajuste del 2026-12-09); el nombre de la sección está en el encabezado. En el encabezado
va el botón de Cuenta. No hay sección Cobros.

**Paciente.** Dock: Hoy · Semana · Historial · Mi plan · Mi resumen. Solo iconos, como el de la dueña (ajuste del
2026-12-09). No tiene "+" y nunca ve el panel de la dueña.

El contenido de Biblioteca y de la lista de Pacientes no se revisó en este documento.

**El "+"** es igual en todas las secciones y abre un modal con: Nueva cita, Nuevo pendiente, Nuevo paciente
(al guardar abre su expediente en Datos) y Empezar entrenamiento (abre Rutinas de su libreta).

## 2. Reglas comunes

- Con un modal o pop up abierto, el fondo no se mueve.
- Los menús desplegables son componentes propios, nunca la lista del sistema. Abren hacia abajo y la flecha
  tiene margen respecto al borde.
- El calendario de "Elegir día" es propio.
- Cada estado se dice con texto o icono, nunca solo con color.

## 3. Inicio

De arriba abajo: fecha de hoy; citas de hoy (Confirmar, WhatsApp, Atendida + "¿Te pagó?", Ver expediente);
pendientes de hoy; planes por renovar; "Sin pagar", solo si hay.

## 4. Cobros

- Se registran desde la cita. Al marcarla atendida se pregunta "¿Te pagó?", con Sí por defecto.
- Son dos llamadas: estado a atendida y luego pago a pagada. Si falla la segunda, el error va junto a la acción:
  "La cita quedó atendida, pero no pudimos marcar el pago".
- El encabezado del expediente muestra "Debe $X" solo si hay saldo (`GET /patients/:id/balance`).
- No hay lista de cobros ni filtros de saldo.

## 5. Expediente

Modal con pestañas. Abre en Datos al crear al paciente y en Seguimiento en los demás casos. Se abre desde la
lista, desde la cita y después de crear al paciente. Cada pestaña lleva su acción principal dentro.

Encabezado: nombre, edad, objetivo, Activo/Inactivo, consentimiento, "Debe $X" si aplica y WhatsApp.

| Pestaña | Contenido |
|---|---|
| Datos | Datos básicos, etiquetas, datos clínicos, PDF del expediente; desactivar o borrar al final |
| Seguimiento | Último registro contra el anterior, gráfica por métrica, comparar dos fechas, historial, CSV y PDF |
| Planes | Plan activo (Editar, PDF, Compartir), borradores, anteriores, Duplicar y Aplicar plantilla |
| Libreta | Estado y vencimiento del acceso; registros por fecha con series, tipo, RER, progreso y comentarios |
| Citas y cobros | Estado, monto y Pagada/Pendiente de cada cita |
| Consentimiento | Estado, historial y Generar enlace |

**Medidas**, en este orden: Peso, Grasa corporal, Grasa visceral, IMC, Músculo (%), Metabolismo basal, Cintura,
Abdomen, Cadera. La comparación las muestra todas.

**Historial de medidas:** las medidas son filas y las fechas columnas, sin scroll horizontal. Cuatro fechas en
laptop y tres en celular, con "Anteriores" y "Recientes". La unidad va pequeña junto a cada número (IMC y grasa
visceral no llevan).

**Libreta:** "Invitar a la libreta" solo si no hay acceso; con acceso activo solo "Revocar acceso".

## 6. Agenda

- Arriba: Hoy, flechas y vista Día / Semana / Mes (Semana en laptop, Día en celular).
- Evento: color de su etiqueta y estado con texto o icono. Los días pasados no aceptan citas nuevas.
- Mes: hasta dos eventos por día y "N más"; en celular solo el número. Tocar un día abre la vista Día.
- Tocar un pendiente: Marcar hecho y Editar. Tocar un hueco: Nueva cita a esa hora.
- Tocar una cita abre su detalle. Solo aparecen los cambios que acepta la API (`utils/appointmentStatus.ts`):

| Estado | Botones |
|---|---|
| Por confirmar | Confirmar, Atendida\*, No asistió\*, Reagendar, Cancelar |
| Confirmada | Atendida\*, No asistió\*, Reagendar, Cancelar |
| Atendida | Volver a confirmada |
| Cancelada, No asistió | Volver a confirmada, Reagendar |

\* Solo si la cita ya empezó. Editar, WhatsApp y Ver expediente salen siempre.

## 7. Entrenar (dueña y paciente)

La pantalla de la sesión es la misma para ambos.

**Por ejercicio:** nombre grande, foto o ícono de categoría, lo que pide el plan, notas y una fila por serie con
Reps, kg, RER y ✓. RER es opcional (0 a 5), con ayuda al tocarlo: "Repeticiones que te quedaban".

**Valores previos:** reps y kg vienen llenos con la vez anterior (si no hay, con el plan), atenuados y con borde
punteado hasta guardar o editar. El RER anterior es solo una pista y no se guarda. No hay línea "Vez anterior".

**Tipos de serie:** Calentamiento (aproximación, se ve "Aprox."), Normal, Al fallo ("Fallo") y Drop. Se marcan en
la rutina, tanto en las de pacientes como en las de la dueña. Todas cuentan para terminar el ejercicio y el
entrenamiento.

**Agregar serie:** copia reps y kg de la última. Solo se puede quitar la serie extra. La dueña elige el tipo al
agregarla; el paciente agrega una serie Normal.

**Descanso:** arranca al marcar ✓, con el descanso de ese ejercicio, y se ajusta de 15 en 15 s. Dice su estado
("inicia con ✓", "Descansando", "Siguiente serie").

**Progreso por ejercicio**, calculado por el sistema:
- Entran las series Normal y Al fallo. Calentamiento y Drop no: cuentan para terminar y para los totales, pero no
  para "Progresaste / Bajaste".
- Cada una se compara con la del mismo número de la vez anterior: manda el peso, luego las reps y al final el RER.
- Progresaste: alguna sube y ninguna baja. Bajaste: alguna baja y ninguna sube. Igual: todo lo demás.
- Sin vez anterior no hay resultado. Una serie extra no cambia el resultado.

**Pop up "¡Set terminado!"** (centrado, al completar todas las series del ejercicio): resultado, tabla Serie /
Antes / Hoy / Cambio (Subió, Igual, Bajó, Extra) y Continuar. El descanso sigue contando. En la tarjeta queda el
resultado con "Ver detalle".

**Pop up "Entrenamiento terminado"** (al continuar después del último ejercicio): hora en que empezó, hora en que
terminó, duración, series, peso total movido, diferencia contra la vez anterior y ejercicios con progreso. Las horas
las pone el sistema con el primer y el último ✓, y la duración es la diferencia; nadie las escribe ni las corrige. Series y peso suman todos los tipos. Queda
accesible con "Ver resumen del entrenamiento". La duración va del primer ✓ al último.

**Semana:** los siete días con fecha completa, con "Descanso" donde no toca, y "Elegir día".

**Historial:** rango o día con fecha completa, "Elegir día", y cada entrenamiento desplegable con su rutina, hora de
inicio y fin y duración ("Empuje · 17:05 a 17:57 · 52 min"), series y progreso. El calendario solo permite días que la API entrega (paciente: 30; dueña: hasta 92 por consulta).

**Estados vacíos:** "Aún no tienes rutina" y "Hoy toca descanso".

## 8. Solo del paciente

- **Hoy:** la sesión del día con selector para elegir otra de la semana. Muestra los comentarios de la dueña.
- **Mandar video por WhatsApp:** va en el pop up "¡Set terminado!", con texto prellenado con el ejercicio y la
  fecha. El video lo adjunta el paciente en WhatsApp; el sistema no lo recibe ni lo guarda.
- **Mi plan:** Dieta y Rutina, solo lectura, y Descargar PDF.
- **Mi resumen:** nombre y objetivo; próxima y última consulta; las nueve medidas (último valor y cambio desde el
  primero); entrenamientos de los últimos 30 días, ejercicios con progreso y peso total movido.

El acceso del paciente es una prueba con 3 a 5 usuarios: se mantiene simple.

## 9. Libreta de la dueña

- Encabezado "Tu libreta", sin subtítulo. Pestañas Rutinas · Semana · Historial (a la derecha del título; en
  celular, arriba).
- **Rutinas** es la entrada: todas sus rutinas, cada una con Comenzar y Editar, "Toca hoy" donde aplique y
  "Agregar rutina".
- **Varias rutinas el mismo día:** un día puede tener más de una rutina (por ejemplo, Pierna a las 11 y Brazo a
  las 17). Cada una muestra "Toca hoy" y se comienza por separado. En Semana el día las lista juntas ("Pierna ·
  Brazo"), y en "Agregar" dice "hoy tocan Pierna y Brazo". Las rutinas no llevan hora.
- **Editor:** nombre; los siete días; ejercicios; en cada uno, descanso (arriba, a lo ancho) y series con tipo,
  reps y kg. "Agregar serie" y "Agregar ejercicio" ocupan todo el ancho en tono de marca suave; "Agregar
  ejercicio" además lleva borde de marca.
- La sesión no tiene comentarios ni video.
- **Ejercicio extra en la sesión:** al final de la rutina en curso, después del último ejercicio, va "Agregar
  ejercicio" a todo el ancho (mismo estilo que en el editor). Abre "¿Qué ejercicio agregas?" con los ejercicios de
  la Biblioteca que no estén ya en la sesión y el aviso "Solo se suma a este entrenamiento; tu rutina no cambia".
  El ejercicio entra con tres series Normal vacías y 60 s de descanso, con "Extra de hoy" en lugar del plan; se le
  pueden agregar series como a cualquier otro. Cuenta para terminar el entrenamiento, para series y para peso total,
  pero no tiene vez anterior: su pop up dice "Es tu primer registro de este ejercicio" y no entra en "Contra tu vez
  anterior" ni cambia el resultado de los demás.

## 10. Cuenta y Ajustes

**Cuenta** (panel): nombre del consultorio y correo, solo lectura; "Verificación en dos pasos: activada";
Ajustes; "Para cambiar tu contraseña, escríbele a soporte"; Salir.

**Ajustes:**
- Tu nombre, nombre del consultorio, cuota, logo.
- Color: se elige de una lista de muestras con contraste revisado. Solo cambia el color de marca.
- Mensaje de WhatsApp: "Hola {nombre}," va fijo y no se puede borrar; la dueña escribe el resto. `{fecha}` y
  `{hora}` siguen funcionando como hoy.
- Etiquetas, Telegram (hora del resumen diario y anticipación del aviso) y aviso de privacidad.

## 11. Cambios de backend

Orden: B10c, B11, B12. Ya están en `docs/MILESTONES.md`, antes de F0.

### B10c: RER, series de aproximación, serie extra y progreso

- **Plan y plantilla** (`planShapes.ts`): el ejercicio pasa de `sets` (número) + `reps` + `load` a una lista de
  series `{ type: 'warmup' | 'working' | 'failure' | 'drop', reps, load }`. `rest` pasa a segundos enteros para
  el descanso automático. Afecta validadores, PDF de rutina y los datos ya capturados, que hay que convertir.
- **`WorkoutLog`** (blob cifrado `clinical`): cada serie gana `rir` (opcional, 0 a 5; en pantalla dice "RER") y
  `type`. El registro gana la hora del primer y del último ✓. Se conservan el `id` por serie y el control de
  versión.
- **Serie extra:** es una serie más del registro que no está en el plan; el máximo actual por ejercicio no cambia.
- **Progreso y totales:** se calculan al leer, en un servicio compartido por `/portal`, `/patients` y `/me`. No
  se guardan.
- **Medida nueva** `abdomenCm`, fija como cintura y cadera (también en CSV y PDF).
- **Mensaje de WhatsApp:** el validador de ajustes rechaza una plantilla no vacía sin `{nombre}` al inicio.

### B11: libreta privada de la dueña

- Rutinas propias (varias), ligadas a su usuario: nombre, días de la semana y ejercicios con la forma de B10c.
  Varias rutinas pueden compartir el mismo día; cada sesión se registra por separado.
- Colección `OwnerWorkoutLog` ligada a su usuario, cifrado `clinical`, control de versión e `id` por serie.
- Rutas bajo `/me`, detrás de `protect`. Sin PIN y sin vencimiento.
- No se mezcla con pacientes ni consentimientos. Pruebas de aislamiento: nada de esto sale por `/portal` ni por
  `/patients`.
- El registro de una sesión acepta ejercicios que no están en la rutina (ejercicio extra), marcados como extra;
  la rutina guardada no cambia. Un ejercicio extra no entra en la diferencia contra la vez anterior.
- Reemplaza la idea anterior de marcar una plantilla como "mi rutina" en Settings.

### B12: Mi plan y Mi resumen del paciente

- Rutas de solo lectura en `/portal`, detrás de `portalProtect`: plan activo (dieta y rutina), su PDF, próxima
  cita no cancelada, última consulta, medidas y estadísticas de entrenamiento.
- Solo datos del propio paciente. Nunca notas clínicas, cobros ni nada de la dueña.
- Las reglas actuales de acceso, consentimiento y vencimiento no cambian.
- Pruebas de aislamiento entre pacientes y de que no se filtran campos de más.

## 12. Fuera de alcance

Plan que cambia semana a semana; ver o guardar videos dentro del panel (segunda etapa); cambiar la contraseña
desde la app; paletas completas por cliente.

## 13. Decisiones cerradas

1. **Tipos y progreso.** Todos los tipos cuentan para terminar el ejercicio y el entrenamiento, y para series y
   peso total. Calentamiento y Drop no entran en la comparación de progreso (Progresaste / Igual / Bajaste).
2. **Varias rutinas el mismo día.** La dueña puede asignar más de una rutina al mismo día (por ejemplo, una
   sesión a las 11 y otra a las 17). Ver la sección 9. Aplica solo a la libreta de la dueña; el paciente sigue con
   una sesión por día de su plan.

No quedan puntos abiertos en D1.

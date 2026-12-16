# Auditoría de optimización (2026-12-15)

Sin cambios de código. Build de producción en una copia, API local y Mongo local, datos inventados (61 pacientes,
300 citas, 40 mediciones, 1 paciente con plan). Edge simulando celular: 150 ms de latencia, 1.6 Mbit/s, CPU ×4.
Primera visita, sin caché.

## Resumen
Las 14 pantallas medidas terminan de cargar en **2.7–2.8 s**. El reparto es parecido en todas:

| Tramo | Termina en |
|---|---|
| HTML | 0.2 s |
| Primer dibujo (esqueleto) | 0.7 s |
| JavaScript listo, empiezan las peticiones | 1.8–2.3 s |
| Última respuesta | 2.7–2.8 s |

El tiempo se va en bajar y ejecutar JavaScript y en peticiones en cadena. Ninguna respuesta es pesada (máximo 10 KB,
ya comprimida), las fuentes y el CSS son ~80 KB, y casi todas las consultas usan índice.

## Hallazgos, por beneficio estimado

| # | Hallazgo | Evidencia | Arreglo | Esfuerzo |
|---|---|---|---|---|
| 1 | Los íconos pesan de más: cada ícono de Phosphor trae sus 6 grosores y se usan `bold` y `fill` (63 íconos) | `@phosphor-icons/react` = 116 KB de 274 KB sin comprimir en lo propio de `/mi-libreta`; 124 de 331 KB en `/inicio` | Componente propio con solo los grosores usados | Medio |
| 2 | El panel baja diálogos que aún no se abren (editor de plan, formulario de paciente, agenda) | `/inicio` baja 102 KB comprimidos además de los 154 comunes; no hay `dynamic()` ni `lazy()` | Cargar los diálogos al abrirlos; en el paciente, también el grabador | Medio |
| 3 | La libreta del paciente hace 3 peticiones en fila: `me`, `week`, `workout-logs` | 1.98 → 2.17 → 2.33 s | Pedir `week` junto con `me`, o un solo `/portal/today` | Chico a medio |
| 4 | Cada petición del paciente repite las mismas comprobaciones de acceso | 21 consultas para "Hoy"; el aviso de privacidad se lee 6 veces | Leer una vez por petición; consultar en paralelo | Chico. Toca seguridad: con pruebas |
| 5 | `/pacientes` pide dos veces la misma lista | Dos `GET /patients?status=active&page=1&limit=20` | Reusar la respuesta para el conteo (`usePatientList.ts`) | Chico |

Los beneficios no están medidos: se confirman repitiendo esta medición después de cada arreglo. El 3 debería ahorrar
unos 0.2–0.3 s en celular.

## Lo que está bien
- Índices: solo `exercises` (36 documentos) y un agregado de `plans` en Inicio recorren la colección. Revisar el de
  `plans` cuando haya volumen.
- Respuestas comprimidas y paginadas.
- ~430 KB sin comprimir de lo común son Next y React; no hay nada propio ahí que recortar salvo los textos (36 KB).

## No medido
- **Atlas.** Con la base remota cada consulta en fila suma latencia; sube la importancia de los hallazgos 3 y 4.
- Fotos de ejercicios y logo en Cloudinary (en local no hay imágenes reales).
- Cambios de pantalla sin recargar, listas con años de datos y iPhone.
- El modo desarrollo (`pnpm dev`) es más lento por sí mismo: 1,014 KB de JavaScript y compila al pedir la página.

## Después de P1a-1 (2026-12-15): hallazgos 1 y 5
Mismo método, antes (`main`) y después (`feat/p1a-icons`), 3 pasadas por pantalla; el tiempo es la mediana.

| Pantalla | JS comprimido (KB) | Íconos sin comprimir (KB) | Termina de cargar (s) | `GET /patients` |
|---|---|---|---|---|
| `/inicio` | 261.8 → 232.4 | 127.5 → 21.0 | 2.81 → 2.67 | — |
| `/pacientes` | 261.0 → 231.7 | 127.5 → 21.0 | 2.81 → 2.55 | 2 → 1 |
| Expediente (5 vistas) | 261.0 → 231.7 | 127.5 → 21.0 | 2.83–2.85 → 2.74–2.75 | 2 → 1 |
| `/agenda` | 262.2 → 232.8 | 127.5 → 21.0 | 2.80 → 2.66 | — |
| `/libreta` | 287.5 → 250.3 | 164.9 → 28.0 | 2.72 → 2.67 | — |
| `/biblioteca` | 269.2 → 238.6 | 132.8 → 21.9 | 2.84 → 2.73 | — |
| `/mi-libreta` (5 pantallas) | 247.1 → 220.0 | 119.8 → 20.4 | 2.73–2.75 → 2.59–2.64 | — |

- Cada pantalla baja 27–37 KB comprimidos de JavaScript (~11 %) y carga 0.05–0.26 s antes (lo común, ~0.12 s).
- Los SVG dibujados son idénticos en las 14 pantallas y en el grabador.
- Un solo archivo (o un índice) con todos los íconos no sirve: el bundler carga los 70 en todas las pantallas
  (30 KB). Por eso cada ícono se importa desde `components/icons/glyphs/`.
- Ícono o grosor nuevo: agregarlo en `apps/web/scripts/generate-icons.mjs` y correr `pnpm --filter @app/web icons`.

## Después de P1a-2 (2026-12-15): hallazgo 2
Mismo método, antes (`main`) y después (`feat/p1a-lazy-dialogs`), 3 pasadas, mediana. Los diálogos ahora se bajan 2 s
después de `load`, así que "termina de cargar" incluye esa descarga y deja de servir para comparar. Se compara hasta la
última respuesta de la API ("pantalla lista").

| Pantalla | JS antes de estar lista (KB comprimidos) | JS en segundo plano (KB) | Pantalla lista (s) |
|---|---|---|---|
| `/inicio` | 232.4 → 186.8 | 55.2 | 2.42 → 2.15 |
| `/pacientes` | 231.7 → 184.9 | 55.2 | 2.38 → 2.13 |
| `/agenda` | 232.8 → 186.0 | 55.2 | 2.38 → 2.27 |
| `/libreta` | 250.3 → 211.1 | 55.2 | 2.45 → 2.29 |
| `/biblioteca` | 238.6 → 205.3 | 55.2 | 2.45 → 2.29 |
| Expediente por enlace directo (4 vistas) | 231.7 → 211.3 | 28.8–41.1 | 2.53–2.75 → 2.45–2.65 |
| `/mi-libreta` (5 pantallas) | 173–212 → 173–211 | 12–45 | sin cambio (±0.02) |

- En total el panel baja ~10 KB más que antes (partir el código cuesta algo), pero ya no antes de poder usar la pantalla.
- Cada diálogo, en celular lento, contra `main`: la caja se abre igual de rápido, no se cierra ni reabre, y el foco queda
  en el mismo sitio. Tocando después de la descarga en segundo plano no hay diferencia. Tocando antes, el contenido
  muestra un esqueleto y llega 0.18–0.25 s más tarde, una sola vez.
- Sin señal: "No pudimos abrir esto" con reintento (probado en nueva cita, paciente nuevo, Ajustes, expediente y grabador).
- El reproductor se probó con un video simulado (no hay almacenamiento local). No probado en iPhone.
- En `/mi-libreta` el grabador y el reproductor pesan muy poco. Bajar más pediría diferir toda la sesión de
  entrenamiento (~30 KB sin comprimir): no se hizo.

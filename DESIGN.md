---
name: Ultravioleta
description: Índigo profundo, capas por tono, esquinas amplias y un color de marca intercambiable.
colors:
  brand: "oklch(74% 0.155 298)"
  on-brand: "oklch(16% 0.012 260)"
  paper: "oklch(15% 0.035 285)"
  surface: "oklch(20.5% 0.05 285)"
  raised: "oklch(26.5% 0.062 285)"
  border: "oklch(37% 0.07 285)"
  field-border: "oklch(54.65% 0.0415 288.5)"
  ink: "oklch(96% 0.012 290)"
  muted: "oklch(76% 0.045 290)"
  chrome: "oklch(11% 0.03 285)"
  chrome-ink: "oklch(96% 0.012 290)"
  success: "oklch(82% 0.11 220)"
  warning: "oklch(87% 0.14 90)"
  error: "oklch(73% 0.166 20)"
  pending: "oklch(76% 0.03 260)"
typography:
  display:
    fontFamily: "Sora, sans-serif"
    fontSize: "3rem"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Sora, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.1
  title:
    fontFamily: "Sora, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.15
  body:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: "14px"
  field: "20px"
  panel: "20px"
  check: "5px"
  phone-frame: "28px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.control}"
    height: "44px"
    padding: "0 18px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    rounded: "{rounded.control}"
    height: "44px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    height: "44px"
    padding: "0 12px"
---

# Design System: Ultravioleta

Los valores listos para CSS están en `docs/design/tokens.css`. Referencia visual: https://claude.ai/artifact/JQv282UruCSeUgBZ51SNAe (tablero "Ultravioleta"). La dueña confirmó Ultravioleta como tema por defecto; en Ajustes (F6) podrá elegir Carmín, Tiza o Pulso. El tablero conserva todas las rutas.

## 1. Overview

**Creative North Star: "Consulta al anochecer"**

Un fondo índigo casi negro que no deslumbra, ni en la laptop de noche ni en el gimnasio. Los paneles se separan por tono, sin bordes, con esquinas amplias. La energía la ponen el violeta y Sora; la precisión, DM Sans con cifras tabulares.

Rechaza el verde, el dorado, el blanco con turquesa de hospital y la plantilla SaaS genérica.

**Key Characteristics:**
- Un solo tema, oscuro. No hay modo claro.
- Un solo color intercambiable por cliente.
- Plano: la profundidad se marca con tono.

## 2. Colors

Neutros teñidos hacia el índigo y un acento.

### Primary
- **Violeta** (`brand`): acción primaria, selección actual, interruptores activos. Es el único color que cambia por cliente (`Settings.color`).

### Neutral
- **Fondo** (`paper`): la app. **Superficie** (`surface`): paneles, campos, menús. **Elevada** (`raised`): hover, campos deshabilitados, cabeceras de tabla, pastilla de navegación.
- **Borde** (`border`): divisores y botón secundario. **Borde de campo** (`field-border`): controles de formulario, 3:1 o más sobre fondo y superficie.
- **Tinta** (`ink`, 13.8:1 o más) y **Secundario** (`muted`, 7.1:1 o más), medidos sobre fondo, superficie y elevada.
- **Noche** (`chrome` + `chrome-ink`): marco de la libreta.

### Estados
- Éxito (`success`, cian, no verde), aviso (`warning`, ámbar), error (`error`, coral), pendiente (`pending`, gris azulado).
- Citas: cancelada y no asistió en `error` (borde y fondo tenue); por confirmar con borde `warning` y texto en tinta.

### Named Rules
**La regla del único color.** Solo `brand` cambia. Se derivan de él, mezclando en OKLab: `brand-strong` (55 % marca + tinta) para enlaces, texto de color y aro de foco; `brand-hover` (88 % marca + blanco o negro); `brand-soft` (16 % marca + superficie).

**La regla del texto sobre marca.** `on-brand` se calcula por contraste entre claro `oklch(98.5% 0.003 260)` y oscuro `oklch(16% 0.012 260)`. Con texto oscuro el hover aclara; con texto claro, oscurece. Nunca se fija a mano.

**La regla del color con palabra.** Ningún estado se distingue solo por color.

## 3. Typography

**Display Font:** Sora (600, 700). **Body Font:** DM Sans (400, 500, 600, 700). Ambas SIL OFL, cargadas con `next/font`.

### Hierarchy
- **Display** (3rem): nombre de la pantalla de entrada o del ejercicio en la libreta.
- **Headline** (1.875rem): título de página.
- **Title** (1.5rem): título de sección y cifras destacadas.
- **Subtitle** (DM Sans 600, 1.125rem): bloques dentro de una sección.
- **Body** (0.9375rem, máximo 70 caracteres por línea).
- **Label** (0.8125rem) en mayúscula inicial, nunca todo en mayúsculas.

### Named Rules
**La regla de Sora.** Solo títulos y cifras destacadas de 20 px o más. Nunca en botones, etiquetas, tablas ni formularios.

**La regla de las cifras.** Todo dato numérico usa `font-variant-numeric: tabular-nums`.

## 4. Elevation

Plano por defecto. Los paneles se separan solo por tono, sin borde ni sombra. La sombra se reserva para lo que flota: menús (`0 4px 12px`), diálogos (`0 8px 24px`) y la pastilla de navegación.

## 5. Components

Iconos: Phosphor (peso bold en controles).

### Buttons
Altura 44 px, radio 14 px, DM Sans 600 14 px. Variantes: primario, secundario (borde `border`), fantasma y peligro (solo contorno `error`).
- **Hover** (solo con puntero fino): primario a `brand-hover`; los demás a `raised` o tinte de error.
- **Focus-visible:** aro de 2.5 px `brand-strong`, separado 2 px.
- **Active:** `scale(0.97)`.
- **Disabled:** opacidad 0.45 y `cursor: not-allowed`.
- **Loading:** icono giratorio y gerundio ("Guardando"), `aria-busy`, sin doble envío.

### Inputs
Altura 44 px, radio 20 px, borde 1.5 px `field-border`, etiqueta siempre visible arriba. Placeholder en `muted`.
- **Hover:** borde `muted`. **Focus:** aro `brand-strong`. **Disabled:** fondo `raised`.
- **Error:** borde `error` y mensaje debajo, con icono y en lenguaje normal ("Ese correo no parece válido"), `aria-invalid` y `aria-describedby`.

### Switches y casillas
Pista 42 × 24 px y casilla 22 px dentro de un área de 44 px; activos en `brand`, con la perilla o la palomita en `on-brand`.

### Motion
150 ms para estados, 250 ms entradas, 200 ms salidas, curva `cubic-bezier(0.23, 1, 0.32, 1)`. Solo `transform`, `opacity` y color. Con movimiento reducido no hay desplazamientos.

### Navigation
Pastilla flotante abajo, en escritorio y celular (shell B, "Dock compacto"). Su detalle y el contenido de cada sección están en `docs/superpowers/specs/2026-12-08-d1-section-content-design.md`.

### Logotipo
Provisional: `docs/design/logo-placeholder.svg`, genérico y en el color del texto. Cada clienta pone el suyo; el código no lleva nombre ni marca.

## 6. Do's and Don'ts

### Do:
- **Do** usar solo tokens; ningún color suelto en componentes.
- **Do** declarar `cursor: pointer` en todo lo clicable, en la capa base.
- **Do** probar cada pantalla con un color oscuro (azul o carmín) además del violeta.

### Don't:
- **Don't** usar verde ni dorado como marca por defecto.
- **Don't** caer en el blanco con turquesa ni en la plantilla SaaS genérica.
- **Don't** usar franjas laterales de color, texto con degradado ni tarjetas anidadas.
- **Don't** escribir el nombre de la marca en el código.

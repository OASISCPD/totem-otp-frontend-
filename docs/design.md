# DESIGN.md - Sistema Visual del Totem

## 1. Purpose
Este documento define como debe verse y comportarse el frontend del totem.
Objetivo: asegurar consistencia visual, legibilidad en pantalla tactil y velocidad de ejecucion en entregas.

Este archivo es una guia de implementacion, no una coleccion de ideas.

---

## 2. Scope
Incluye:
- Tema dark/light
- Tipografia y jerarquia
- Componentes touch-first
- Layout kiosk (1080x1920)
- Motion, loaders, modales y estados
- Sistema de impresion
- Reglas para assets de marketing

No incluye:
- Lógica de negocio
- Contratos de API
- Reglas de backend

---

## 3. Source of Truth (CSS Load Order)
Definido en [index.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/index.css):

1. `base/foundation.css`
2. `theme/design-system-theme.css`
3. `components/animations.css`
4. `theme/overrides.css`
5. `domains/system-overrides-*.css`
6. `domains/home-typography.css`
7. `domains/home-toggle.css`
8. `domains/typography-system.css`
9. `print/ticket-print.css`
10. `components/tailwind-components.css`

Regla: `domains/*` y `theme/overrides.css` son overrides deliberados sobre primitivas.

---

## 4. Design Principles
1. Touch first: todo control debe tener area comoda de tap.
2. Alta legibilidad: contraste fuerte, copy corto, jerarquia clara.
3. Consistencia de feedback: mismo lenguaje de presion, carga y exito/error.
4. Token first: usar variables semanticas antes que valores hardcodeados.
5. Motion util: animar para guiar, no para decorar.

---

## 5. Foundations
Definidas en [foundation.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/base/foundation.css).

### Typography
- `--font-body` (Gotham Bold)
- `--font-display`
- `--font-campaign` (Bison Bold)

### Brand Colors
- `--brand-red-core: #a40000`
- `--brand-red-bright: #cf2020`
- `--brand-green-core: #10b981`

### Structural Scale
- `--touch-target: 80px`
- `--header-height: 80px`
- `--ds-radius-card: 2rem`
- `--ds-radius-panel: 2.5rem`
- `--ds-radius-button: 1.6rem`

### Kiosk Layout
`.kiosk-container`:
- Device real: `width:100%`, `height:100%`
- Desktop preview: simulacion fisica `1080x1920` escalada

---

## 6. Theme System (Semantic Tokens)
Tokens semanticos en [system-overrides-core.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/domains/system-overrides-core.css):
- `--ds-surface-*`
- `--ds-border-*`
- `--ds-text-*`
- `--ds-shadow-*`
- `--ds-cta-*`
- `--ds-overlay-*`

Reglas:
- Usar `--ds-*` para UI.
- No hardcodear colores salvo branding explicito.
- Dark y Light deben mantener contraste funcional equivalente.

---

## 7. Typography Rules
Archivos:
- [typography-system.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/domains/typography-system.css)
- [home-typography.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/domains/home-typography.css)

Reglas editoriales:
- Copy principal: frase corta y directa.
- Evitar ALL CAPS salvo labels de sistema/kickers definidos.
- Priorizar nombres propios y DNI con legibilidad inmediata.

---

## 8. Component System
Base en:
- [design-system-theme.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/theme/design-system-theme.css)
- [tailwind-components.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/components/tailwind-components.css)

### Primitives
- `.kiosk-page`
- `.kiosk-card`
- `.kiosk-header-text`
- `.kiosk-subtext`
- `btn-*`, `kiosk-btn-*`

### Key Composites
- Home: hero, scan zone, action group, guide
- Raffle/Check-in: card de seleccion + historial
- Confirmation: info cards + prize options + CTA
- Success: printer shell + ticket preview + acciones finales
- Modals: error/help/manual entry (TOS segun configuracion de flujo)

---

## 9. Touch Interaction Standard
Definido en [system-overrides-pressable.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/domains/system-overrides-pressable.css).

Convencion:
- Base: `.kiosk-pressable`
- Feedback: leve translate/scale + consistencia visual
- `data-cooldown="true"` para evitar taps dobles accidentales

Do:
- Hacer presionable toda superficie que parezca boton/card activa.

Don't:
- Mezclar distintos estilos de feedback para acciones similares.

---

## 10. Motion Guidelines
Base en [animations.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/components/animations.css).

Animaciones permitidas:
- scan line / laser
- progress/loaders
- printer eject
- transiciones de tema y entrada/salida de vistas

Reglas:
- Duraciones cortas y coherentes.
- Evitar parpadeos o saltos de sombra/borde.
- Si una animacion no aporta comprension del estado, remover.

---

## 11. Process States & Loaders
Definidos en:
- [system-overrides-loaders.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/domains/system-overrides-loaders.css)
- `system-overrides-core.css`

Patron:
- icon + estado + progresion
- variantes compact/normal/large
- color y contraste alineados al tema activo

---

## 12. Modals
Base en [system-overrides-modals-transition.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/domains/system-overrides-modals-transition.css).

Requisitos:
- Overlay consistente
- Cierre claro (outside/ESC segun tipo)
- Contraste AA minimo en acciones
- Sin efectos decorativos que compitan con el contenido

---

## 13. Print System
Definido en [ticket-print.css](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/src/styles/print/ticket-print.css).

Incluye:
- layout printable
- exclusiones de elementos de UI en print
- safe areas y paginacion
- bloques de ticket (logo, QR, campos, divisores)

---

## 14. Marketing Assets
Spec en [banner-asset-specs.md](c:/Users/nicolas.loto/Documents/Sistema-Terminal-Autoservicio/frontend/docs/banner-asset-specs.md):
- master: `1000x400`
- retina: `2000x800`
- ratio: `5:2`
- safe area: `904x304`

Regla: hero home y banners deben respetar mismo ratio visual.

---

## 15. QA Checklist (Release Gate)
1. `npm run lint` sin warnings relevantes
2. `npm run build` OK
3. contraste dark/light validado
4. feedback tactil consistente en botones y cards
5. modales sin regresion de apertura/cierre
6. impresion validada (logo, QR, campos, corte)
7. sin mojibake/codificacion rota

---

## 16. Change Policy
1. No duplicar overrides en multiples archivos.
2. Nuevo componente: definir token -> primitive -> variant.
3. Cualquier cambio visual mayor debe incluir:
- captura dark/light
- nota de impacto UX
- validacion de flujo principal (scan -> seleccion -> confirmacion -> success/print)
4. Si una regla entra en conflicto con este documento, actualizar este documento primero.


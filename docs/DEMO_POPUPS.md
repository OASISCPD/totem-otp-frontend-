# Demo popups (tótem)

Catálogo de mensajes y modales del tótem en **HTML estático** (no forma parte del bundle React).

## Archivo

- `frontend/public/demo-popups.html`

## Uso

- Abrir con doble clic (`file://`) o copiar el archivo para compartirlo.
- Con dev server: `http://localhost:5173/demo-popups.html`
- En build/deploy: queda en la raíz del sitio como `/demo-popups.html`

## Uso

1. Elegí el **paso del flujo** (Campañas, Confirmación, Escaneo, etc.).
2. Filtrá por **grupo** (Segmentación, Frecuencia, Horario, …) o buscá por texto.
3. Cada **caso** muestra: cuándo entra el usuario, qué validación del back dispara el mensaje, pantalla del tótem y vista previa (tarjeta bloqueada, confirmación, modal).

## Mantenimiento

Los casos viven en el array `CASES` dentro de `demo-popups.html`. Si cambiás textos en `campaignValidateV2.service.ts` o en `prizeErrorMessage.ts`, actualizá el caso correspondiente ahí.
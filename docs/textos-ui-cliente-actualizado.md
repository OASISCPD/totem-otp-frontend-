# Textos de UI visibles para el cliente (totem)

Inventario **solo frontend**: copy fijo, plantillas y fallbacks que el participante ve en pantalla.  
Para editar, usá la ruta de **Archivo** indicada en cada bloque.

> **Textos que vienen del servidor y se muestran tal cual** (sin listar backend):  
>
> - `razones_bloqueo[]` y `mensaje_usuario` en confirmación / campañas → ver [prizeErrorMessage.ts](../src/utils/prizeErrorMessage.ts) y [ConfirmationUnavailableDetail.tsx](../src/screens/ConfirmationUnavailableDetail.tsx).  
> - `data.message` o `payload.error` en canjes → el front muestra el string del JSON si existe; abajo están los **fallbacks** cuando no viene texto.

---

## 1. Inicio (Home)

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `Bienvenido a {marca}` / `Acercá tu DNI al lector para comenzar` | Sin escaneo | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `IDENTIDAD VERIFICADA` | DNI ok (VIP cargado o consultando VIP) | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `Cliente` / `Hola, {nombre}` / `DNI {dni}` | Card gris cliente | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `Consultando Club VIP…` | VIP balance pendiente | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `Puntos disponibles` / `Este período` (labels skeleton) | Mismo estado | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `Hola, {nombre}` / `DNI · Socio Club VIP` / puntos | Socio VIP | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `Hacete socio tocando el botón` (+ flechas) | No socio VIP | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| `Al participar, aceptás los términos y condiciones` | Footer home | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |

### Botones de acción (home)

| Título / subtítulo                                                                                                                    | Cuándo        | Archivo                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------- |
| **CLUB VIP** — `Cargando...`                                                                                                          | Fetch VIP     | [vipActionCopy.ts](../src/screens/home/vipActionCopy.ts)       |
| **CLUB VIP** — `Escaneá tu DNI para conocer tu estado`                                                                                | Sin DNI       | idem                                                           |
| **MI CLUB VIP** — `Consultá tus puntos y categoría`                                                                                   | Socio         | idem                                                           |
| **CLUB VIP** — `Creá tu cuenta y empezá a sumar puntos`                                                                               | No socio      | idem                                                           |
| **SORTEOS Y PROMOCIONES** — `Sumate a los sorteos o promociones vigentes` / `Escaneá tu DNI para ver los sorteos o promociones`       | Según estado  | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| **CAMPAÑAS** — `Ver para tu DNI` / `Escaneá tu DNI y aceptá términos`                                                                 | Según estado  | [HomeScreenParts.tsx](../src/screens/home/HomeScreenParts.tsx) |
| Sorteos (copy alternativo): `Ver sorteos o promociones vigentes`, `Aceptá los términos…`, `Escaneá tu DNI para ver los sorteos o promociones disponibles` | Lista sorteos | [vipActionCopy.ts](../src/screens/home/vipActionCopy.ts)       |

---

## 2. Escaneo e identidad

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `Escaneá para continuar` / `Escaneá tu DNI o un QR de promoción para continuar.` | Popup sin escaneo | [ScanRequiredToast.tsx](../src/components/ScanRequiredToast.tsx) |
| `No pudimos leer el código escaneado. Volvé a escanear el QR o el DNI de la promoción.` | QR/DNI inválido o UNKNOWN | [scanCode.ts](../src/utils/scanCode.ts) |
| Etiquetas reconocimiento (modal/debug): DNI, QR web, QR local, QR de ticket, Código no reconocido | Clasificación | [scanCode.ts](../src/utils/scanCode.ts) |
| `Esperando DNI…` / `Lectura de documento en curso` | QR web/local esperando DNI en confirmación | [ConfirmationScreen.tsx](../src/screens/ConfirmationScreen.tsx) |
| `Escanear documento…!!` | Check-in ticket esperando DNI | [QrTicketCheckInScreen.tsx](../src/screens/QrTicketCheckInScreen.tsx) |

### Entrada manual de DNI (si está habilitada)

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `El DNI debe tener 7 u 8 dígitos` | Validación local | [ManualDniModal.tsx](../src/components/ManualDniModal.tsx) |
| `DNI no encontrado. Verifique e intente nuevamente.` | POST manual sin cliente | [ManualDniModal.tsx](../src/components/ManualDniModal.tsx) |

### Términos

| Texto | Archivo |
|-------|---------|
| Título: `Términos y Condiciones de Uso de Datos Personales` + cuerpo legal | [termsContent.ts](../src/constants/termsContent.ts) |
| Botones aceptar/rechazar del modal | [TermsModal.tsx](../src/components/TermsModal.tsx) |

---

## 3. Modal de error global (`ErrorModal`)

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| Si el mensaje parece genérico de sistema → `No pudimos completar esta acción. Intenta nuevamente.` | Filtro UI | [ErrorModal.tsx](../src/components/ErrorModal.tsx) |
| `Intentar nuevamente` / `Volver al menú principal` | Botones | [ErrorModal.tsx](../src/components/ErrorModal.tsx) |

### Mensajes que alimentan ese modal (`useKioskController` + `useClientApi`)

| Texto (fijo en front) | Caso | Archivo |
|------------------------|------|---------|
| `Debes ser mayor de 18 años para participar.` | Menor de edad | [useKioskController.ts](../src/hooks/useKioskController.ts) |
| `No se pudo leer el DNI del código escaneado` | Parse DNI fallido | idem |
| `No pudimos consultar tu DNI. Por favor, intentá nuevamente.` | Flujo DNI | idem |
| `Para continuar, escaneá tu DNI.` | Acción sin DNI | idem |
| `El DNI ingresado no es válido.` | Manual | idem |
| `Primero debes escanear un DNI válido para ingresar al Club VIP.` | VIP sin DNI | idem |
| `Primero debes escanear un DNI válido.` | Check-in / flujos | idem |
| `Error de conexión al confirmar participación` | Red sorteo | idem |
| `Error de conexión al confirmar check-in.` | Red check-in | idem |
| `No se pudo mantener conectada la impresora.` | Gen2 | idem |
| `No pudimos consultar el QR web. Intentá nuevamente.` | Fallback QR web | idem |
| `No se encontraron datos para el DNI proporcionado` | Cliente 404 (estricto) | [useClientApi.ts](../src/hooks/useClientApi.ts) |
| `Error al obtener cliente` / `Error de conexión con el servidor` | Cliente | idem |
| `Voucher no encontrado` / `Error al obtener voucher` | Voucher QR | idem |

**QR web (validación en front, antes de confirmación)** — [campaignQrWebApi.ts](../src/services/campaignQrWebApi.ts):

- `Este código QR no existe o es incorrecto.`
- `Este QR ya fue canjeado.`
- `Este QR está fuera del plazo de reclamo.`
- `Este QR está vencido.`
- `No se pudo resolver la campaña o el premio de este QR.`
- `No se pudo consultar el QR web.` (+ a veces `body.message` del servidor)

**Canje / conversión — fallback si no hay** `message` **del servidor** — [useKioskController.ts](../src/hooks/useKioskController.ts):

| Fallback | Contexto |
|----------|----------|
| `Usted ya participó en esta promoción hoy.` | POST conversion 409 |
| `Premio no disponible o no encontrado.` | 404 |
| `Error en los datos enviados.` | 400 |
| `Error inesperado al procesar la promoción` | Otros HTTP / ok false |
| `No se pudo generar el voucher.` | Cashable |
| `No se pudo completar el canje.` / `No se pudo completar la conversión.` | v2 / cashable |
| `La conversión no devolvió un qr_voucher.` | Respuesta incompleta |
| `La impresora no confirmó el ticket.` | Gen2 |
| `La ticketera no está conectada…` / `No se pudo usar la impresora de TITO` | Gen2 confirmación |
| `No hay premios disponibles.` | Check-in local |
| `Ya participaste hoy en esta promoción.` | Check-in 409 |
| `No se pudo generar la conversión.` | Check-in |
| `No se pudo confirmar el check-in.` | Check-in error |

*(Si el servidor envía* `message` */* `error`*, ese texto se muestra en lugar del fallback.)*

---

## 4. Overlay de procesamiento

| Título (variable) | Cuándo | Archivo |
|-------------------|--------|---------|
| `Procesando Escaneo` | Escaneo | [useKioskController.ts](../src/hooks/useKioskController.ts) |
| `Consultando QR web` | QR web | idem |
| `Procesando premio` | Canje | idem |
| `Registrando Participación` | Sorteo clásico | idem |
| `Confirmando Check-In` | Evento | idem |

Subtítulo del overlay: `systemLabel` del dominio → [App.tsx](../src/App.tsx).

---

## 5. Confirmación de premio / sorteo

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `Elegí tu premio y` / `confirmá tu ticket` (cashable) | Título | [ConfirmationScreen.tsx](../src/screens/ConfirmationScreen.tsx) |
| `Revisá tus datos y` / `Confirmá tu registro` | Sorteo | idem |
| `Participante` / `Beneficiario QR: {nombre}` | Cards info | idem |
| `Promoción seleccionada` / `Sorteo seleccionado` | idem |
| `Tu premio` | Panel premios | idem |
| `Elegí hasta 2 premios ({n}/2)` | Compuesto | idem |
| `Obteniendo premios` / `Preparando opciones disponibles` | Loader | idem |
| `CONFIRMAR` | CTA | idem |
| `Promoción no disponible` | Headline panel error | [ConfirmationUnavailableDetail.tsx](../src/screens/ConfirmationUnavailableDetail.tsx) |
| `PROMOCIÓN NO DISPONIBLE` | CTA deshabilitado (o 1.ª razón ≤48 chars en mayúsculas) | [prizeErrorMessage.ts](../src/utils/prizeErrorMessage.ts) |
| `Crédito promocional canjeable` / `Beneficio disponible para canjear` | Subtítulo fila premio | [confirmationPrizeCopy.ts](../src/screens/confirmationPrizeCopy.ts) |
| Estado del premio (ej. `ACTIVO`) | Badge si viene en `estado` | [ConfirmationPrizeOptionRow.tsx](../src/screens/ConfirmationPrizeOptionRow.tsx) |

### Plantillas premio no disponible (front)

Archivo: [prizeErrorMessage.ts](../src/utils/prizeErrorMessage.ts)

- `La promoción «{nombre}»` / `Esta promoción`
- Vigencia: `… todavía no está vigente.` / `… ya no está vigente.`
- `… no tiene premios disponibles en este momento.`
- `… no está disponible para tu DNI.`
- `… no está disponible en este horario.`
- `… no está disponible.`
- Modal genérico: `No pudimos cargar el premio del QR. Intentá nuevamente.`
- Detalle fallback: `Promoción no disponible`

### Pantalla “Estado del ticket” (QR local inválido / ticket)

Archivo: [ticketStatusPresentation.ts](../src/utils/ticketStatusPresentation.ts)

| Elemento | Ejemplos |
|----------|----------|
| Badge | `Próximamente`, `Promoción finalizada`, `Sin stock`, `No disponible` |
| Título página | `Estado del ticket` |
| Subtítulo | `Verificamos tu cupón en el sistema central de promociones.` |
| Alertas | `Este voucher todavía no está activo`, `Este voucher ya no es canjeable`, etc. |
| Cuerpos | Textos con `«{promo}»` + vigencia/stock |
| `Validez: {desde} al {hasta}` | Rango fechas |
| Label estado | `Pendiente`, `Vencido`, `Agotado`, `No disponible` |

---

## 6. Listados: sorteos, campañas, check-in

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `Ya registramos tu participación.` | Sorteo bloqueado | [RaffleSelectionScreen.tsx](../src/screens/RaffleSelectionScreen.tsx) |
| `Esta promoción se quedó sin premios disponibles.` | Sin stock | idem |
| `Disponible hoy a las {HH:MM}` / `Disponible mañana a las {HH:MM}` | Cooldown | [participationCooldown.ts](../src/utils/participationCooldown.ts) |
| `Obteniendo historial` / `Consultando participaciones previas` | Loader | [RaffleSelectionScreen.tsx](../src/screens/RaffleSelectionScreen.tsx) |
| `Buscando promociones` / `Consultando promociones activas` | Loader | idem |
| `Esta promoción no está disponible para tu DNI` | Fallback sin razones | [CampaignsAvailabilityScreen.tsx](../src/screens/CampaignsAvailabilityScreen.tsx) |
| (+ líneas de `razones_bloqueo` del API) | Campaña bloqueada | idem |
| `No pudimos cargar tu historial.` | Error historial | idem |
| `Estas son tus promociones` / títulos loader campañas | Campañas | idem |
| `Sin premios disponibles` / `Ya estás anotado` / `Te esperamos el {fecha}` | Check-in card | [CheckInSelectionScreen.tsx](../src/screens/CheckInSelectionScreen.tsx) |
| `Buscando eventos` / `Preparando check-in y participaciones` | Loader check-in | idem |
| `Registrar ingreso` | CTA check-in ticket | [QrTicketCheckInScreen.tsx](../src/screens/QrTicketCheckInScreen.tsx) |

---

## 7. Éxito, impresión y despedida

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `Registrando` / `Participación` / `Confirmando` / `check-in` | Headers éxito | [SuccessScreenParts.tsx](../src/screens/success/SuccessScreenParts.tsx) |
| `Imprimiendo` / `Imprimiendo ticket` / `Siguiente ticket` / `1 de 2`, `2 de 2`, `tu ticket` | Impresión | idem |
| `LISTO` / `Retirá tu Ticket` / `Retirá tus Tickets` | Fin impresión | idem |
| Cashable: `Preparando`/`Imprimiendo`/`Retirá` + `tu ticket`; error: `No se pudo` / `iniciar la impresión` | idem |
| `Estás anotado` / `Te esperamos el {fecha}` / `a las {hora}` | Sorteo landscape | idem |
| `Listo, {nombre}` / `Tu participación en {evento}` / `fue confirmada` | Check-in landscape | idem |
| `Volver a Inicio` / `Reintentar impresión` / `Cerrar sesión` | Botones | idem |
| Avisos check-in: `Inscripción confirmada.` / `… evento y campaña asociada.` | Notice | [useKioskController.ts](../src/hooks/useKioskController.ts) |
| `¡Hasta pronto, {nombre}!` | Goodbye | [GoodbyeScreen.tsx](../src/screens/GoodbyeScreen.tsx) |
| `Tu registro quedó confirmado. No necesitás hacer nada más.` | idem |
| `Participaste en` / `Puntos VIP` | Resumen | idem |
| `Recordá retirar tu ticket y tu DNI de la bandeja del tótem.` | idem |
| `Volviendo al inicio automáticamente ({n}s)` | Countdown | idem |

---

## 8. Club VIP (pantalla dedicada)

| Texto | Cuándo | Archivo |
|-------|--------|---------|
| `Hola, {nombre}` / `Tus beneficios de hoy` | Header | [VipClubScreen.tsx](../src/screens/VipClubScreen.tsx) |
| `Ver promociones generales` | Botón | idem |
| `Todavía no sos socio VIP` | No socio | idem |
| `Escaneá el código QR para iniciar tu inscripción…` | No socio + QR | idem |
| `PUNTOS DISPONIBLES` / `Cargando...` / `Para canjear ahora` | Socio | idem |
| `CATEGORÍA ACTUAL` / `Nivel máximo` | idem |
| `inscripción Club VIP` / texto QR celular | Panel alta | idem |
| `Sumá 150 puntos por jornada` / `Una sola acreditación por jornada` / estados acreditado | Visita diaria | idem |
| `Puntos acreditados para esta jornada` / `Ya sumaste tus puntos de la jornada` | idem |
| `CONSULTANDO BALANCE` (loader) | idem |
| `Escanea un DNI válido para consultar balance.` | Error DNI | idem |
| `No pudimos obtener el balance del socio.` | Error API | idem |
| `Error de conexión al consultar balance.` | Red | idem |

*(Motivo interno enviado al API de acreditación:* `TOTEM PUNTOS POR VISITA CLASIC 150` *— no se muestra al cliente.)*

---

## 9. Sesión e inactividad

| Texto | Archivo |
|-------|---------|
| `La sesión está por finalizar` | [SessionTimeoutModal.tsx](../src/components/SessionTimeoutModal.tsx) |
| `Tocá Continuar para seguir` / `Continuar` / `Tiempo restante: {n}s` | idem |

---

## 10. Flujos demo / prueba (si están activos)

| Texto | Archivo |
|-------|---------|
| Copy QR ticket mock, `Registrar ingreso`, etc. | [QrMockFlowScreen.tsx](../src/screens/QrMockFlowScreen.tsx) |
| `Check-in · ingreso demo` | [QrTicketCheckInScreen.tsx](../src/screens/QrTicketCheckInScreen.tsx) |

---

## 11. Operador (no es el cliente del totem)

Solo login de mantenedor: `Complete usuario y clave`, `Credenciales inválidas`, `Error de conexión al iniciar sesión` — [LoginScreen.tsx](../src/screens/LoginScreen.tsx), [useKioskController.ts](../src/hooks/useKioskController.ts).

---

## Cómo mantener este doc

1. Al agregar copy visible al participante, anotalo aquí con **caso + archivo**.
2. Los textos **dinámicos** (razones, mensajes de error del JSON) no hace falta duplicarlos: documentá el **fallback del front** y la plantilla en `prizeErrorMessage.ts` / `ticketStatusPresentation.ts`.

*Generado para revisión de copy del totem — solo capa UI.*

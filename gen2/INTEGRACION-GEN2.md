# Integración Gen2 (impresora TITO)

Guía para replicar en otro frontend el mismo flujo de este repo: cargar la librería, diagnosticar la impresora, imprimir y cerrar la transacción con `commit` o `rollback`.

Archivos de referencia:

| Pieza | Ruta |
| --- | --- |
| Librería serial | `gen2/tito-printer.js` |
| Carga única en el browser | `src/services/printing/gen2Printer.ts` |
| Mapeo `ticket_para_imprimir` ? comando | `src/services/printing/mapGen2Ticket.ts` |
| Endpoints | `src/services/conversion/getConversion.ts` (`requestTicketForVoucher`, `confirmTicketPrintForVoucher`) |
| Orquestación real | `src/components/ATC/modals/ModalVoucherV2.tsx` (`handlePrintTicket`) |
| Prueba sin backend | `src/pages/demoTestGen2/Page.tsx` |

Copiá `gen2/tito-printer.js` y los dos servicios de `src/services/printing/` sin reescribir el protocolo. La orquestación se puede portar al flujo de canje del otro repo.

## Requisitos

- Chrome o Edge, contexto seguro (`https` o `localhost`). Hace falta `navigator.serial`.
- La impresora Gen2 conectada por USB/serial.
- `conectar()` tiene que arrancar dentro del clic del usuario. `requestPort` pierde el gesto si se llama después de un `await` de red.
- Variables:

```env
VITE_GEN2_TERMINAL_ID=9
VITE_GEN2_MACHINE_ID=2000000000
```

Esos valores no vienen en `ticket_para_imprimir`. El default del código es terminal `9` y máquina `2000000000`.

## Carga de la librería

`loadGen2Printer()` inyecta `tito-printer.js` como script module una sola vez y espera `window.titoPrinter` (timeout 5 s). Llamalo al abrir la pantalla de canje, no en el clic de imprimir.

API que usa el flujo:

- `conectar(): Promise<boolean>`
- `obtenerEstado(terminal): Promise<{ code, mensaje, f4?, f6? }>`
- `imprimirTicket(datos): Promise<{ code, mensaje }>`
- `desconectar(): Promise<void>`

`imprimirTicket` vuelve a leer el estado antes de enviar el comando. El diagnóstico previo evita pedir un ticket si la impresora ya no está lista, pero no reemplaza ese segundo chequeo.

## Secuencia del canje con ticket

```text
clic Imprimir
  -> conectar()                          // todavía dentro del gesto del usuario
  -> GET /canjear_voucher                // deja el voucher en PENDIENTE_IMPRESION
  -> si 401 "PENDIENTE_IMPRESION": rollback y un solo reintento
  -> mapTicketParaImprimir(ticket_para_imprimir)
  -> obtenerEstado(terminal)
       distinto de "listo" -> rollback
  -> imprimirTicket(ticket)
       code === "impreso" -> commit
       cualquier otro code o excepción -> rollback
  -> GET /confirmar_impresion_voucher?accion=commit|rollback
  -> desconectar() siempre, en finally
  -> refrescar la lista de vouchers
```

Mientras corre, un `ref` bloquea un segundo clic. No confirmes dos veces ni generes otro ticket si la confirmación quedó incierta.

### 1. Generar el ticket

```http
GET /canjear_voucher?qr_voucher={qr}&estado_voucher=CANJEADO
```

`credentials: "include"` y `cache: "no-store"`.

- `200` o `201`: cuerpo con `ticket_para_imprimir` y `estado_voucher`. El voucher queda pendiente de impresión. Todavía no está canjeado.
- `401` cuyo `error` matchea `/estado actual:\s*PENDIENTE_IMPRESION\b/i`: ya hay un ticket pendiente. No es un éxito.

Cualquier otro estado no OK: mostrar `error` y salir. No imprimir y no confirmar.

### 2. Recuperar un pendiente

Solo en el `401` de arriba, una vez:

```http
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=rollback
```

Seguir únicamente si HTTP `200` y `estado_voucher === "ACTIVO"`. Después llamar de nuevo a `/canjear_voucher` una sola vez. Si el rollback no vuelve a `ACTIVO`, no generar otro ticket.

### 3. Mapear el ticket

`mapTicketParaImprimir` rechaza el payload si falta algún dato. Exige:

- `validation_number` de 18 dígitos.
- `validation_number_formateado` (`00-0000-0000-0000-0000`) o se arma con esa máscara.
- `print_date` ISO `YYYY-MM-DDTHH:mm:ss`.
- `amount` numérico `>= 0`.
- `dias_para_vencer` entero `>= 0`.
- `location`, `address1`, `tipo_ticket`, `vale_numero`.

Salida hacia la impresora:

| Campo Gen2 | Origen |
| --- | --- |
| `barcode` | validación formateada |
| `casino` | fijo `WELCOME` |
| `salaLabel` | `address1` |
| `sala` | `location` |
| `tipo` | `tipo_ticket` |
| `terminal` | `VITE_GEN2_TERMINAL_ID` |
| `fecha` | `DD/MM/YYYY` |
| `hora` | `HH:mm:ss` de `print_date` |
| `nro` | `vale_numero` |
| `importe` | `amount.toFixed(2)` (la librería lo pasa a formato `es-AR`) |
| `importeTxt` | `""` a propósito |
| `vigencia` | `dias_para_vencer` |
| `maquina` | `VITE_GEN2_MACHINE_ID` |
| `pie` | `OGMS` |

`importeTxt` no se manda al papel. En el comando `^P` el campo de monto en letras va con un espacio (`| | |`). Si ese campo va vacío, la Gen2 inventa el texto (en un ticket de `$0,50` imprime "CINCUENTA PESOS").

### 4. Diagnóstico

`obtenerEstado(terminal)` solo sigue si `code === "listo"`.

| `code` | Condición |
| --- | --- |
| `listo` | hay papel, no está imprimiendo y la bandeja está libre |
| `sin_papel` | bit `f4 & 0x04` |
| `imprimiendo` | bit `f4 & 0x20` |
| `ticket_en_bandeja` | `f6 === 0x68` |
| `impresora_inactiva` | no conectó o no respondió |
| `error` | trama inválida u otra excepción |

Si no está `listo`, no llames a `imprimirTicket`. La acción queda en `rollback`.

### 5. Imprimir

`imprimirTicket` repite el diagnóstico, arma `^P` y espera el fin de impresión (30 s).

Commit solo con `code === "impreso"`. El resto también es rollback:

`sin_papel`, `ticket_en_bandeja`, `imprimiendo`, `impresora_inactiva`, `timeout`, `error`.

Un throw de `mapTicketParaImprimir` (datos inválidos) también es rollback: el backend ya dejó el voucher pendiente.

### 6. Cerrar la transacción

```http
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=commit|rollback
```

| Acción | Estado esperado |
| --- | --- |
| `commit` | HTTP `200` y `estado_voucher === "CANJEADO"` |
| `rollback` | HTTP `200` y `estado_voucher === "ACTIVO"` |

Si la confirmación no coincide:

- `503` o `>= 500`: estado incierto. No reintentar la acción solos. Hay que revisar la transacción.
- `422`: Oracle rechazó. El voucher sigue pendiente. No disparar otro `commit`/`rollback` automático.
- Otro error: avisar y verificar el estado antes de reintentar.

`desconectar()` va en `finally`, haya commit, rollback o error de red.

## Demo sin endpoints

`/demo-test-gen2` usa la misma librería y el mismo mapper, con un `ticket_para_imprimir` fijo. Sirve para ver el papel. No llama a `/canjear_voucher` ni a `/confirmar_impresion_voucher`, así que no deja un voucher pendiente.

Orden del demo: `conectar` ? `mapTicketParaImprimir` ? `obtenerEstado` ? `imprimirTicket` ? `desconectar`.

# Flujo del ticket: impresión, commit y rollback

El clic de imprimir no canjea el voucher al momento. Primero se genera un ticket pendiente. Después la impresora Gen2 dice si el papel salió. Recién ahí el front cierra la transacción.

Hay dos endpoints.

| Paso | Método y ruta | Cuándo |
| --- | --- | --- |
| Generar | `GET /canjear_voucher?qr_voucher={qr}&estado_voucher=CANJEADO` | Siempre, después de conectar la impresora |
| Cerrar | `GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=commit` | La Gen2 respondió `impreso` |
| Cerrar | `GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=rollback` | La impresora no imprimió, o ya había un ticket pendiente |

Los dos van con `credentials: "include"` y `cache: "no-store"`.

## 1. Conectar antes de pedir el ticket

`printer.conectar()` se llama en el clic, antes del `fetch`. Si no conecta, no se llama a ningún endpoint. El voucher sigue como estaba.

## 2. Generar el ticket

```http
GET /canjear_voucher?qr_voucher={qr}&estado_voucher=CANJEADO
```

`200` o `201` traen `ticket_para_imprimir`. El voucher queda `PENDIENTE_IMPRESION`. Todavía no está `CANJEADO`.

Con ese cuerpo se arma el ticket (`mapTicketParaImprimir`) y se diagnostica la impresora (`obtenerEstado`). Solo si el diagnóstico es `listo` se llama a `imprimirTicket`.

## 3. Si la impresora imprime

`imprimirTicket` devuelve `code === "impreso"`.

```http
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=commit
```

Tiene que responder HTTP `200` y `estado_voucher === "CANJEADO"`. Ahí el voucher queda canjeado.

## 4. Si la impresora no imprime

La acción por defecto es `rollback`. Se usa cuando:

- el diagnóstico no es `listo` (`sin_papel`, `imprimiendo`, `ticket_en_bandeja`, `impresora_inactiva`, `error`);
- `imprimirTicket` responde algo distinto de `impreso` (`sin_papel`, `ticket_en_bandeja`, `imprimiendo`, `impresora_inactiva`, `timeout`, `error`);
- falla el mapeo del ticket o cualquier excepción después de haber generado el pendiente.

En todos esos casos el ticket ya fue pedido, así que hay que anularlo:

```http
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=rollback
```

Tiene que responder HTTP `200` y `estado_voucher === "ACTIVO"`. El voucher vuelve a poder imprimirse. No queda canjeado.

## 5. Si ya había un ticket pendiente

Si `/canjear_voucher` responde `401` y el `error` contiene `estado actual: PENDIENTE_IMPRESION`, no se imprime. Se anula el pendiente con el mismo rollback:

```http
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=rollback
```

Solo si vuelve `200` y `estado_voucher === "ACTIVO"` se llama otra vez a `/canjear_voucher`, una sola vez, y se sigue desde el paso 2.

## 6. Si el cierre no se puede confirmar

`/confirmar_impresion_voucher` no se reintenta solo.

- `422`: Oracle rechazó. El voucher sigue pendiente.
- `503` o cualquier `5xx`: el estado quedó incierto.

En ambos casos hay que revisar la transacción antes de volver a imprimir. Al final, salga bien o mal, se llama a `printer.desconectar()`.

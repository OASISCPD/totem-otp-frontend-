# Endpoints del ticket TITO

Contrato para que otro backend replique la integración. El front solo habla con estos dos GET. Ese backend, a su vez, llama a la API Octavian, que es la que ejecuta Oracle.

Sesión: los dos GET leen `id_usuario` de la sesión. Van con cookie (`credentials: include`).

```text
Front
  GET /canjear_voucher
  GET /confirmar_impresion_voucher
        |
        v
Backend de campañas
  POST {TITO_API_BASE_URL}/api/tito/promocional
  POST {TITO_API_BASE_URL}/api/tito/finalizar
        |
        v
API Octavian  ->  Oracle APIFLOOR.PKG_OCTA_TICKET
```

Header hacia Octavian: `Content-Type: application/json` y `X-API-Key: {TITO_API_TOKEN}`. Timeout 30 s.

Variables de este backend:

| Variable | Uso | Default en código |
| --- | --- | --- |
| `TITO_API_BASE_URL` | Base de la API Octavian | `http://localhost:5000` |
| `TITO_API_TOKEN` | Header `X-API-Key` | vacío |
| `TITO_TERMINAL_ID` | Terminal Oracle | `1` |
| `TITO_TERMINAL_TYPE` | Tipo de terminal | `4` |
| `TITO_DEFAULT_CURRENCY_CODE` | Moneda | `700` |
| `TITO_DEFAULT_PLAYER_ID` | Jugador | `0` |

El monto sale del premio (`premios.monto`), no del front.

## GET /canjear_voucher

Genera el ticket si el premio es TITO. No lo confirma.

```http
GET /canjear_voucher?qr_voucher={qr}&estado_voucher=CANJEADO
```

| Query | Obligatorio | Notas |
| --- | --- | --- |
| `qr_voucher` | sí | Identifica el voucher |
| `estado_voucher` | sí | `ACTIVO` o `CANJEADO`. Otro valor responde `401` |
| `n_ticket` | no | Solo lo usa el canje clásico, sin impresora |

`estado_voucher=CANJEADO` y premio con `es_ticket` entra al flujo TITO. Si no es ticket, actualiza el voucher a canjeado en MySQL y responde `200` con `{ "message": "Voucher canjeado correctamente" }`. No llama a Oracle.

### Premio ticket

1. Lee voucher, premio, campaña, conversión y monto.
2. Si `estado_voucher` no es `ACTIVO`, no genera nada.

```json
{ "error": "El voucher no se pudo canjear (estado actual: PENDIENTE_IMPRESION)" }
```

HTTP `401`. El texto `estado actual: PENDIENTE_IMPRESION` es el que el front usa para pedir un rollback y reintentar una sola vez.

3. Inserta `vouchers_tito_transacciones` en `PENDIENTE_GENERACION`.
4. `POST /api/tito/promocional`.
5. Si Oracle respondió bien: la transacción pasa a `PENDIENTE_IMPRESION` y el voucher también, con `n_ticket` = `validation_number`.

```json
{
  "message": "Ticket generado correctamente, pendiente de impresión",
  "estado_voucher": "PENDIENTE_IMPRESION",
  "ticket": {},
  "ticket_info": {},
  "ticket_para_imprimir": {}
}
```

HTTP `201`. El voucher todavía no está `CANJEADO`.

`ticket_para_imprimir` tiene que traer, para que el front pueda imprimir:

| Campo | Uso |
| --- | --- |
| `validation_number` | 18 dígitos |
| `validation_number_formateado` | `00-0000-0000-0000-0000` |
| `vale_numero` | `seq_num` |
| `location` | Nombre de sala |
| `address1` | Dirección |
| `address2` | Localidad |
| `tipo_ticket` | Ej. `PROMOTIONAL` |
| `amount` | Monto numérico |
| `monto_en_letras` | El front no lo imprime |
| `print_date` | ISO `YYYY-MM-DDTHH:mm:ss` |
| `expiration_date` | ISO |
| `dias_para_vencer` | Entero |

### POST /api/tito/promocional

```json
{
  "terminal_id": 1,
  "terminal_type": 4,
  "currency_code": 700,
  "amount": 0.5,
  "player_id": 0
}
```

`promotion_id` y `promotion_type` son opcionales. Este backend de campañas no los manda.

Respuesta OK de Octavian: HTTP `201`, `ok: true`, más `ticket`, `ticket_info` y `ticket_para_imprimir`. Esos tres objetos se reenvían al front.

Si Octavian no responde: no marcar el voucher como pendiente de impresión. La transacción queda `PENDIENTE_VERIFICACION` si el error es `conexion_fallida`, o `ERROR` en otro fallo. Al front se le devuelve el body de Octavian con su status (`503` si no hubo conexión, `422` si Oracle rechazó, `500` si falló este backend).

## GET /confirmar_impresion_voucher

Cierra el ticket que ya se generó. Lo llama el front después de imprimir, o antes de regenerar si quedó uno pendiente.

```http
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=commit
GET /confirmar_impresion_voucher?qr_voucher={qr}&accion=rollback
```

| Query | Obligatorio | Valores |
| --- | --- | --- |
| `qr_voucher` | sí | El mismo del canje |
| `accion` | sí | `commit` o `rollback`. Otro valor: `400` |

Busca la última fila de `vouchers_tito_transacciones` de ese voucher con estado `PENDIENTE_IMPRESION`. Si no hay:

```json
{ "error": "No hay un ticket pendiente de confirmación para este voucher" }
```

HTTP `404`.

Con esa fila llama a Octavian usando `terminal_id`, `terminal_type` y `validation_number` guardados. No los vuelve a inventar.

### POST /api/tito/finalizar

```json
{
  "terminal_id": 1,
  "terminal_type": 4,
  "validation_number": "005909751773398329",
  "accion": "commit"
}
```

`accion` es `commit` o `rollback`. Octavian responde `200` con `ok: true` si Oracle aceptó.

Si esa llamada falla, el voucher sigue `PENDIENTE_IMPRESION`. La transacción pasa a `PENDIENTE_VERIFICACION` cuando no hubo conexión o el error fue inesperado, y a `ERROR` cuando Oracle o la API respondieron un error de negocio. El status hacia el front es el de Octavian (`503`, `422`) o `500`.

### Si Oracle aceptó

| `accion` | Transacción | Voucher | Conversión |
| --- | --- | --- | --- |
| `commit` | `CONFIRMADO` | `CANJEADO`, con `fecha_canje` | `CANJEADO` solo si ya no le quedan vouchers activos |
| `rollback` | `ANULADO` | `ACTIVO` y `n_ticket` en `NULL` | no se toca |

```json
{
  "message": "Ticket confirmado correctamente",
  "estado_voucher": "CANJEADO",
  "ticket_info": {}
}
```

En rollback el mensaje es `Ticket anulado correctamente` y `estado_voucher` es `ACTIVO`. HTTP `200` en los dos casos.

El front solo da el canje por cerrado si el status es `200` y `estado_voucher` es el de esa tabla. Un `422` o un `5xx` no se reintenta solo: el voucher sigue pendiente y hay que revisar la transacción.

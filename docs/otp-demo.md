# Demo de verificación de celular y OTP

Ejecutá npm run dev desde la raíz y abrí http://localhost:5173/. Escaneá un DNI con el lector o elegí **Simular escaneo de DNI**. En ambos casos la demo carga un cliente ficticio. La verificación se abre sobre el Home inmediatamente después del escaneo. Al completarla, entrá a **Sorteos y promociones** desde el botón habitual.

El escenario inicial carga un celular pendiente de verificación. Elegí **Editar número**, ingresá `1100000103` y enviá el código. En **Controles de demo**, elegí **Sin celular registrado** para probar el alta o **Celular verificado** para mostrar el caso de solo lectura. Los demás casos están en **Otros escenarios y registro**.

**Código para la presentación: `2026`.** Ingresalo una vez para verificar el celular de la sesión. El código es fijo, incluso al reenviar, para facilitar la presentación.

| Escenario en Controles de demo | Qué mostrar |
| --- | --- |
| S01 · Verificado | Confirmá el celular y completá el OTP con `2026`. |
| S02/S03 · Sin celular o no verificado | Registrá o confirmá `1100000102`. Verificá con `2026` y continuá a promociones. |
| S04 · Ocupado | Probá `1100000101` para mostrar el conflicto. |
| S05/S06 · OTP incorrecto o vencido | Probá `0000` o usá el escenario vencido con `2026`. |
| S07 · Reenvío | Esperá 30 segundos y reenviá. El saldo de intentos se conserva. |
| S08 · Elegibilidad | Elegí un caso de DNI, disponibilidad o límite y repetí el escaneo. |
| S09 · Errores | Elegí consulta, envío, registro o impresión. La primera operación falla y **Reintentar** recupera el paso. |
| S10 · Sesión | Cancelá o esperá dos minutos de inactividad para volver al inicio. |
| S11 · Dos canjes | Completá una promoción, cerrá la sesión y repetí el flujo con la otra. |

La demo usa el Home, el lector y las pantallas existentes de selección, confirmación e impresión con datos locales. El comprobante final es un **TITO SIMULADO — SIN VALIDEZ**.

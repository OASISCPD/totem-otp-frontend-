# Escaneo de DNI Argentino — Guía de implementación

Este documento describe cómo funciona el escaneo y parseo de DNI en este proyecto, para poder replicarlo en otra aplicación con el mismo comportamiento (cadenas viejas, nuevas y formatos estándar).

---

## Resumen

| Aspecto | Detalle |
|---------|---------|
| **Tipo de escaneo** | Lector de código de barras / QR en modo **keyboard wedge** (emula teclado) |
| **Librería de cámara** | **No se usa**. No hay ZXing, Quagga, html5-qrcode, etc. |
| **Archivo principal de parseo** | `frontend/src/utils/dniParser.ts` |
| **Captura de entrada** | `frontend/src/hooks/useScanner.ts` |
| **Orquestación (app actual)** | `frontend/src/hooks/useKioskController.ts` |
| **Tipo de salida** | `DniData` (no existe un tipo `DniParsed`) |

El flujo es:

```
Lector físico → tipea caracteres + Enter → useScanner → raw string → parseDniScan() → DniData
```

---

## Archivos clave para portar

Si querés llevar la lógica a otra app, el **mínimo indispensable** es:

```
frontend/src/utils/dniParser.ts   ← toda la lógica de parseo
frontend/src/hooks/useScanner.ts  ← captura del lector (solo si usás keyboard wedge)
```

Opcional según tu app:

```
frontend/src/hooks/useKioskController.ts  ← ejemplo de orquestación post-escaneo
frontend/src/components/ManualDniModal.tsx ← entrada manual de DNI
frontend/src/services/scanLogger.ts        ← logging de escaneos
```

> **Importante:** El backend tiene una versión **simplificada** de extracción de DNI en `backend/src/controller/conversion.controller.ts` (`extractDocumentFromScan`). **No soporta** el formato QR nuevo con JWT ni el formato pre-2012. Para consistencia, usá siempre `dniParser.ts` como fuente de verdad.

---

## 1. Captura del escaneo (`useScanner`)

### Cómo funciona el lector

Los lectores de código de barras / QR en modo HID envían los caracteres del código como si fueran teclas del teclado, y terminan con **Enter**.

### Problema del teclado argentino

En layouts de teclado argentino, el separador `@` del PDF417/QR a veces llega como:

- `"` (comillas)
- `²` (AltGr+2, Unicode U+00B2)

Por eso el parser **normaliza** esos caracteres a `@` antes de procesar.

Además, **AltGr suprime eventos `keypress` globales** en el navegador. Por eso `useScanner` usa un `<input>` oculto enfocado en lugar de escuchar teclas en `window`:

```typescript
// useScanner.ts — idea central
const hiddenInput = document.createElement("input");
hiddenInput.focus(); // se re-enfoca cada 500ms si no hay otro input activo

// Los caracteres llegan vía evento "input" (incluye AltGr resuelto)
hiddenInput.addEventListener("input", () => {
  scannerBuffer += hiddenInput.value;
  hiddenInput.value = "";
});

// Enter + longitud > 20 → escaneo completo
if (e.key === "Enter" && scannerBuffer.length > 20) {
  onScan(scannerBuffer);
}
```

### Parámetros del hook

| Constante | Valor | Propósito |
|-----------|-------|-----------|
| `SCAN_START_MIN_CHARS` | 3 | Mínimo de chars para detectar inicio de escaneo |
| `SCAN_START_MAX_MS` | 120 | Ventana de tiempo para detectar escaneo rápido |
| Timeout de inactividad | 300 ms | Si no llegan más chars, aborta el escaneo parcial |
| Longitud mínima final | > 20 | Evita falsos positivos (typing manual corto) |
| Refocus interval | 500 ms | Mantiene el input oculto enfocado |

### Uso básico en otra app

```typescript
import { useScanner } from "./hooks/useScanner";
import { parseDniScan, extractDniFromScan } from "./utils/dniParser";

function MyApp() {
  const handleScan = (raw: string) => {
    const parsed = parseDniScan(raw.trim());
    const dni = parsed?.dni || extractDniFromScan(raw.trim());
    console.log({ parsed, dni });
  };

  useScanner(handleScan, {
    onScanStart: () => console.log("Escaneando..."),
    onScanAbort: () => console.log("Escaneo cancelado"),
  }, true /* enabled */);
}
```

### Alternativa sin React

Si no usás React, replicá la misma lógica:

1. Crear un `<input>` oculto y mantenerlo enfocado.
2. Acumular en buffer con evento `input`.
3. Al recibir `Enter` con buffer > 20 chars, llamar a `parseDniScan(buffer)`.
4. Timeout de 300 ms para limpiar escaneos incompletos.

---

## 2. Preprocesamiento de la cadena cruda

Antes de interpretar campos, **siempre** se aplica:

```typescript
const cadena = raw
  .replaceAll('"', "@")   // comillas → @
  .replaceAll("²", "@")   // U+00B2 → @
  .trim();

const codigo = cadena.split("@");
```

Cada parte se puede `.trim()` individualmente según el caso.

---

## 3. Formato de salida: `DniData`

```typescript
interface DniData {
  dni: string;        // 7 u 8 dígitos numéricos
  lastName: string;   // apellido
  firstName: string;  // nombre(s)
  gender: string;     // "M", "F", etc. (vacío en QR nuevo)
  birthDate: string;  // ver sección de fechas
}
```

### Validación de DNI

```typescript
function isValidDni(value: string): boolean {
  return /^\d{7,8}$/.test(value.trim());
}
```

---

## 4. Formatos soportados

El parser detecta el formato en este **orden de prioridad**:

```
1. Cadenas cortas (< 5 campos)     → solo extracción de DNI
2. QR nuevo (8 campos + JWT)       → formato digital 2012+
3. Barcode viejo pre-2012          → [0]=DNI, [1]=tipo, [2]=versión
4. Caso A                          → género en índice 2
5. Caso B                          → género en índice 1
6. Caso C                          → PDF417 moderno estándar
7. Fallback                        → extractDniFromScan()
```

---

### 4.1 QR nuevo — DNI digital (8 campos + JWT)

**Detección:**

```typescript
codigo.length === 8 && isJwtLike(codigo[7])
// JWT = header.payload.signature (3 partes base64url separadas por puntos)
```

**Mapeo de campos:**

| Índice | Campo |
|--------|-------|
| 0 | Número de trámite |
| 1 | Apellido |
| 2 | Nombre(s) |
| 3 | **DNI** |
| 4 | Código de letra (no es género confiable) |
| 5 | Fecha de nacimiento |
| 6 | (otros datos) |
| 7 | JWT |

**Ejemplo conceptual:**

```
00123456789@GARCIA@JUAN CARLOS@30123456@M@15/03/1990@...@eyJhbGciOiJIUzI1NiIs...
```

**Comportamiento especial:**

- `gender` se deja **vacío** (el campo 4 no es género real).
- `birthDate` se normaliza a ISO (`YYYY-MM-DD`), igual que en los demás formatos.
- Se activa `avoidAmbiguousFallback` para no confundir el trámite con el DNI.

**Salida esperada:**

```json
{
  "dni": "30123456",
  "lastName": "GARCIA",
  "firstName": "JUAN CARLOS",
  "gender": "",
  "birthDate": "1990-03-15"
}
```

---

### 4.2 Barcode viejo — pre-2012

**Detección:**

```typescript
codigo[1].length === 1 &&
codigo[2].length === 1 &&
/^\d{5,8}$/.test(codigo[0])
```

> Esta condición debe evaluarse **antes** del Caso A, porque ambos tienen `codigo[2].length === 1`.

**Mapeo de campos:**

| Índice | Campo |
|--------|-------|
| 0 | **DNI** |
| 1 | Tipo documento (ej: `B`) |
| 2 | Versión (ej: `1`) |
| 3 | Apellido |
| 4 | Nombre |
| 5 | Nacionalidad |
| 6 | Fecha nacimiento |
| 7 | Género |

**Ejemplo conceptual:**

```
30123456@B@1@GARCIA@JUAN@ARG@15/03/1990@M
```

**Salida esperada:**

```json
{
  "dni": "30123456",
  "lastName": "GARCIA",
  "firstName": "JUAN",
  "gender": "M",
  "birthDate": "1990-03-15"
}
```

---

### 4.3 Caso A — género en índice 2

**Detección:** `codigo[2].length === 1` (y no es formato viejo pre-2012)

| Índice | Campo |
|--------|-------|
| 1 | **DNI** |
| 4 | Apellido |
| 5 | Nombre |
| 7 | Fecha nacimiento |
| 8 | Género |

---

### 4.4 Caso B — género en índice 1

**Detección:** `codigo[1].length === 1`

| Índice | Campo |
|--------|-------|
| 8 | **DNI** |
| 5 | Apellido |
| 6 | Nombre |
| 7 | Género |
| 10 | Fecha nacimiento |

---

### 4.5 Caso C — PDF417 moderno estándar

**Detección:** ninguna de las anteriores (formato por defecto)

| Índice | Campo |
|--------|-------|
| 1 | Apellido |
| 2 | Nombre |
| 3 | Género |
| 4 | **DNI** |
| 6 | Fecha nacimiento |

**DNI con prefijo de letra:**

Si el campo 4 es `M4998303`, se elimina la letra inicial:

```
M4998303 → 4998303
```

---

### 4.6 Cadenas cortas (< 5 campos)

Si `codigo.length < 5`, no hay estructura suficiente. Se usa solo `extractDniFromScan()`:

```json
{
  "dni": "30123456",
  "lastName": "",
  "firstName": "",
  "gender": "",
  "birthDate": ""
}
```

Si no se encuentra DNI → retorna `null`.

---

## 5. Extracción de DNI sin parseo completo (`extractDniFromScan`)

Función pública útil cuando solo necesitás el número de documento.

**Orden de intentos:**

1. **`extractDniFromStructuredScan(raw)`** — misma lógica de índices que `parseDniScan`, pero solo devuelve el DNI.
2. **Regex con prefijo de letra:** `/[A-Z](\d{7,8})/g`
   - Prioriza `F6173332`, `M4998303`, etc.
   - Evita tomar el número de trámite (solo dígitos, más largo) como DNI.
3. **Regex genérico:** `/\d{7,8}/g`
   - Prefiere coincidencias de 8 dígitos sobre 7.

```typescript
import { extractDniFromScan, isValidDni } from "./utils/dniParser";

const dni = extractDniFromScan(rawScan);
if (isValidDni(dni)) {
  // usar dni
}
```

---

## 6. Normalización de fechas (`normalizeBirthDate`)

Aplica a todos los formatos, incluido el QR nuevo.

| Entrada | Salida |
|---------|--------|
| `15/03/1990` | `1990-03-15` |
| `15-03-1990` | `1990-03-15` |
| `15031990` (DDMMYYYY) | `1990-03-15` |

Para QR nuevo, la fecha queda **sin transformar** (ej: `15/03/1990`).

---

## 7. Funciones públicas de `dniParser.ts`

| Función | Descripción |
|---------|-------------|
| `isValidDni(value)` | Valida 7 u 8 dígitos |
| `extractDniFromScan(raw)` | Extrae solo el DNI de cualquier cadena |
| `parseDniScan(raw)` | Parseo completo → `DniData \| null` |

---

## 8. Flujo completo en la app actual (`useKioskController`)

Diagrama de lo que pasa después del escaneo:

```
handleScan(rawScan)
    │
    ├─ parseDniScan(rawScan)
    ├─ extractDniFromScan(rawScan)  ← fallback si parsed.dni vacío
    │
    ├─ ¿Mismo DNI ya escaneado? → ignorar (evita resetear TOS)
    │
    ├─ ¿Sin DNI pero cadena larga (>10)?
    │     └─ Guardar nombre/apellido del parse (QR sin DNI)
    │
    ├─ ¿Sin DNI y alfanumérico?
    │     └─ Intentar fetchVoucherByQR() (no es DNI, es voucher)
    │
    ├─ ¿Sin DNI?
    │     └─ Error: "No se pudo leer el DNI del código escaneado"
    │
    ├─ fetchClientByDni(dni)  → backend /api/v1/client/:dni
    │     └─ Si 404 → fallback Nosis
    │
    ├─ mergeNosisWithScanData()  → completa datos faltantes del scan
    ├─ blockIfUnderage()         → rechaza menores de 18
    │
    └─ setScannedUser() + reportScanLog()
```

### Entrada manual

`ManualDniModal` permite ingresar DNI a mano (7–8 dígitos). El flujo llama a `handleManualDniEntry(dni)` y guarda `scanRawData = "manual"`.

---

## 9. Cómo integrar en otra app (paso a paso)

### Paso 1 — Copiar el parser

Copiá `frontend/src/utils/dniParser.ts` a tu proyecto. No tiene dependencias externas.

### Paso 2 — Copiar o adaptar el scanner

- **Con lector físico (keyboard wedge):** copiá `useScanner.ts` o adaptalo a vanilla JS.
- **Con cámara / librería de QR:** cuando la librería te devuelva el string decodificado, pasalo directo a `parseDniScan()`. No necesitás `useScanner`.

### Paso 3 — Procesar el resultado

```typescript
function processScan(rawScan: string) {
  const normalized = rawScan.trim();
  const parsed = parseDniScan(normalized);
  const dni = parsed?.dni || extractDniFromScan(normalized);

  if (!dni) {
    throw new Error("No se pudo leer el DNI");
  }

  return {
    dni,
    firstName: parsed?.firstName ?? "",
    lastName: parsed?.lastName ?? "",
    gender: parsed?.gender ?? "",
    birthDate: parsed?.birthDate ?? "",
    rawScan: normalized, // guardar cadena original para auditoría
  };
}
```

### Paso 4 — Validaciones recomendadas

```typescript
// Edad mínima (ejemplo de la app actual)
const MINIMUM_AGE = 18;

function getAgeFromBirthDate(birthDate: string): number | null {
  // Soportar YYYY-MM-DD, DD/MM/YYYY, DDMMYYYY
  // Ver parseBirthDate() en useKioskController.ts
}

// Deduplicar escaneos consecutivos del mismo DNI
if (lastScannedDni === dni) return; // ignorar
```

---

## 10. Casos borde y troubleshooting

| Problema | Causa | Solución |
|----------|-------|----------|
| El `@` no aparece en la cadena | Teclado argentino envía `"` o `²` | Ya normalizado en parser |
| Se pierden caracteres con AltGr | Eventos globales no capturan AltGr | Usar `<input>` oculto (`useScanner`) |
| Se toma el trámite como DNI | QR nuevo tiene trámite numérico largo | Detección JWT + `avoidAmbiguousFallback` |
| DNI con letra (`M4998303`) | Formato viejo en campo 4 | Se strippea la letra inicial |
| Escaneo se corta a mitad | Timeout 300 ms muy agresivo | Verificar velocidad del lector; ajustar timeout si hace falta |
| Enter no dispara escaneo | Cadena ≤ 20 chars | Verificar que el código completo llegue; algunos QR son cortos |
| Género vacío en QR nuevo | Campo 4 no es género | Comportamiento esperado |

---

## 11. Ejemplos de prueba

Podés testear el parser pegando cadenas reales (anonimizadas) en consola:

```typescript
import { parseDniScan, extractDniFromScan } from "./utils/dniParser";

// PDF417 moderno (Caso C)
const modern = "GARCIA@JUAN CARLOS@M@30123456@...@15/03/1990@...";
console.log(parseDniScan(modern));

// Pre-2012
const old = "30123456@B@1@GARCIA@JUAN@ARG@15/03/1990@M";
console.log(parseDniScan(old));

// QR nuevo con JWT
const newQr = "00123456789@GARCIA@JUAN@30123456@M@15/03/1990@x@eyJ...";
console.log(parseDniScan(newQr));

// Solo extracción de DNI
console.log(extractDniFromScan("cualquier texto M4998303 más texto"));
// → "4998303"
```

---

## 12. Referencia rápida de archivos

| Archivo | Rol |
|---------|-----|
| `frontend/src/utils/dniParser.ts` | Parser principal (fuente de verdad) |
| `frontend/src/hooks/useScanner.ts` | Captura keyboard wedge |
| `frontend/src/hooks/useScannerOld.ts` | Versión legacy (no se usa) |
| `frontend/src/hooks/useKioskController.ts` | Orquestación scan → API → UI |
| `frontend/src/hooks/useClientApi.ts` | Lookup de cliente post-escaneo |
| `frontend/src/components/ManualDniModal.tsx` | Entrada manual |
| `frontend/src/services/scanLogger.ts` | Log de escaneos |
| `backend/src/controller/conversion.controller.ts` | Extracción simplificada (solo DNI, server-side) |

---

## Checklist para portar

- [ ] Copiar `dniParser.ts`
- [ ] Implementar captura (useScanner o librería de cámara → string)
- [ ] Llamar `parseDniScan(raw)` al recibir la cadena
- [ ] Usar `extractDniFromScan(raw)` como fallback
- [ ] Guardar `rawScan` original para auditoría
- [ ] Validar edad si aplica
- [ ] Probar con: PDF417 moderno, pre-2012, QR JWT, DNI con letra, cadenas con `"`/`²`

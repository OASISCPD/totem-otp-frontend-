# Contexto portable para interpretar escaneos de DNI argentino

Este documento se puede copiar como contexto en otra aplicación o entregarse a
otro agente. Describe el comportamiento del parser sin depender de React, del
backend ni de la interfaz de este proyecto.

## Objetivo

Recibir la cadena cruda de un lector de código de barras/PDF417 o QR de un DNI
argentino y devolver los datos disponibles:

```ts
type ParsedIdentity = {
  dni: string;        // 7 u 8 dígitos, sin prefijo de letra
  lastName: string;
  firstName: string;
  gender: string;
  birthDate: string;  // YYYY-MM-DD
  rawScan: string;    // conservar la cadena original fuera del parser
};
```

El parser debe ser una función pura. La captura del lector, la consulta de la
persona en una API, la validación de edad y la UI son responsabilidades
separadas.

## Normalización

Con teclado/layout argentino, el separador `@` puede llegar como `"` o `²`
(`U+00B2`). Antes de detectar un formato:

```ts
const fields = raw
  .replaceAll('"', "@")
  .replaceAll("²", "@")
  .split("@")
  .map((field) => field.trim());
```

Guardar siempre el `rawScan` original para auditoría y debugging.

## Orden de detección

El orden es obligatorio porque algunos formatos comparten campos de un solo
carácter:

1. QR nuevo: exactamente 8 campos y el último parece un JWT (`a.b.c`).
2. Código viejo/pre-2012: campo 0 numérico y campos 1 y 2 de un carácter.
3. Variante A: el campo 2 tiene un carácter; DNI en 1.
4. Variante B: el campo 1 tiene un carácter; DNI en 8.
5. Formato estándar PDF417: DNI en 4.
6. Si no hay estructura suficiente o el DNI no valida, usar extracción de
   respaldo.

### QR nuevo con JWT

Mapeo: `[0] trámite`, `[1] apellido`, `[2] nombres`, `[3] DNI`, `[5] fecha`,
`[7] JWT`. El campo `[4]` no debe interpretarse como género. En este formato
el DNI se toma exclusivamente de `[3]`: nunca se debe elegir el trámite por
fallback.

### Código viejo/pre-2012

Mapeo: `[0] DNI`, `[1] tipo`, `[2] versión`, `[3] apellido`, `[4] nombres`,
`[5] nacionalidad`, `[6] fecha de nacimiento`, `[7] género`.

Esta detección debe ejecutarse antes de la variante A. Algunos lectores
agregan un separador al comienzo, por lo que el parser debe tolerar un campo
vacío inicial.

### Formato estándar PDF417

Mapeo principal: `[1] apellido`, `[2] nombres`, `[3] género`, `[4] DNI`,
`[6] fecha de nacimiento`. También pueden aparecer campos concatenados después;
no rechazar el registro si los campos principales son válidos.

## Validación y fallback

La validación del DNI es estricta: `/^\d{7,8}$/`. Si el campo viene como
`M4998303` o `F6173332`, quitar solamente la letra inicial y volver a validar.
Como último recurso: primero buscar `[A-Z]\d{7,8}`, luego grupos de 7 u 8
dígitos y preferir un grupo de 8. No elegir números largos de trámite sobre un
DNI ubicado por estructura.

Si no hay DNI válido, devolver `null` o un resultado inválido explícito. No
inventar datos a partir de cualquier número de la cadena.

## Fechas

Normalizar fechas a ISO: `DD/MM/YYYY`, `DD-MM-YYYY` y `DDMMYYYY` deben producir
`YYYY-MM-DD`. Para años de dos dígitos: `51..99` significa `19xx` y `00..50`
significa `20xx`. El comportamiento actual de este proyecto también normaliza
la fecha del QR nuevo a ISO; si la otra app necesita la representación cruda,
conservarla en un campo separado (`birthDateRaw`).

## Contrato de integración

```ts
function processScan(rawScan: string): ParsedIdentity | null {
  const raw = rawScan.trim();
  const parsed = parseDniScan(raw);
  const dni = parsed?.dni || extractDniFromScan(raw);
  if (!dni) return null;

  return {
    dni,
    firstName: parsed?.firstName ?? "",
    lastName: parsed?.lastName ?? "",
    gender: parsed?.gender ?? "",
    birthDate: parsed?.birthDate ?? "",
    rawScan: raw,
  };
}
```

Después de esta función, la otra aplicación puede buscar o crear el usuario,
completar datos desde su API y aplicar sus reglas de negocio. No mezclar esas
reglas con el parser.

## Captura con lector físico

Si el lector funciona como keyboard wedge, acumular caracteres y procesar al
recibir `Enter`. Conviene usar un input oculto enfocado y el evento `input`,
porque los eventos globales pueden perder caracteres AltGr (`@` y `²`).

- iniciar el estado tras 3 caracteres en hasta 120 ms;
- limpiar un buffer incompleto tras 300 ms sin actividad;
- aceptar al recibir `Enter` con más de 20 caracteres;
- no robar foco mientras el usuario escribe en un input real;
- ignorar duplicados consecutivos del mismo DNI.

Si la fuente es cámara o una librería QR, pasar la cadena decodificada
directamente al parser y omitir esta capa.

## Regresión mínima

Probar QR nuevo con JWT y separadores `@`, `"` y `²`; PDF417 estándar; código
viejo/pre-2012; cadenas concatenadas; DNI con prefijo de letra; fechas con
`/`, `-`, formato compacto y año de dos dígitos; trámite de 9-11 dígitos junto
a un DNI de 7-8; y cadenas sin DNI válido.

La implementación de referencia está en `src/utils/dniParser.ts` y sus
ejemplos ejecutables en `src/utils/dniParser.test.ts`.

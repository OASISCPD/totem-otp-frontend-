/**
 * Copia tito-printer.js desde printer-tito-library (repo aparte) al bundle del front.
 * Ejecutar: npm run sync-tito-printer
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const source = resolve(root, "printer-tito-library/tito-printer.js");
const target = resolve(here, "../public/gen2/tito-printer.js");

if (!existsSync(source)) {
  console.error(
    "[sync-tito-printer] Falta printer-tito-library/tito-printer.js\n" +
      "Cloná: git clone https://github.com/OASISCPD/printer-tito-library.git printer-tito-library",
  );
  process.exit(1);
}

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log("[sync-tito-printer] OK → frontend/public/gen2/tito-printer.js");
export type Gen2PrinterStatus = {
  code: string;
  mensaje: string;
  f4?: number;
  f6?: number;
};

export type Gen2PrintResult = {
  code: string;
  mensaje: string;
};

export type Gen2Ticket = {
  barcode: string;
  casino: string;
  salaLabel: string;
  sala: string;
  tipo: string;
  terminal: string;
  fecha: string;
  hora: string;
  nro: string;
  importe: string;
  importeTxt: string;
  vigencia: string;
  maquina: string;
  pie: string;
};

export type Gen2PrinterApi = {
  init?: () => void;
  /** Terminal Gen2 (ej. 9). La librería nueva detecta baud/firmware al conectar. */
  conectar: (terminalId?: string) => Promise<boolean>;
  obtenerEstado: (terminal: string) => Promise<Gen2PrinterStatus>;
  imprimirTicket: (ticket: Gen2Ticket) => Promise<Gen2PrintResult>;
  desconectar: () => Promise<void>;
};

declare global {
  interface Window {
    titoPrinter?: Gen2PrinterApi;
  }
}

const DEFAULT_TERMINAL_ID = "9";
let loadPromise: Promise<Gen2PrinterApi> | null = null;
let cachedGen2Printer: Gen2PrinterApi | null = null;

export type Gen2DiagnosticStep = {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
};

export type Gen2PrinterDiagnosticReport = {
  ok: boolean;
  terminalId: string;
  steps: Gen2DiagnosticStep[];
  status?: Gen2PrinterStatus;
};

function getTerminalId(): string {
  return String(import.meta.env.VITE_GEN2_TERMINAL_ID || DEFAULT_TERMINAL_ID).trim();
}

/** Web Serial solo existe en contexto seguro (HTTPS o localhost/127.0.0.1). */
function getWebSerialSupportDetail(): { ok: boolean; detail: string } {
  if (typeof navigator === "undefined") {
    return { ok: false, detail: "Sin objeto navigator (no es un navegador)." };
  }
  if ("serial" in navigator) {
    return { ok: true, detail: "El navegador expone navigator.serial." };
  }

  const ua = navigator.userAgent;
  const looksChromeOrEdge = /Chrome|Chromium|Edg\//i.test(ua) && !/Firefox/i.test(ua);
  if (typeof window !== "undefined" && !window.isSecureContext && looksChromeOrEdge) {
    const origin =
      typeof location !== "undefined" ? `${location.protocol}//${location.host}` : "esta URL";
    return {
      ok: false,
      detail:
        `Chrome/Edge sí soportan Web Serial, pero esta pestaña no es «contexto seguro» (${origin}). ` +
        "Por HTTP con IP (ej. http://10.x.x.x:5173) el navegador oculta navigator.serial. " +
        "Probá https://… en el dev server, http://localhost:5173 en el mismo PC, o el tótem con HTTPS.",
    };
  }

  return {
    ok: false,
    detail: "Web Serial no disponible. Usá Chrome o Edge en el tótem, con HTTPS o localhost.",
  };
}

async function waitForPrinterApi(timeoutMs = 5000): Promise<Gen2PrinterApi> {
  const startedAt = Date.now();
  while (!window.titoPrinter && Date.now() - startedAt < timeoutMs) {
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }

  if (!window.titoPrinter) {
    throw new Error("La librería Gen2 no expuso window.titoPrinter.");
  }

  return window.titoPrinter;
}

export function loadGen2Printer(): Promise<Gen2PrinterApi> {
  if (window.titoPrinter) {
    window.titoPrinter.init?.();
    return Promise.resolve(rememberGen2Printer(window.titoPrinter));
  }

  if (loadPromise) return loadPromise;

  loadPromise = new Promise<Gen2PrinterApi>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-gen2-printer="true"]',
    );
    const script = existingScript ?? document.createElement("script");
    let timeoutId: number | null = null;

    const finish = (error?: Error) => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (error) {
        loadPromise = null;
        reject(error);
        return;
      }
      void waitForPrinterApi().then(resolve).catch((reason) => {
        loadPromise = null;
        reject(reason);
      });
    };

    script.dataset.gen2Printer = "true";
    // Script clásico (no ES module): define window.titoPrinter al evaluar.
    script.async = false;
    script.onload = () => {
      window.setTimeout(() => {
        if (window.titoPrinter) finish();
        else finish(new Error("La librería Gen2 no expuso window.titoPrinter."));
      }, 0);
    };
    script.onerror = () => finish(new Error("No se pudo cargar la librería Gen2."));

    if (!existingScript) {
      const base = import.meta.env.BASE_URL ?? "/";
      const normalizedBase = base.endsWith("/") ? base : `${base}/`;
      script.src = `${normalizedBase}gen2/tito-printer.js`;
      document.head.appendChild(script);
    } else if (window.titoPrinter) {
      finish();
      return;
    }

    timeoutId = window.setTimeout(
      () => finish(new Error("La librería Gen2 tardó demasiado en cargar.")),
      15_000,
    );
  });

  return loadPromise;
}

export async function diagnoseGen2Printer(): Promise<Gen2PrinterStatus> {
  const report = await runGen2PrinterDiagnostic();
  if (!report.status) {
    throw new Error(report.steps.find((step) => !step.ok)?.detail || "Diagnóstico fallido.");
  }
  return report.status;
}

/** Diagnóstico completo (Web Serial, script Gen2, puerto y estado TITO). Invocar desde un click. */
export async function runGen2PrinterDiagnostic(): Promise<Gen2PrinterDiagnosticReport> {
  const terminalId = getTerminalId();
  const steps: Gen2DiagnosticStep[] = [];

  const push = (id: string, label: string, ok: boolean, detail: string) => {
    steps.push({ id, label, ok, detail });
  };

  const serialCheck = getWebSerialSupportDetail();
  const serialSupported = serialCheck.ok;
  push("web_serial", "Web Serial (Chrome/Edge)", serialSupported, serialCheck.detail);

  if (!serialSupported) {
    return { ok: false, terminalId, steps };
  }

  let authorizedPorts = 0;
  try {
    const serialNav = navigator as Navigator & {
      serial?: { getPorts: () => Promise<unknown[]> };
    };
    const ports = (await serialNav.serial?.getPorts()) ?? [];
    authorizedPorts = ports.length;
    push(
      "authorized_ports",
      "Puertos serial autorizados",
      authorizedPorts > 0,
      authorizedPorts > 0
        ? `${authorizedPorts} puerto(s) ya autorizado(s) para este sitio.`
        : "Ningún puerto autorizado aún. Al conectar debería abrirse el diálogo de selección USB.",
    );
  } catch (error) {
    push(
      "authorized_ports",
      "Puertos serial autorizados",
      false,
      error instanceof Error ? error.message : "No se pudo listar puertos.",
    );
  }

  let printer: Gen2PrinterApi | null = null;
  try {
    printer = await connectGen2Printer();
    push(
      "connect",
      "Conexión USB",
      true,
      "Puerto serial abierto y librería Gen2 cargada.",
    );
  } catch (error) {
    push(
      "connect",
      "Conexión USB",
      false,
      error instanceof Error ? error.message : "No se pudo conectar.",
    );
    console.warn("[Gen2] Diagnóstico: falló conexión", error);
    return { ok: false, terminalId, steps };
  }

  let status: Gen2PrinterStatus | undefined;
  try {
    status = await printer.obtenerEstado(terminalId);
    const ready = String(status.code ?? "").trim().toLowerCase() === "listo";
    push(
      "status",
      "Estado impresora",
      ready,
      `${status.code}: ${status.mensaje}`,
    );
  } catch (error) {
    push(
      "status",
      "Estado impresora",
      false,
      error instanceof Error ? error.message : "No se pudo consultar estado.",
    );
  }

  const ok = steps.every((step) => step.ok);
  console.info("[Gen2] Diagnóstico de impresora", { terminalId, ok, steps, status });
  return { ok, terminalId, steps, status };
}

/**
 * Debe invocarse directamente desde el gesto del usuario, antes de cualquier
 * fetch. Web Serial puede rechazar requestPort si se pierde esa activación.
 */
export function getGen2ConnectionErrorMessage(): string {
  return "¡Tuvimos un inconveniente al imprimir tu ticket! Por favor, acercate a nuestro equipo para que podamos ayudarte.";
}

const GEN2_CONNECT_MAX_ATTEMPTS = 3;
const GEN2_CONNECT_RETRY_DELAY_MS = 900;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Hasta N intentos de carga + USB (desde gesto de usuario en confirmación). */
export async function connectGen2PrinterWithRetries(
  attempts = GEN2_CONNECT_MAX_ATTEMPTS,
): Promise<Gen2PrinterApi> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      if (attempt > 1) {
        await disconnectGen2Printer().catch(() => undefined);
        await delay(GEN2_CONNECT_RETRY_DELAY_MS);
      }
      return await connectGen2Printer();
    } catch (error) {
      lastError = error;
      console.warn(`[Gen2] Conexión intento ${attempt}/${attempts}`, error);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(getGen2ConnectionErrorMessage());
}

export async function ensureGen2PrinterConnected(): Promise<Gen2PrinterApi | null> {
  try {
    return await connectGen2PrinterWithRetries();
  } catch (error) {
    console.error("[Gen2] Sin impresora tras reintentos", error);
    return null;
  }
}

function rememberGen2Printer(printer: Gen2PrinterApi): Gen2PrinterApi {
  cachedGen2Printer = printer;
  return printer;
}

async function invokeConectar(printer: Gen2PrinterApi): Promise<boolean> {
  const terminal = getTerminalId();
  const conectar = printer.conectar as (
    terminalId?: string,
  ) => Promise<boolean>;
  const result = await conectar(terminal);
  return result === true;
}

export async function connectGen2Printer(): Promise<Gen2PrinterApi> {
  const terminalId = getTerminalId();
  const alreadyLoaded = cachedGen2Printer ?? window.titoPrinter;
  if (alreadyLoaded) {
    const connected = await invokeConectar(alreadyLoaded);
    if (!connected) {
      throw new Error(
        `No se pudo conectar a la impresora TITO (terminal ${terminalId}). ` +
          "Cerrá otras pestañas que usen el puerto serial, elegí el dispositivo USB en el diálogo o autorizá el puerto en este origen (:5173 / :3045).",
      );
    }
    return rememberGen2Printer(alreadyLoaded);
  }

  const printer = await loadGen2Printer();
  const connected = await invokeConectar(printer);
  if (!connected) {
    throw new Error(
      `No se pudo conectar a la impresora TITO (terminal ${terminalId}). ` +
        "Cerrá otras pestañas que usen el puerto serial, elegí el dispositivo USB en el diálogo o autorizá el puerto en este origen (:5173 / :3045).",
    );
  }
  return rememberGen2Printer(printer);
}

export function getGen2Printer(): Gen2PrinterApi | null {
  return cachedGen2Printer ?? window.titoPrinter ?? null;
}

export function getGen2TerminalId(): string {
  return getTerminalId();
}

export async function disconnectGen2Printer(): Promise<void> {
  const printer = getGen2Printer();
  if (!printer) return;
  await printer.desconectar();
  cachedGen2Printer = null;
}

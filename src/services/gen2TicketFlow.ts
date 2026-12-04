import {
  disconnectGen2Printer,
  getGen2Printer,
  getGen2TerminalId,
  type Gen2PrinterApi,
} from "./gen2Printer";
import { mapGen2Ticket } from "./mapGen2Ticket";
import {
  confirmTicketPrintForVoucher,
  requestTicketForVoucher,
} from "./ticketEndpoints";
import {
  hasTicketPrintPayload,
  normalizeTicketParaImprimir,
} from "./normalizeTicketParaImprimir";
import {
  normalizeGen2PrinterCode,
  userMessageForGen2PrinterCode,
} from "./gen2TicketFlowMessages";
import type { Gen2PrintResult, Gen2Ticket } from "./gen2Printer";
import {
  buildTitoTicketDisplay,
  type TitoTicketDisplayFields,
} from "./titoTicketDisplay";

export type Gen2TicketFlowOutcome = "committed" | "rolled_back" | "failed";

const PRINT_RETRY_ATTEMPTS = 3;
const PRINT_RETRY_DELAY_MS = 800;

function isPrinterReady(code?: string): boolean {
  const normalized = normalizeGen2PrinterCode(code);
  return normalized === "listo";
}

function isPrinted(code?: string): boolean {
  return normalizeGen2PrinterCode(code) === "impreso";
}

async function imprimirTicketConReintentos(
  printer: Gen2PrinterApi,
  ticket: Gen2Ticket,
  terminalId: string,
): Promise<Gen2PrintResult> {
  let last: Gen2PrintResult = { code: "error", mensaje: "Sin intento de impresión" };
  for (let attempt = 1; attempt <= PRINT_RETRY_ATTEMPTS; attempt++) {
    if (attempt > 1) {
      await new Promise((resolve) => window.setTimeout(resolve, PRINT_RETRY_DELAY_MS));
      const status = await printer.obtenerEstado(terminalId);
      if (!isPrinterReady(status.code)) {
        console.warn("[Gen2] Impresora no lista en reintento", status);
        last = { code: status.code, mensaje: status.mensaje };
        break;
      }
    }
    last = await printer.imprimirTicket(ticket);
    const code = normalizeGen2PrinterCode(last.code);
    console.info(`[Gen2] Intento de impresión ${attempt}/${PRINT_RETRY_ATTEMPTS}`, last);
    if (isPrinted(code)) return last;
    if (code !== "impresora_inactiva" && code !== "timeout") return last;
  }
  return last;
}

export type Gen2TicketFlowResult = {
  ok: boolean;
  outcome: Gen2TicketFlowOutcome;
  code: string;
  message: string;
  ticketDisplay?: TitoTicketDisplayFields;
};

export async function printVoucherTicket(
  qrVoucher: string,
  printer: Gen2PrinterApi = getGen2Printer() as Gen2PrinterApi,
): Promise<Gen2TicketFlowResult> {
  if (!printer) {
    throw new Error("La impresora de TITO no está conectada.");
  }

  let pendingGenerated = false;
  let closureAttempted = false;
  try {
    const generated = await requestTicketForVoucher(qrVoucher);
    pendingGenerated = generated.estado_voucher === "PENDIENTE_IMPRESION";

    const printPayload = normalizeTicketParaImprimir(generated);
    if (!hasTicketPrintPayload(printPayload)) {
      throw new Error(
        "El backend no devolvió datos suficientes para imprimir el ticket.",
      );
    }

    const ticketDisplay = buildTitoTicketDisplay(generated, printPayload);
    const ticket = mapGen2Ticket(printPayload);
    const status = await printer.obtenerEstado(getGen2TerminalId());
    console.info("[Gen2] Estado antes de imprimir", status);
    if (!isPrinterReady(status.code)) {
      if (pendingGenerated) {
        closureAttempted = true;
        await confirmTicketPrintForVoucher(qrVoucher, "rollback");
        pendingGenerated = false;
      }
      return {
        ok: false,
        outcome: "rolled_back",
        code: status.code,
        message: userMessageForGen2PrinterCode(status.code, status.mensaje),
        ticketDisplay,
      };
    }

    const printed = await imprimirTicketConReintentos(
      printer,
      ticket,
      getGen2TerminalId(),
    );
    console.info("[Gen2] Resultado de impresión", printed);
    const action = isPrinted(printed.code) ? "commit" : "rollback";
    closureAttempted = true;
    await confirmTicketPrintForVoucher(qrVoucher, action);
    pendingGenerated = false;

    if (action === "commit") {
      return {
        ok: true,
        outcome: "committed",
        code: printed.code,
        message: "Ticket impreso y confirmado.",
        ticketDisplay,
      };
    }

    return {
      ok: false,
      outcome: "rolled_back",
      code: printed.code,
      message: userMessageForGen2PrinterCode(printed.code, printed.mensaje),
      ticketDisplay,
    };
  } catch (error) {
    if (pendingGenerated && !closureAttempted) {
      try {
        await confirmTicketPrintForVoucher(qrVoucher, "rollback");
      } catch (rollbackError) {
        console.error("[Gen2] No se pudo hacer rollback del ticket", rollbackError);
      }
    }
    throw error;
  }
}

export function mergeTicketDisplayIntoVoucher<T extends Record<string, unknown>>(
  voucher: T,
  result: Gen2TicketFlowResult,
): T & Partial<TitoTicketDisplayFields> {
  if (!result.ticketDisplay) return voucher;
  return { ...voucher, ...result.ticketDisplay };
}

export async function disconnectAfterGen2Flow(): Promise<void> {
  try {
    await disconnectGen2Printer();
  } catch (error) {
    console.warn("[Gen2] No se pudo desconectar la impresora", error);
  }
}

import React, { useEffect, useRef } from "react";
import { FaCircleCheck, FaCircleXmark, FaPrint, FaXmark } from "react-icons/fa6";
import type { Gen2PrinterDiagnosticReport } from "../services/gen2Printer";

type Gen2PrinterDiagnosticModalProps = {
  isOpen: boolean;
  isRunning: boolean;
  report: Gen2PrinterDiagnosticReport | null;
  errorMessage?: string | null;
  onClose: () => void;
  onRunAgain: () => void;
};

export const Gen2PrinterDiagnosticModal: React.FC<Gen2PrinterDiagnosticModalProps> = ({
  isOpen,
  isRunning,
  report,
  errorMessage,
  onClose,
  onRunAgain,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);
  if (!isOpen) return null;

  const overallOk = report?.ok && !errorMessage;

  return (
    <dialog ref={dialogRef} aria-labelledby="gen2-diagnostic-title" onCancel={(event) => { event.preventDefault(); onClose(); }} className="fixed inset-0 z-[110] m-0 flex h-screen w-screen max-h-none max-w-none items-center justify-center border-0 bg-black/70 p-6 backdrop-blur-sm">
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-navy-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <FaPrint className="text-2xl text-amber-400" aria-hidden />
            <h2 id="gen2-diagnostic-title" className="text-xl font-semibold text-white">
              Diagnóstico ticketera (Gen2)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
            aria-label="Cerrar"
          >
            <FaXmark className="text-2xl" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 custom-scrollbar">
          {isRunning && (
            <p className="text-lg text-white/80">Conectando y consultando estado…</p>
          )}

          {errorMessage && !isRunning && (
            <p className="mb-4 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-base text-red-100">
              {errorMessage}
            </p>
          )}

          {report && (
            <>
              <p
                className={`mb-4 text-lg font-medium ${overallOk ? "text-emerald-400" : "text-amber-300"}`}
              >
                {overallOk
                  ? "Impresora lista para imprimir tickets."
                  : "Hay problemas con la impresora o la conexión."}
                {report.terminalId ? ` Terminal Gen2: ${report.terminalId}.` : ""}
              </p>
              <ul className="space-y-3">
                {report.steps.map((step) => (
                  <li
                    key={step.id}
                    className="flex gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                  >
                    {step.ok ? (
                      <FaCircleCheck className="mt-0.5 shrink-0 text-xl text-emerald-400" />
                    ) : (
                      <FaCircleXmark className="mt-0.5 shrink-0 text-xl text-red-400" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-white">{step.label}</p>
                      <p className="text-sm leading-snug text-white/70">{step.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 px-6 py-4">
          <button
            type="button"
            onClick={onRunAgain}
            disabled={isRunning}
            className="rounded-xl bg-amber-500/90 px-5 py-2.5 text-base font-semibold text-black transition hover:bg-amber-400 disabled:opacity-50"
          >
            {isRunning ? "Probando…" : "Repetir test"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 px-5 py-2.5 text-base font-semibold text-white transition hover:bg-white/15"
          >
            Cerrar
          </button>
        </div>
      </div>
    </dialog>
  );
};

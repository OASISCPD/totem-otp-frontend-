import { useEffect, useRef } from "react";
import { FaIdCard, FaQrcode, FaCircleInfo } from "react-icons/fa6";
import { SCAN_CODE_LABELS, type RecognizedScan } from "../utils/scanCode";

export function ScanRecognitionModal({ scan, onClose }: { scan: RecognizedScan; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);
  const Icon = scan.type === "DNI" ? FaIdCard : scan.type === "UNKNOWN" ? FaCircleInfo : FaQrcode;

  return (
    <div className="help-modal-overlay fixed inset-0 z-[210] flex items-center justify-center p-6 md:p-16 bg-navy-950/80 backdrop-blur-xl">
      <dialog ref={dialogRef} aria-labelledby="scan-recognition-title" aria-describedby="scan-recognition-detail" onCancel={event => { event.preventDefault(); onClose(); }} style={{ position: "fixed", inset: 0, margin: "auto", height: "fit-content", maxHeight: "calc(100% - 128px)", width: "calc(100% - 128px)", overflowY: "auto" }} className="help-modal-panel flex max-w-4xl flex-col overflow-hidden rounded-[3rem] bg-navy-900">
        <div className="flex flex-col items-center px-10 py-16 md:px-20 text-center">
          <div className="help-modal-icon-shell mb-10 flex h-40 w-40 items-center justify-center rounded-full border border-brand-red/20 bg-brand-red/10">
            <Icon aria-hidden="true" className="text-brand-red text-7xl" />
          </div>
          <h2 id="scan-recognition-title" className="text-4xl md:text-5xl font-bold font-body text-white mb-6">{SCAN_CODE_LABELS[scan.type]}</h2>
          <p id="scan-recognition-detail" className="text-xl md:text-2xl font-body text-gray-300 mb-8">
            {scan.type === "UNKNOWN" ? "Este formato no coincide con un DNI ni con los QR de prueba." : "Lectura reconocida correctamente."}
          </p>
          <p className="help-modal-terminal-chip max-w-full max-h-52 overflow-y-auto break-all rounded-2xl px-6 py-4 mb-8 text-2xl font-mono text-brand-red">{scan.code}</p>
          <p className="text-xl text-gray-400 mb-10">{scan.type === "DNI" ? "Continuá para consultar tu DNI." : "Prueba de lectura. No se realizó ningún canje."}</p>
          <button autoFocus type="button" onClick={onClose} className="help-modal-close-btn kiosk-pressable kiosk-pressable--primary w-full h-24 rounded-[2rem] bg-brand-red text-white text-3xl font-bold">
            {scan.type === "DNI" ? "Continuar" : "Entendido"}
          </button>
        </div>
      </dialog>
    </div>
  );
}

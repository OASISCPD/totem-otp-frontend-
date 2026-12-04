import { FaArrowLeft, FaArrowRight, FaCheck, FaIdCard, FaTicket } from "react-icons/fa6";
import { CountdownTimer } from "../components/CountdownTimer";
import { SCAN_CODE_LABELS } from "../utils/scanCode";
import type { QrMockFlow } from "../utils/qrMockFlow";

interface QrMockFlowScreenProps {
  flow: QrMockFlow;
  participantName: string;
  onConfirm: () => void;
  onClose: () => void;
  secondsLeft?: number;
  isLingering?: boolean;
}

export function QrMockFlowScreen({ flow, participantName, onConfirm, onClose, secondsLeft, isLingering }: QrMockFlowScreenProps) {
  const isTicket = flow.scan.type === "QR_TICKET";
  const awaitingDni = flow.phase === "AWAITING_DNI";
  const done = flow.phase === "DONE";
  const title = awaitingDni ? "Ahora escaneá tu DNI" : done ? (isTicket ? "Ingreso de prueba registrado" : "Canje de prueba completado") : (isTicket ? "Confirmá tu ingreso" : "Canjeá tu premio");

  return (
    <div className="kiosk-page confirmation-screen overflow-x-hidden">
      <div className="confirmation-header flex items-center justify-between mb-8 h-[132px] z-10 shrink-0">
        <button type="button" onClick={onClose} aria-label="Volver al inicio" className="confirmation-back-btn kiosk-back-btn"><FaArrowLeft className="text-5xl text-white" /></button>
        <CountdownTimer secondsLeft={secondsLeft} isLingering={isLingering} onClearScanData={onClose} hasScanData />
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col justify-center gap-10 py-12">
        <h1 className="confirmation-title kiosk-confirm-title text-center text-5xl md:text-6xl font-black leading-tight">{title}</h1>
        <p className="raffle-greeting-subtitle text-center text-2xl md:text-3xl">
          {awaitingDni ? (isTicket ? "Leímos tu entrada. Identificate para continuar con el ingreso." : "Leímos tu código de premio. Identificate para continuar con el canje.") : "Demostración · No se registra una operación real."}
        </p>
        <div className="confirmation-prize-panel kiosk-confirm-prize-panel flex flex-col items-center gap-8 px-10 py-12">
          {done ? <FaCheck aria-hidden="true" className="text-7xl text-brand-red" /> : awaitingDni ? <FaIdCard aria-hidden="true" className="text-7xl text-brand-red" /> : <FaTicket aria-hidden="true" className="text-7xl text-brand-red" />}
          {awaitingDni ? <p className="confirmation-info-value kiosk-confirm-value text-center">Acercá tu DNI al lector.</p> : (
            <>
              <div className="confirmation-info-card kiosk-confirm-info-card w-full"><div className="min-w-0"><p className="confirmation-info-label kiosk-confirm-label">Participante</p><p className="confirmation-info-value kiosk-confirm-value">{participantName.trim() || "Participante"}</p><p className="raffle-greeting-subtitle text-2xl">DNI {flow.dni}</p></div></div>
              <div className="confirmation-info-card kiosk-confirm-info-card w-full"><div className="min-w-0"><p className="confirmation-info-label kiosk-confirm-label">{isTicket ? "Evento o show" : "Premio"}</p><p className="confirmation-info-value kiosk-confirm-value">{isTicket ? "Evento de prueba · 1 ingreso" : "Premio de prueba"}</p></div></div>
            </>
          )}
          <div className="w-full min-w-0 text-center"><p className="confirmation-info-label kiosk-confirm-label">{SCAN_CODE_LABELS[flow.scan.type]}</p><p className="confirmation-info-value kiosk-confirm-value break-all">{flow.scan.code}</p></div>
          <p className="raffle-greeting-subtitle text-center text-xl md:text-2xl">{awaitingDni ? "Prueba: la pertenencia del código al DNI se simula." : done ? "Podés volver al inicio para probar otro código." : "El vínculo entre este código y tu DNI se simula en esta prueba."}</p>
        </div>
      </div>
      {!awaitingDni && <button type="button" onClick={done ? onClose : onConfirm} className="confirmation-confirm-btn kiosk-confirm-cta kiosk-cta-with-loader shrink-0">
        <span className="confirmation-confirm-label text-3xl md:text-4xl font-black uppercase tracking-[0.08em]">{done ? "Volver al inicio" : isTicket ? "Registrar ingreso" : "Canjear premio"}</span><FaArrowRight aria-hidden="true" className="confirmation-confirm-icon text-3xl md:text-4xl" />
      </button>}
    </div>
  );
}

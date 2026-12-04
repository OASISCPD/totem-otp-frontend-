import {
  FaArrowLeft,
  FaArrowRight,
  FaCheck,
  FaTicket,
  FaUser,
} from "react-icons/fa6";
import { CountdownTimer } from "../components/CountdownTimer";
import { useTapCooldown } from "../hooks/useTapCooldown";
import type { ShowsTicketQrData } from "../services/showsTicketApi";
import { SCAN_CODE_LABELS } from "../utils/scanCode";

export interface QrTicketCheckInViewModel {
  ticketCode: string;
  awaitingParticipantDni: boolean;
  /** Respuesta GET /shows/ticket cuando estado EMITIDO. */
  showsTicket?: ShowsTicketQrData;
}

interface QrTicketCheckInScreenProps {
  session: QrTicketCheckInViewModel;
  participantName: string;
  participantDni?: string;
  onConfirm: () => void;
  onCancel: () => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  secondsLeft?: number;
  isLingering?: boolean;
}

const MOCK_EVENT_LABEL = "Check-in · ingreso demo";

export function QrTicketCheckInScreen({
  session,
  participantName,
  participantDni,
  onConfirm,
  onCancel,
  onClearScanData,
  hasScanData,
  secondsLeft,
  isLingering,
}: QrTicketCheckInScreenProps) {
  const backTap = useTapCooldown();
  const confirmTap = useTapCooldown(1000);
  const { ticketCode, awaitingParticipantDni } = session;
  const canRegister = !awaitingParticipantDni && Boolean(participantDni?.trim());

  return (
    <div className="kiosk-page confirmation-screen overflow-x-hidden">
      <header className="confirmation-header flex items-center justify-between mb-8 h-[132px] z-10 shrink-0">
        <button
          type="button"
          onClick={() => backTap.runWithCooldown(onCancel)}
          data-cooldown={backTap.isCoolingDown ? "true" : undefined}
          aria-label="Volver al inicio"
          className="confirmation-back-btn kiosk-back-btn"
        >
          <FaArrowLeft className="text-5xl text-white" />
        </button>
        <div className="flex justify-end">
          <CountdownTimer
            secondsLeft={secondsLeft}
            isLingering={isLingering}
            onClearScanData={onClearScanData}
            hasScanData={hasScanData}
          />
        </div>
      </header>

      <div className="confirmation-main flex-1 min-h-0 relative z-10 px-4 pt-2 md:pt-4 w-full max-w-full overflow-y-auto custom-scrollbar pr-4 kiosk-bottom-safe">
        <div className="confirmation-layout flex min-h-full w-full flex-col items-center justify-start">
          <section className="confirmation-summary-column w-full shrink-0">
            <h1 className="confirmation-title text-center mb-4 md:mb-6 leading-[1.08] w-full shrink-0">
              <span className="confirmation-title-line-primary block text-4xl md:text-[64px] font-black tracking-tight leading-[1.06]">
                Revisá tus datos y
              </span>
              <span className="confirmation-title-line-secondary block text-4xl md:text-[64px] font-black tracking-tight leading-[1.06] mt-1 md:mt-2">
                Confirmá tu ingreso
              </span>
            </h1>
            <p className="text-center text-lg md:text-xl font-bold text-white/70 mb-8 md:mb-10 tracking-wide">
              Check-in demo · sin operación real
            </p>

            <div className="confirmation-info-list w-full flex flex-col gap-6 mb-8 shrink-0">
              <div
                className={`confirmation-info-card kiosk-confirm-info-card${
                  awaitingParticipantDni
                    ? " confirmation-info-card--awaiting-dni"
                    : ""
                }`}
              >
                <div
                  className={`confirmation-info-icon kiosk-confirm-info-icon${
                    awaitingParticipantDni
                      ? " confirmation-info-icon--awaiting-dni"
                      : ""
                  }`}
                >
                  <FaUser className="text-2xl md:text-3xl text-white" />
                </div>
                <div className="text-left min-w-0">
                  <span className="confirmation-info-label kiosk-confirm-label">
                    Participante
                  </span>
                  {awaitingParticipantDni ? (
                    <div
                      className="confirmation-awaiting-dni-copy"
                      aria-live="polite"
                    >
                      <p className="confirmation-awaiting-dni-copy__primary kiosk-confirm-value">
                        Esperando DNI…
                      </p>
                      <p className="confirmation-awaiting-dni-copy__secondary">
                        Lectura de documento en curso
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="confirmation-info-value kiosk-confirm-value">
                        {participantName.trim() || "Participante"}
                      </p>
                      {participantDni ? (
                        <p className="raffle-greeting-subtitle text-xl md:text-2xl mt-1">
                          DNI {participantDni}
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
              </div>

              <div className="confirmation-info-card kiosk-confirm-info-card">
                <div className="confirmation-info-icon kiosk-confirm-info-icon">
                  <FaTicket className="text-2xl md:text-3xl text-white" />
                </div>
                <div className="text-left min-w-0">
                  <span className="confirmation-info-label kiosk-confirm-label">
                    Evento o show
                  </span>
                  <p className="confirmation-info-value kiosk-confirm-value">
                    {MOCK_EVENT_LABEL}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="confirmation-prize-column w-full min-w-0">
            <div className="confirmation-prize-panel kiosk-confirm-prize-panel">
              <h3 className="confirmation-prize-heading text-center text-[2.55rem] md:text-[2.9rem] font-black tracking-tight text-brand-red mb-7">
                Tu entrada
              </h3>
              <div className="confirmation-prize-body flex flex-col gap-6 max-w-full min-h-0">
                <div className="confirmation-prize-list flex flex-col gap-5 w-full">
                  <div className="confirmation-prize-option kiosk-confirm-prize-option confirmation-prize-option--selected w-full">
                    <div className="confirmation-prize-option-content flex items-center gap-7 min-w-0 w-full">
                      <div className="confirmation-prize-option-icon kiosk-confirm-prize-option-icon bg-brand-red">
                        <FaCheck className="text-4xl text-white" />
                      </div>
                      <p className="confirmation-prize-option-label text-3xl md:text-4xl font-black uppercase tracking-tight leading-tight break-all text-white">
                        {ticketCode}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-center text-lg md:text-xl font-semibold text-white/65 px-2">
                  {SCAN_CODE_LABELS.QR_TICKET} · código leído
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="confirmation-mobile-cta mt-auto space-y-6 relative z-10 px-4 w-full max-w-full kiosk-bottom-safe">
        {awaitingParticipantDni ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="confirmation-confirm-btn confirmation-confirm-btn--awaiting-dni kiosk-confirm-cta w-full"
          >
            <span className="confirmation-confirm-label confirmation-confirm-label--awaiting-dni text-3xl md:text-4xl font-black uppercase tracking-[0.08em]">
              Escanear documento…!!
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => confirmTap.runWithCooldown(onConfirm)}
            data-cooldown={confirmTap.isCoolingDown ? "true" : undefined}
            disabled={!canRegister || confirmTap.isCoolingDown}
            className="confirmation-confirm-btn kiosk-confirm-cta kiosk-cta-with-loader w-full"
          >
            <span className="confirmation-confirm-label text-3xl md:text-4xl font-black uppercase tracking-[0.08em]">
              Registrar ingreso
            </span>
            <FaArrowRight className="confirmation-confirm-icon text-3xl md:text-4xl" />
          </button>
        )}
      </div>
    </div>
  );
}

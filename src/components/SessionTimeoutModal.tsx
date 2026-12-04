import React from "react";
import { FaArrowRight, FaHourglassHalf } from "react-icons/fa6";

interface SessionTimeoutModalProps {
  isOpen: boolean;
  secondsLeft: number;
  onContinue: () => void;
}

export const SessionTimeoutModal: React.FC<SessionTimeoutModalProps> = ({
  isOpen,
  secondsLeft,
  onContinue,
}) => {
  if (!isOpen) return null;

  const countdownText = String(Math.max(0, secondsLeft));

  return (
    <dialog
      open
      className="session-timeout-modal-overlay fixed inset-0 z-[180] flex items-center justify-center p-6 md:p-16"
      aria-labelledby="session-timeout-title"
      aria-describedby="session-timeout-description"
    >
      <div className="session-timeout-modal-panel relative w-full max-w-[54rem] overflow-hidden rounded-[2.8rem] px-8 py-10 md:px-12 md:py-12">
        <div
          aria-hidden="true"
          className="session-timeout-modal-accent pointer-events-none absolute inset-0"
        />

        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="session-timeout-modal-icon-shell mb-8 flex h-24 w-24 md:h-28 md:w-28 items-center justify-center rounded-full border">
            <FaHourglassHalf className="text-4xl md:text-5xl" />
          </div>

          <div className="session-timeout-modal-chip mb-5 inline-flex items-center gap-3 rounded-full border px-5 py-2.5 text-sm md:text-base font-black uppercase tracking-[0.18em]">
            <span>Tiempo restante:</span>
            <span className="session-timeout-modal-chip-accent">
              {countdownText}s
            </span>
          </div>

          <h2
            id="session-timeout-title"
            className="session-timeout-modal-title text-4xl md:text-6xl font-black tracking-tight leading-[0.95]"
          >
            ¿Seguimos?
          </h2>

          <p
            id="session-timeout-description"
            className="session-timeout-modal-message mt-5 max-w-[38rem] text-xl md:text-2xl font-medium leading-relaxed"
          >
            Tu sesión está por finalizar. Tocá «Continuar» para seguir disfrutando de tus beneficios.
          </p>

          <div className="mt-10 w-full">
            <button
              type="button"
              onClick={onContinue}
              className="session-timeout-modal-continue-btn kiosk-pressable inline-flex min-h-[5.4rem] items-center justify-center gap-3 rounded-[1.8rem] px-8 text-xl md:text-2xl font-black active:scale-[0.985]"
            >
              <span>Continuar</span>
              <FaArrowRight className="text-2xl md:text-3xl" />
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};

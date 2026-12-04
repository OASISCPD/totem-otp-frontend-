import React from "react";
import { FaArrowLeft, FaCircleInfo } from "react-icons/fa6";

interface ErrorModalProps {
  message: string;
  onRetry: () => void;
  onBackToHome: () => void;
  isOpen: boolean;
}

export const ErrorModal: React.FC<ErrorModalProps> = ({
  message,
  onRetry,
  onBackToHome,
  isOpen,
}) => {
  if (!isOpen) return null;

  const normalizedMessage = String(message || "")
    .replace(/\s+/g, " ")
    .trim();

  const isGenericMessage =
    !normalizedMessage ||
    /ocurrio un problema|ocurri[oó] un problema|error critico|error crítico|error del sistema|error inesperado/i.test(
      normalizedMessage,
    );

  const displayMessage = isGenericMessage
    ? "No pudimos completar esta acción. Intenta nuevamente."
    : normalizedMessage;

  return (
    <div className="error-modal-overlay fixed inset-0 z-[100] flex items-center justify-center p-12 backdrop-blur-lg transition-opacity duration-300">
      <div className="error-modal-panel relative flex w-full max-w-[56rem] flex-col overflow-hidden rounded-[3rem] border border-brand-red/20 bg-navy-900 transform animate-in fade-in zoom-in duration-300 transition-opacity">
        <div className="flex items-center justify-between px-10 pt-10">
          <button
            type="button"
            onClick={onBackToHome}
            aria-label="Volver al menú principal"
            className="error-modal-back-btn group flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-[1.25rem] bg-white/5 text-white transition hover:bg-white/10 active:scale-95"
          >
            <div className="pointer-events-none">
              <FaArrowLeft className="text-4xl" />
            </div>
          </button>

        </div>

        <div className="flex flex-col px-14 py-16">
          <div className="flex flex-col items-center gap-10">
            <div className="error-modal-icon-shell mb-3 flex h-36 w-36 items-center justify-center rounded-full border">
              <FaCircleInfo className="error-modal-info-icon text-[5.5rem] font-black" />
            </div>

            <div className="flex flex-col items-center gap-6 text-center">
              <p className="error-modal-message whitespace-pre-line px-10 text-[1.9rem] leading-relaxed text-white/85">
                {displayMessage}
              </p>
            </div>

            <div className="mt-12 w-full space-y-6">
              <button
                type="button"
                onClick={onRetry}
                className="error-modal-retry-btn group relative h-28 w-full overflow-hidden rounded-[2.1rem] border-2 border-white/12 bg-brand-red text-[2rem] text-white transition-transform active:scale-[0.985] active:opacity-90"
              >
                <div className="pointer-events-none relative z-10">Intentar nuevamente</div>
              </button>
              <button
                type="button"
                onClick={onBackToHome}
                className="error-modal-secondary-btn group w-full py-5 text-xl text-gray-500 underline decoration-2 underline-offset-[10px] transition-colors hover:text-white"
              >
                <div className="pointer-events-none">Volver al menú principal</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

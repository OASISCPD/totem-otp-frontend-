import React, { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { FaCircleCheck, FaCircleXmark, FaFileLines } from "react-icons/fa6";
import { useTapCooldown } from "../hooks/useTapCooldown";

interface TermsModalProps {
  isOpen: boolean;
  title: string;
  content: string;
  onAccept: () => void;
  onReject: () => void;
}

export const TermsModal: React.FC<TermsModalProps> = ({
  isOpen,
  title,
  content,
  onAccept,
  onReject,
}) => {
  const [isExiting, setIsExiting] = useState(false);
  const exitTimeoutRef = useRef<number | null>(null);
  const rejectTap = useTapCooldown();
  const acceptTap = useTapCooldown();

  const handleAction = useCallback(
    (callback: () => void) => {
      if (isExiting) return;
      if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
      setIsExiting(true);
      exitTimeoutRef.current = window.setTimeout(() => {
        callback();
        exitTimeoutRef.current = null;
        setIsExiting(false);
      }, 500);
    },
    [isExiting],
  );

  useEffect(
    () => () => {
      if (exitTimeoutRef.current) clearTimeout(exitTimeoutRef.current);
    },
    [],
  );

  const onEscapeAction = useEffectEvent(() => {
    handleAction(onReject);
  });

  useEffect(() => {
    if (!isOpen || isExiting) return;

    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onEscapeAction();
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [isOpen, isExiting]);

  if (!isOpen && !isExiting) return null;

  return (
    <div
      className={`terms-modal-overlay fixed inset-0 z-[100] flex items-center justify-center p-6 md:p-16 bg-black/56 ${isExiting ? "animate-overlay-hide" : "animate-overlay-show"} ${isExiting ? "pointer-events-none" : ""}`}
    >
      <dialog
        open
        className={`terms-modal-panel relative flex h-[74vh] w-full max-w-4xl flex-col overflow-hidden rounded-[1.5rem] md:h-[84vh] md:rounded-[3rem] transform ${isExiting ? "animate-content-hide" : "animate-content-show"}`}
        aria-label={title}
      >
        <div className="flex items-center justify-center px-6 py-4 md:px-12 md:py-6 min-h-[72px] md:min-h-[108px] shrink-0">
          <div className="flex items-center justify-center gap-3 text-center md:gap-4">
            <div className="terms-modal-icon-shell flex h-10 w-10 items-center justify-center rounded-[0.8rem] bg-brand-red/15 text-brand-red md:h-14 md:w-14 md:rounded-[1rem]">
              <FaFileLines className="text-xl md:text-3xl" />
            </div>
            <h2 className="terms-modal-title text-lg md:text-3xl font-black uppercase tracking-tight text-white font-display">
              {title}
            </h2>
          </div>
        </div>

        <div className="terms-modal-scroll flex-1 overflow-y-auto px-6 pt-8 pb-3 md:px-12 md:pt-12 md:pb-5 custom-scrollbar">
          <div className="terms-modal-content-wrap min-h-full flex items-center justify-center py-2 md:py-4">
            <div className="terms-modal-content text-sm md:text-xl font-medium leading-relaxed text-gray-300 whitespace-pre-wrap font-body">
              {content}
            </div>
          </div>
        </div>

        <div className="terms-modal-footer shrink-0 px-6 pt-3 pb-6 md:px-10 md:pt-5 md:pb-8">
          <div className="grid grid-cols-2 gap-4 md:gap-6">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                rejectTap.runWithCooldown(() => handleAction(onReject));
              }}
              data-cooldown={rejectTap.isCoolingDown ? "true" : undefined}
              className="terms-modal-reject-btn kiosk-pressable kiosk-pressable--surface group h-16 md:h-24 bg-[#1a1a1a] hover:bg-[#2a2a2a] shadow-[inset_0_2px_4px_rgba(255,255,255,0.05)] text-white rounded-[1rem] md:rounded-[1.5rem] font-black text-sm md:text-xl uppercase tracking-[0.14em] transition-colors font-display border border-white/20"
            >
              <div className="pointer-events-none flex items-center justify-center gap-4 w-full h-full">
                <FaCircleXmark className="text-lg md:text-3xl opacity-60" />
                Rechazar
              </div>
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                acceptTap.runWithCooldown(() => handleAction(onAccept));
              }}
              data-cooldown={acceptTap.isCoolingDown ? "true" : undefined}
              className="terms-modal-accept-btn kiosk-pressable kiosk-pressable--primary group h-16 md:h-24 bg-brand-red text-white rounded-[1rem] md:rounded-[1.5rem] font-black text-sm md:text-xl uppercase tracking-[0.14em] transition-colors font-display border border-white/20"
            >
              <div className="pointer-events-none flex items-center justify-center gap-4 w-full h-full">
                <FaCircleCheck className="text-lg md:text-3xl" />
                Aceptar
              </div>
            </button>
          </div>
          <p className="terms-modal-note mt-4 md:mt-6 text-center text-[11px] md:text-sm text-text-muted font-bold uppercase tracking-[0.15em] opacity-55">
            Debe aceptar para continuar con la inscripción
          </p>
        </div>
      </dialog>
    </div>
  );
};

import React, { useEffect, useEffectEvent } from "react";
import { useTapCooldown } from "../hooks/useTapCooldown";
import { FaQuestion } from "react-icons/fa6";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  terminalId: string;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  isOpen,
  onClose,
  terminalId,
}) => {
  const closeTap = useTapCooldown();
  const onCloseEscape = useEffectEvent(() => {
    onClose();
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseEscape();
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="help-modal-overlay fixed inset-0 z-[100] flex items-center justify-center p-6 md:p-16 bg-navy-950/80 backdrop-blur-xl animate-in fade-in duration-300 transition-opacity">
      <dialog
        open
        className="help-modal-panel relative flex w-full max-w-4xl flex-col overflow-hidden rounded-[3rem] md:rounded-[4rem] bg-navy-900 transform animate-in slide-in-from-bottom-10 duration-500 transition-transform"
        aria-label="Asistencia en camino"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center px-10 py-16 md:px-20 md:py-24 text-center">
          <div className="help-modal-icon-shell relative mb-10 md:mb-16 flex h-40 w-40 md:h-64 md:w-64 items-center justify-center rounded-full bg-brand-red/10 border border-brand-red/20">
            <FaQuestion className="text-brand-red text-7xl md:text-[120px] font-black" />
          </div>

          <h2 className="text-4xl md:text-7xl font-bold font-body text-white mb-6 md:mb-8 tracking-tight leading-[0.94]">
            Asistencia <br /> en Camino
          </h2>

          <p className="text-xl md:text-3xl font-medium font-body text-gray-300 mb-12 md:mb-20 leading-relaxed max-w-2xl">
            En breve llegará personal para asistir <br />
            Por favor, esperá en la terminal
          </p>

          <button
            type="button"
            onClick={() => closeTap.runWithCooldown(onClose)}
            data-cooldown={closeTap.isCoolingDown ? "true" : undefined}
            className="w-full h-24 md:h-32 bg-brand-red text-white rounded-[2rem] md:rounded-[2.5rem] font-bold text-2xl md:text-4xl help-modal-close-btn kiosk-pressable kiosk-pressable--primary transition-colors"
          >
            ENTENDIDO
          </button>

          <div className="mt-10 md:mt-16 flex flex-col items-center gap-2">
            <span className="text-[10px] md:text-sm font-semibold text-gray-400 tracking-[0.08em]">
              Código de Terminal
            </span>
            <div className="help-modal-terminal-chip px-6 py-2 md:px-10 md:py-4 bg-black/40 rounded-full border border-white/5">
              <span className="text-lg md:text-3xl font-mono font-black text-brand-red tracking-widest uppercase">
                {terminalId}
              </span>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
};

import React, { useState } from "react";
import { FaCircleCheck, FaCircleXmark, FaIdCard } from "react-icons/fa6";
import { useTapCooldown } from "../hooks/useTapCooldown";

interface ManualDniModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (dni: string) => Promise<boolean>;
  systemLabel: string;
}

export const ManualDniModal: React.FC<ManualDniModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  systemLabel,
}) => {
  const closeTap = useTapCooldown();
  const submitTap = useTapCooldown();
  const [dni, setDni] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isLoading) return;
    onClose();
    setDni("");
    setError("");
    setIsLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const didRun = submitTap.runWithCooldown(() => undefined);
    if (!didRun) return;

    if (!/^\d{7,8}$/.test(dni)) {
      setError("El DNI debe tener 7 u 8 dígitos");
      return;
    }

    setError("");
    setIsLoading(true);

    const minDelay = new Promise((resolve) => setTimeout(resolve, 1500));

    try {
      const [wasFound] = await Promise.all([onSubmit(dni), minDelay]);

      if (!wasFound) {
        setError("DNI no encontrado. Verifique e intente nuevamente.");
        setIsLoading(false);
        return;
      }

      onClose();
      setIsLoading(false);
      setDni("");
      setError("");
    } catch {
      setError("Error al procesar el DNI");
      setIsLoading(false);
    }
  };

  const isValidDniInput = /^\d{7,8}$/.test(dni);

  const handleBackdropKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClose();
    }
  };

  const handleInputRef = (node: HTMLInputElement | null) => {
    if (!node || !isOpen || isLoading) return;
    requestAnimationFrame(() => node.focus());
  };

  return (
    <div className="manual-dni-modal-overlay fixed inset-0 z-[100] flex items-center justify-center p-6 md:p-16 bg-black/60 backdrop-blur-lg animate-in fade-in duration-300 transition-opacity">
      <button
        type="button"
        className="absolute inset-0 z-0 cursor-default"
        aria-label="Cerrar ingreso manual"
        onClick={handleClose}
        onKeyDown={handleBackdropKeyDown}
      />

      <dialog
        open
        className="manual-dni-modal-panel relative z-10 flex w-full max-w-3xl flex-col overflow-hidden rounded-[2rem] md:rounded-[3rem] transform animate-in slide-in-from-bottom-10 duration-500 transition-transform"
        aria-label="Ingreso manual de DNI"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {isLoading && (
          <div className="manual-dni-loading-overlay absolute inset-0 z-[110] animate-in fade-in duration-300 transition-opacity">
            <div className="manual-dni-verifier h-full w-full">
              <div className="manual-dni-verifier__panel">
                <div className="manual-dni-verifier__orbital" aria-hidden="true">
                  <div className="manual-dni-verifier__ring manual-dni-verifier__ring--base" />
                  <div className="manual-dni-verifier__ring manual-dni-verifier__ring--pulse" />
                  <div className="manual-dni-verifier__ring manual-dni-verifier__ring--active" />
                  <div className="manual-dni-verifier__core">
                    <div className="manual-dni-verifier__chip">
                      <FaIdCard className="manual-dni-verifier__icon text-4xl md:text-5xl" />
                    </div>
                  </div>
                </div>

                <div className="manual-dni-verifier__copy">
                  <h3 className="manual-dni-verifier__title">Verificando</h3>
                  <p className="manual-dni-verifier__subtitle">{systemLabel}</p>
                </div>

                <div className="manual-dni-verifier__dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col items-center p-8 md:p-12 gap-8 md:gap-12">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="manual-dni-icon-shell h-20 w-20 md:h-24 md:w-24 rounded-3xl bg-brand-red/10 flex items-center justify-center mb-2">
              <FaIdCard className="text-4xl md:text-5xl text-brand-red" />
            </div>
            <h2 className="kiosk-typo-title text-3xl md:text-5xl uppercase text-white">
              Ingreso Manual
            </h2>
            <p className="kiosk-typo-subtitle text-lg md:text-2xl text-gray-400">
              Escriba su número de DNI sin puntos
            </p>
          </div>

          <form onSubmit={handleSubmit} className="w-full flex flex-col gap-8 md:gap-10">
            <div className="relative group">
              <input
                ref={handleInputRef}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={dni}
                aria-label="Número de DNI"
                onChange={(e) => {
                  setDni(e.target.value.replace(/\D/g, "").slice(0, 8));
                  setError("");
                }}
                disabled={isLoading}
                placeholder="Ej: 12345678"
                className="manual-dni-input w-full rounded-2xl border-2 border-white/10 px-8 py-6 text-center text-3xl font-black tracking-[0.2em] text-white outline-none transition-colors shadow-inner disabled:opacity-50 md:rounded-[2rem] md:py-8 md:text-6xl"
              />
              <div className="manual-dni-input-relief absolute inset-0 rounded-2xl md:rounded-[2rem] opacity-0 group-focus-within:opacity-100 transition-opacity pointer-events-none"></div>
            </div>

            {error && (
              <p className="text-error-red text-center text-lg md:text-xl font-bold animate-pulse">
                {error}
              </p>
            )}

            <div className="manual-dni-actions grid grid-cols-2 gap-4 md:gap-6">
              <button
                type="button"
                onClick={() => closeTap.runWithCooldown(handleClose)}
                disabled={isLoading}
                data-cooldown={closeTap.isCoolingDown ? "true" : undefined}
                className="manual-dni-cancel-btn manual-dni-cancel-btn--flat kiosk-btn-base transition-colors"
              >
                <div className="pointer-events-none flex items-center justify-center gap-3 w-full h-full">
                  <FaCircleXmark className="text-2xl opacity-60" />
                  Cancelar
                </div>
              </button>

              <button
                type="submit"
                disabled={!isValidDniInput || isLoading}
                data-cooldown={submitTap.isCoolingDown ? "true" : undefined}
                className={`manual-dni-confirm-btn terms-modal-accept-btn kiosk-btn-base kiosk-btn-primary group ${
                  isValidDniInput
                    ? "bg-brand-red text-white border-white/20"
                    : "manual-dni-confirm-btn--disabled cursor-not-allowed border-white/5 text-white/35"
                }`}
              >
                <div className="pointer-events-none flex items-center justify-center gap-3 w-full h-full">
                  <FaCircleCheck className="text-2xl" />
                  Confirmar
                </div>
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
};



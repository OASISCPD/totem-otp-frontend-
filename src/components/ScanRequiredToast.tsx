import React from "react";
import { FaIdCard } from "react-icons/fa6";

export const SCAN_REQUIRED_TOAST_MESSAGE =
  "¡Empecemos! Escaneá tu DNI o el QR de tu promoción para descubrir tus beneficios.";

type ScanRequiredToastProps = {
  visible: boolean;
};

export const ScanRequiredToast: React.FC<ScanRequiredToastProps> = ({
  visible,
}) => {
  if (!visible) return null;

  return (
    <div
      className="scan-required-popup-overlay fixed inset-0 z-[215] flex items-center justify-center p-6 md:p-12 animate-in fade-in duration-200"
      data-scan-hint-ignore
      aria-hidden={false}
    >
      <div
        className="scan-required-popup-panel animate-in zoom-in-95 fade-in duration-300"
        role="status"
        aria-live="polite"
        aria-labelledby="scan-required-popup-title"
        aria-describedby="scan-required-popup-body"
      >
        <div className="scan-required-popup-panel__icon" aria-hidden>
          <FaIdCard className="text-5xl md:text-6xl text-brand-red" />
        </div>
        <h2
          id="scan-required-popup-title"
          className="scan-required-popup-panel__title"
        >
          Escaneá para continuar
        </h2>
        <p id="scan-required-popup-body" className="scan-required-popup-panel__body">
          {SCAN_REQUIRED_TOAST_MESSAGE}
        </p>
      </div>
    </div>
  );
};

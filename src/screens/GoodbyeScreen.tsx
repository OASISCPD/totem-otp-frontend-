import React, { useEffect, useState } from "react";
import { FaCheck, FaClock } from "react-icons/fa6";

function fmtPoints(n: number) {
  return n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
}

interface GoodbyeScreenProps {
  participantName: string;
  eventTitle: string;
  vipPoints?: number | null;
  isVipEnabled?: boolean;
  logoSrc: string;
  brandName: string;
  onClearScanData: () => void;
  autoCloseSeconds?: number;
}

export const GoodbyeScreen: React.FC<GoodbyeScreenProps> = ({
  participantName,
  eventTitle,
  vipPoints,
  isVipEnabled = false,
  logoSrc,
  brandName,
  onClearScanData,
  autoCloseSeconds = 5,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(autoCloseSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) {
      onClearScanData();
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [secondsLeft, onClearScanData]);

  return (
    <div className="kiosk-page goodbye-page items-center justify-center">
      <div className="goodbye-card animate-page-show">
        <div className="goodbye-check">
          <FaCheck className="goodbye-check__icon" />
        </div>

        <h1 className="goodbye-title">
          ¡Hasta pronto,{" "}
          <span className="goodbye-title__name">{participantName}</span>!
        </h1>

        <p className="goodbye-subtitle">
          Tu registro quedó confirmado. No necesitás hacer nada más.
        </p>

        <div className="goodbye-summary">
          <div className="goodbye-summary__col">
            <span className="goodbye-summary__label">Participaste en</span>
            <span className="goodbye-summary__value">{eventTitle}</span>
          </div>
          {isVipEnabled && vipPoints !== undefined && vipPoints !== null && (
            <>
              <div className="goodbye-summary__divider" />
              <div className="goodbye-summary__col">
                <span className="goodbye-summary__label">Puntos VIP</span>
                <span className="goodbye-summary__value goodbye-summary__value--points">
                  {fmtPoints(vipPoints)}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="goodbye-notice">
          <FaClock className="goodbye-notice__icon" />
          <p className="goodbye-notice__text">
            Recordá retirar tu ticket y tu DNI de la bandeja del tótem.
          </p>
        </div>

        <div className="goodbye-countdown">
          <span className="goodbye-countdown__spinner" aria-hidden="true" />
          <span className="goodbye-countdown__text">
            Volviendo al inicio automáticamente{" "}
            <span className="goodbye-countdown__seconds">({secondsLeft}s)</span>
          </span>
        </div>
      </div>

      <div className="goodbye-footer">
        <img
          src={logoSrc}
          alt={brandName}
          className="goodbye-footer__logo"
          loading="eager"
          decoding="async"
        />
      </div>
    </div>
  );
};

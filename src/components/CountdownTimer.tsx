import React from "react";

interface CountdownTimerProps {
  secondsLeft?: number;
  isLingering?: boolean;
  className?: string;
  onClearScanData?: () => void;
  hasScanData?: boolean;
  maxSeconds?: number;
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  secondsLeft,
  isLingering = false,
  className = "",
  onClearScanData,
  hasScanData = false,
  maxSeconds: maxSecondsProp,
}) => {
  const MAX_COUNTDOWN_SECONDS = maxSecondsProp ?? 15;
  const [isExiting, setIsExiting] = React.useState(false);

  React.useEffect(() => {
    if (isLingering) {
      const timer = window.setTimeout(() => setIsExiting(true), 3600);
      return () => clearTimeout(timer);
    }
    setIsExiting(false);
  }, [isLingering]);

  if (secondsLeft === undefined || secondsLeft > MAX_COUNTDOWN_SECONDS) {
    return null;
  }

  const safeSeconds = Math.max(0, Math.floor(secondsLeft));
  const secondsText = String(safeSeconds).padStart(2, "0");

  const RADIUS = 44;
  const CIRC = 2 * Math.PI * RADIUS;
  const progress = Math.max(0, safeSeconds / MAX_COUNTDOWN_SECONDS);
  const dashOffset = CIRC * (1 - progress);
  const isUrgent = safeSeconds <= 5 && !isLingering;

  const stackClassName = [
    "timer-widget-stack",
    className,
  ]
    .join(" ")
    .trim();

  const timerClassName = [
    "timer-widget",
    isLingering ? "timer-widget--finishing" : "",
    isExiting ? "timer-widget--exit" : "",
    hasScanData ? "kiosk-pressable" : "timer-widget--disabled",
  ]
    .join(" ")
    .trim();

  return (
    <div className={stackClassName}>
      <button
        type="button"
        onClick={hasScanData ? onClearScanData : undefined}
        disabled={!hasScanData}
        className={timerClassName}
        aria-label={hasScanData ? "Iniciar nuevo escaneo" : "Esperando próximo escaneo"}
        title={hasScanData ? "Escanear siguiente" : "Esperando nuevo escaneo"}
        style={{ width: "var(--timer-size-md, 112px)", height: "var(--timer-size-md, 112px)" }}
      >
        <svg viewBox="0 0 100 100" className="timer-widget__ring" aria-hidden="true">
          <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="5" className="timer-widget__track" />
          {!isLingering && (
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${CIRC} ${CIRC}`}
              strokeDashoffset={dashOffset}
              className={`timer-widget__arc${isUrgent ? " timer-widget__arc--urgent" : ""}`}
            />
          )}
        </svg>

        <span className="timer-widget__label">
          <span className={`timer-widget__number${isUrgent ? " timer-widget__number--urgent" : ""}`}>
            {secondsText}
          </span>
          <span className="timer-widget__unit">SEG</span>
        </span>
      </button>

      <button
        type="button"
        onClick={hasScanData ? onClearScanData : undefined}
        disabled={!hasScanData}
        className="timer-widget__clear-link"
      >
        SALIR
      </button>
    </div>
  );
};

import { useEffect, useState, useRef, useCallback } from "react";

const ACTIVITY_EVENTS = [
  "mousedown",
  "mousemove",
  "keypress",
  "scroll",
  "touchstart",
];

export interface InactivityTimeoutMetrics {
  idleMs: number;
  timeoutMs: number;
  lingerMs: number;
}

export function useInactivityCountdown(
  enabled: boolean,
  timeoutMs: number,
  onTimeout: (metrics: InactivityTimeoutMetrics) => void,
  lingerMs: number = 0,
  onLingerComplete?: () => void,
) {
  const [secondsLeft, setSecondsLeft] = useState(timeoutMs / 1000);
  const [isLingering, setIsLingering] = useState(false);

  const onTimeoutRef = useRef(onTimeout);
  const onLingerCompleteRef = useRef(onLingerComplete);
  const inactivityStartedAtRef = useRef<number | null>(null);
  const secondsLeftRef = useRef<number>(timeoutMs / 1000);
  const timerStateRef = useRef<{
    intervalId: number | null;
    isLingering: boolean;
    lingerTimeoutId: number | null;
  }>({
    intervalId: null,
    isLingering: false,
    lingerTimeoutId: null,
  });

  // Keep onTimeout updated
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    onLingerCompleteRef.current = onLingerComplete;
  }, [onLingerComplete]);

  useEffect(() => {
    inactivityStartedAtRef.current = Date.now();
  }, []);

  const clearAllTimers = useCallback(() => {
    if (timerStateRef.current.intervalId) {
      window.clearInterval(timerStateRef.current.intervalId);
      timerStateRef.current.intervalId = null;
    }
    if (timerStateRef.current.lingerTimeoutId) {
      window.clearTimeout(timerStateRef.current.lingerTimeoutId);
      timerStateRef.current.lingerTimeoutId = null;
    }
    timerStateRef.current.isLingering = false;
    setIsLingering(false);
  }, []);

  const emitTimeout = useCallback(() => {
    const idleMs = Math.max(
      0,
      Date.now() - (inactivityStartedAtRef.current ?? Date.now()),
    );
    onTimeoutRef.current({ idleMs, timeoutMs, lingerMs });
  }, [lingerMs, timeoutMs]);

  const resetTimer = useCallback(() => {
    clearAllTimers();
    inactivityStartedAtRef.current = Date.now();
    secondsLeftRef.current = timeoutMs / 1000;
    setSecondsLeft(timeoutMs / 1000);

    if (enabled) {
      timerStateRef.current.intervalId = window.setInterval(() => {
        const next = secondsLeftRef.current - 1;

        if (next <= 0) {
          if (timerStateRef.current.intervalId) {
            window.clearInterval(timerStateRef.current.intervalId);
            timerStateRef.current.intervalId = null;
          }
          secondsLeftRef.current = 0;
          setSecondsLeft(0);

          if (lingerMs > 0) {
            timerStateRef.current.isLingering = true;
            setIsLingering(true);
            timerStateRef.current.lingerTimeoutId = window.setTimeout(() => {
              timerStateRef.current.lingerTimeoutId = null;
              timerStateRef.current.isLingering = false;
              setIsLingering(false);

              if (onLingerCompleteRef.current) {
                onLingerCompleteRef.current();
                return;
              }

              emitTimeout();
            }, lingerMs);
          } else {
            emitTimeout();
          }
          return;
        }

        secondsLeftRef.current = next;
        setSecondsLeft(next);
      }, 1000);
    }
  }, [enabled, timeoutMs, lingerMs, clearAllTimers, emitTimeout]);

  useEffect(() => {
    if (!enabled) {
      requestAnimationFrame(() => {
        clearAllTimers();
        secondsLeftRef.current = timeoutMs / 1000;
        setSecondsLeft(timeoutMs / 1000);
      });
      return;
    }

    const handleActivity = () => {
      resetTimer();
    };

    requestAnimationFrame(() => resetTimer());

    ACTIVITY_EVENTS.forEach((name) =>
        document.addEventListener(name, handleActivity),
    );

    return () => {
      clearAllTimers();
      ACTIVITY_EVENTS.forEach((name) =>
        document.removeEventListener(name, handleActivity),
      );
    };
  }, [enabled, resetTimer, clearAllTimers, timeoutMs]);

  return { secondsLeft, isLingering, resetTimer };
}

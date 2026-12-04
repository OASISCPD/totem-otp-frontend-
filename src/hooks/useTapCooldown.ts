import { useCallback, useEffect, useRef, useState } from "react";

export function useTapCooldown(duration = 1000) {
  const timeoutRef = useRef<number | null>(null);
  const lockedRef = useRef(false);
  const [isCoolingDown, setIsCoolingDown] = useState(false);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const runWithCooldown = useCallback(
    (action: () => void) => {
      if (lockedRef.current) return false;

      lockedRef.current = true;
      setIsCoolingDown(true);
      action();

      timeoutRef.current = window.setTimeout(() => {
        lockedRef.current = false;
        setIsCoolingDown(false);
        timeoutRef.current = null;
      }, duration);

      return true;
    },
    [duration],
  );

  return { isCoolingDown, runWithCooldown };
}

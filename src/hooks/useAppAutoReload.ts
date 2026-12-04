import { useEffect } from "react";

const RELOAD_INTERVAL_MS = 1 * 60 * 60 * 1000;
const INACTIVITY_RELOAD_MS = 10 * 60 * 1000;
const RELOAD_CHECK_INTERVAL_MS = 30 * 1000;
const ACTIVITY_EVENTS = [
  "mousedown",
  "mousemove",
  "keydown",
  "scroll",
  "touchstart",
  "pointerdown",
] as const;

export function useAppAutoReload() {
  useEffect(() => {
    let hasTriggeredReload = false;
    const startedAt = Date.now();
    let lastActivityAt = Date.now();

    const logAndReload = (reason: "scheduled_with_inactivity") => {
      if (hasTriggeredReload) return;

      hasTriggeredReload = true;
      console.log("[App] Reload triggered", {
        reason,
        at: new Date().toISOString(),
        reloadIntervalMs: RELOAD_INTERVAL_MS,
        inactivityReloadMs: INACTIVITY_RELOAD_MS,
        appUptimeMs: Date.now() - startedAt,
        inactivityMs: Date.now() - lastActivityAt,
      });
      window.location.reload();
    };

    const registerActivity = () => {
      lastActivityAt = Date.now();
    };

    const periodicReloadIntervalId = window.setInterval(() => {
      const now = Date.now();
      const appUptimeMs = now - startedAt;
      const inactivityMs = now - lastActivityAt;

      const hasReachedPeriodicWindow = appUptimeMs >= RELOAD_INTERVAL_MS;
      const hasInactivityWindow = inactivityMs >= INACTIVITY_RELOAD_MS;

      if (hasReachedPeriodicWindow && hasInactivityWindow) {
        logAndReload("scheduled_with_inactivity");
      }
    }, RELOAD_CHECK_INTERVAL_MS);

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, registerActivity, {
        passive: true,
      });
    });

    return () => {
      window.clearInterval(periodicReloadIntervalId);
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, registerActivity);
      });
    };
  }, []);
}

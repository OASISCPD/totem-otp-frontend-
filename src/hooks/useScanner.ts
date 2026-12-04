import { useEffect, useRef } from "react";

interface ScannerCallbacks {
  onScanStart?: () => void;
  onScanAbort?: () => void;
}

const SCAN_START_MIN_CHARS = 3;
const SCAN_START_MAX_MS = 120;

/**
 * Returns true if the currently focused element is a user-interactive input
 * (text field, textarea, contenteditable). In those cases we must NOT steal
 * focus back to the hidden scanner input so the user can type normally.
 */
function isFocusOnUserInput(): boolean {
  const el = document.activeElement;
  if (!el) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)
    return true;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  return false;
}

export function useScanner(
  onScan: (rawData: string) => void,
  callbacks?: ScannerCallbacks,
  enabled: boolean = true,
) {
  const scannerBuffer = useRef("");
  const scannerTimeout = useRef<number | null>(null);
  const scanStartedRef = useRef(false);
  const firstCharAtRef = useRef<number | null>(null);
  // Tracks the last `.value` seen so we can diff incremental characters.
  const lastInputValueRef = useRef("");

  useEffect(() => {
    if (!enabled) return;

    // ------------------------------------------------------------------
    // Hidden <input> approach
    //
    // Capturing via a focused <input> element instead of global keypress
    // fixes AltGr character loss on the Argentine keyboard layout.
    // AltGr (= Ctrl+Alt on Windows) suppresses keypress events, so '@'
    // (AltGr+Q) and '²' (AltGr+2) — and the 1-2 digits immediately
    // following them — are silently dropped by the browser when using
    // global keyboard events. A focused <input> routes characters through
    // the browser's IME / text-input pipeline, which resolves modifier
    // combinations internally and delivers the full character in .value.
    // ------------------------------------------------------------------
    const hiddenInput = document.createElement("input");
    hiddenInput.type = "text";
    // Do not use aria-hidden on a focusable element — the browser refocuses
    // this input every 500ms and warns when a focused node is hidden from AT.
    hiddenInput.setAttribute("aria-label", "Entrada del escáner");
    hiddenInput.setAttribute("autocomplete", "off");
    hiddenInput.setAttribute("autocorrect", "off");
    hiddenInput.setAttribute("autocapitalize", "off");
    hiddenInput.setAttribute("spellcheck", "false");
    hiddenInput.removeAttribute("aria-hidden");
    hiddenInput.tabIndex = -1;
    hiddenInput.style.cssText =
      "position:fixed;opacity:0;width:1px;height:1px;top:0;left:0;border:none;outline:none;pointer-events:none;";
    document.body.appendChild(hiddenInput);
    hiddenInput.focus();
    let refocusTimeout: number | null = null;

    const ensureAccessibleScannerInput = () => {
      if (hiddenInput.getAttribute("aria-hidden") === "true") {
        hiddenInput.removeAttribute("aria-hidden");
      }
    };
    ensureAccessibleScannerInput();

    // Polling refocus: every 500 ms re-assert focus on the hidden input unless
    // a real user input field is active. This is more reliable than relying
    // solely on the blur event, which can fire and then lose the setTimeout
    // race against other DOM updates (modals, animations, React re-renders).
    const refocusInterval = window.setInterval(() => {
      if (!isFocusOnUserInput() && document.activeElement !== hiddenInput) {
        ensureAccessibleScannerInput();
        hiddenInput.focus();
      }
    }, 500);

    const resetScanState = (notifyAbort: boolean) => {
      // Always cancel any pending timeout so a stale timer from a previous
      // scan cannot fire mid-way through the next scan and corrupt the buffer.
      if (scannerTimeout.current) {
        window.clearTimeout(scannerTimeout.current);
        scannerTimeout.current = null;
      }
      const shouldNotifyAbort = notifyAbort && scanStartedRef.current;
      scannerBuffer.current = "";
      scanStartedRef.current = false;
      firstCharAtRef.current = null;
      hiddenInput.value = "";
      lastInputValueRef.current = "";
      if (shouldNotifyAbort) {
        callbacks?.onScanAbort?.();
      }
    };

    const resetTimer = () => {
      if (scannerTimeout.current) window.clearTimeout(scannerTimeout.current);
      scannerTimeout.current = window.setTimeout(() => {
        resetScanState(true);
      }, 300);
    };

    // Refocus immediately on blur unless a real user input took over.
    const handleBlur = () => {
      if (refocusTimeout !== null) window.clearTimeout(refocusTimeout);
      refocusTimeout = window.setTimeout(() => {
        refocusTimeout = null;
        if (!isFocusOnUserInput()) {
          ensureAccessibleScannerInput();
          hiddenInput.focus();
        }
      }, 0);
    };

    const handleFocus = () => {
      ensureAccessibleScannerInput();
    };

    // The `input` event fires after the browser has fully resolved AltGr /
    // dead-key composition — all characters arrive in hiddenInput.value.
    // We read the value and immediately clear the input so each event is
    // self-contained; no diff against a previous value is needed.
    // Note: setting .value programmatically does NOT re-fire the input event.
    const handleInput = () => {
      const newChars = hiddenInput.value;
      hiddenInput.value = "";
      lastInputValueRef.current = "";

      if (!newChars) return;

      if (!scannerBuffer.current.length) {
        firstCharAtRef.current = performance.now();
      }
      scannerBuffer.current += newChars;

      resetTimer();

      if (
        !scanStartedRef.current &&
        scannerBuffer.current.length >= SCAN_START_MIN_CHARS &&
        firstCharAtRef.current !== null &&
        performance.now() - firstCharAtRef.current <= SCAN_START_MAX_MS
      ) {
        scanStartedRef.current = true;
        callbacks?.onScanStart?.();
      }
    };

    // keydown on the hidden input handles Enter (scan terminator).
    // Also listen on window as fallback for when focus slipped away mid-scan.
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        if (scannerTimeout.current) window.clearTimeout(scannerTimeout.current);
        if (scannerBuffer.current.trim().length > 0) {
          e.preventDefault();
          e.stopPropagation();
          onScan(scannerBuffer.current);
          resetScanState(false);
          return;
        }
        resetScanState(true);
      }
    };

    // Fallback keypress on window: catches characters if focus was not on
    // hiddenInput at scan start. AltGr chars are still lost in this path,
    // but at least the rest of the scan is captured.
    const handleWindowKeyPress = (e: KeyboardEvent) => {
      if (document.activeElement === hiddenInput) return; // already handled via input event
      if (isFocusOnUserInput()) return; // don't interfere while user is typing in a real input
      if (e.key.length !== 1) return;
      if (!scannerBuffer.current.length) {
        firstCharAtRef.current = performance.now();
      }
      scannerBuffer.current += e.key;
      resetTimer();
      if (
        !scanStartedRef.current &&
        scannerBuffer.current.length >= SCAN_START_MIN_CHARS &&
        firstCharAtRef.current !== null &&
        performance.now() - firstCharAtRef.current <= SCAN_START_MAX_MS
      ) {
        scanStartedRef.current = true;
        callbacks?.onScanStart?.();
      }
    };

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement === hiddenInput) return;
      if (isFocusOnUserInput()) return; // don't interfere while user is typing in a real input
      if (e.key === "Enter") handleKeyDown(e);
    };

    hiddenInput.addEventListener("blur", handleBlur);
    hiddenInput.addEventListener("focus", handleFocus);
    hiddenInput.addEventListener("input", handleInput);
    hiddenInput.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keypress", handleWindowKeyPress);
    window.addEventListener("keydown", handleWindowKeyDown);

    return () => {
      if (refocusTimeout !== null) window.clearTimeout(refocusTimeout);
      window.clearInterval(refocusInterval);
      hiddenInput.removeEventListener("blur", handleBlur);
      hiddenInput.removeEventListener("focus", handleFocus);
      hiddenInput.removeEventListener("input", handleInput);
      hiddenInput.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keypress", handleWindowKeyPress);
      window.removeEventListener("keydown", handleWindowKeyDown);
      if (scannerTimeout.current) window.clearTimeout(scannerTimeout.current);
      document.body.removeChild(hiddenInput);
    };
  }, [callbacks, enabled, onScan]);
}

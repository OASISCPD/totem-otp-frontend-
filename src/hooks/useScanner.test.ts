import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScanner } from "./useScanner";

const lifecycle = vi.hoisted(() => ({ cleanup: undefined as (() => void) | undefined }));
vi.mock("react", () => ({
  useRef: (value: unknown) => ({ current: value }),
  useEffect: (setup: () => (() => void) | undefined) => { lifecycle.cleanup = setup(); },
}));

class ScannerInput extends EventTarget {
  value = "";
  type = "";
  tabIndex = 0;
  style = { cssText: "" };
  attributes = new Map<string, string>();
  focus = vi.fn();
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  removeAttribute(name: string) { this.attributes.delete(name); }
}

function ScannerEffectHarness() {
  useScanner(vi.fn());
  return null;
}

function setup() {
  const input = new ScannerInput();
  const body = { appendChild: vi.fn(), removeChild: vi.fn() };
  vi.stubGlobal("document", { createElement: () => input, body, activeElement: null });
  vi.stubGlobal("HTMLInputElement", ScannerInput);
  vi.stubGlobal("HTMLTextAreaElement", class {});
  vi.stubGlobal("HTMLElement", class {});
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    setTimeout: (callback: () => void, delay: number) => Number(setTimeout(callback, delay)),
    clearTimeout: (id: number) => clearTimeout(id),
    setInterval: (callback: () => void, delay: number) => Number(setInterval(callback, delay)),
    clearInterval: (id: number) => clearInterval(id),
  }));
  ScannerEffectHarness();
  return { input, body };
}

beforeEach(() => { vi.useFakeTimers(); lifecycle.cleanup = undefined; });
afterEach(() => { lifecycle.cleanup?.(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("scanner focus lifecycle", () => {
  it("refocuses after blur while mounted", () => {
    const { input } = setup();
    input.dispatchEvent(new Event("blur"));
    vi.advanceTimersByTime(1);
    expect(input.focus).toHaveBeenCalledTimes(2);
  });

  it("cancels delayed refocus before removing the scanner input", () => {
    const { input, body } = setup();
    input.dispatchEvent(new Event("blur"));
    lifecycle.cleanup?.();
    lifecycle.cleanup = undefined;
    vi.advanceTimersByTime(1000);
    expect(input.focus).toHaveBeenCalledTimes(1);
    expect(body.removeChild).toHaveBeenCalledWith(input);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("owns only one delayed refocus after repeated blurs", () => {
    const { input } = setup();
    input.dispatchEvent(new Event("blur"));
    input.dispatchEvent(new Event("blur"));
    vi.advanceTimersByTime(1);
    expect(input.focus).toHaveBeenCalledTimes(2);
  });
});

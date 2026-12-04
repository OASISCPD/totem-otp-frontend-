type TimerHost = {
  setTimeout: (callback: () => void, delay: number) => number;
  clearTimeout: (id: number) => void;
};

export function scheduleTimeout(callback: () => void, delay: number, host: TimerHost = window): () => void {
  const timer = host.setTimeout(callback, delay);
  return () => host.clearTimeout(timer);
}

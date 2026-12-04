import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { campaignAvailabilityQueryOptions } from "./campaignAvailabilityQuery";

afterEach(() => vi.unstubAllGlobals());

describe("campaign availability requests", () => {
  it("preserves server error messages on failed HTTP responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "Promoción no disponible" }), { status: 403 })));
    const client = new QueryClient();
    await expect(client.fetchQuery(campaignAvailabilityQueryOptions("12345678", "v1"))).rejects.toThrow("Promoción no disponible");
    client.clear();
  });
  it("rejects malformed responses without treating them as success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>error</html>", { status: 200 })));
    const client = new QueryClient();
    await expect(client.fetchQuery(campaignAvailabilityQueryOptions("12345678", "v1"))).rejects.toThrow("Respuesta inválida del servidor");
    client.clear();
  });
  it("keeps participant and API version in the query identity", () => {
    expect(campaignAvailabilityQueryOptions(" 12345678 ", "v2").queryKey).toEqual(["campaign-availability", "v2", "12345678"]);
    expect(campaignAvailabilityQueryOptions(" ", "v1").enabled).toBe(false);
  });
  it("cancels the previous participant and ignores its late response", async () => {
    const pending: { resolve: (r: Response) => void; signal: AbortSignal }[] = [];
    vi.stubGlobal("fetch", vi.fn((_url, options) => new Promise<Response>(resolve => pending.push({ resolve, signal: options.signal }))));
    const client = new QueryClient();
    const observer = new QueryObserver(client, campaignAvailabilityQueryOptions("11111111", "v1"));
    const stop = observer.subscribe(() => {});
    observer.setOptions(campaignAvailabilityQueryOptions("22222222", "v1"));
    expect(pending).toHaveLength(2);
    expect(pending[0].signal.aborted).toBe(true);
    pending[1].resolve(new Response(JSON.stringify({ n_documento: "22222222", campanas: [] })));
    await vi.waitFor(() => expect(observer.getCurrentResult().data?.n_documento).toBe("22222222"));
    pending[0].resolve(new Response(JSON.stringify({ n_documento: "11111111", campanas: [] })));
    await Promise.resolve();
    expect(observer.getCurrentResult().data?.n_documento).toBe("22222222");
    stop();
    client.clear();
  });
  it("aborts the active fetch when its observer leaves", () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal("fetch", vi.fn((_url, options) => { signal = options.signal; return new Promise<Response>(() => {}); }));
    const client = new QueryClient();
    const observer = new QueryObserver(client, campaignAvailabilityQueryOptions("12345678", "v1"));
    const stop = observer.subscribe(() => {});
    stop();
    expect(signal?.aborted).toBe(true);
    client.clear();
  });
});

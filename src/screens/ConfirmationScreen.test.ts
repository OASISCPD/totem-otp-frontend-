import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useQuery } from "@tanstack/react-query";
import { ConfirmationScreen } from "./ConfirmationScreen";
import { PrizeFetchError } from "../utils/prizeErrorMessage";

vi.mock("@tanstack/react-query", () => ({ useQuery: vi.fn() }));
vi.mock("../components/CountdownTimer", () => ({ CountdownTimer: () => null }));

function render(ids: number[], error: Error | null = null, isLoading = false) {
  vi.mocked(useQuery).mockReturnValue({
    data: { prizes: ids.map((id) => ({ id_premio: id, descripcion_premio: `Premio ${id}`, estado: "ACTIVO" })), premio_compuesto: 0, tiene_config: false },
    isLoading, error,
  } as unknown as ReturnType<typeof useQuery>);
  return renderToStaticMarkup(React.createElement(ConfirmationScreen, {
    participantName: "Participante", campaignId: "evento", raffleTitle: "Sorteo",
    onConfirm: vi.fn(), onReportFlowError: vi.fn(), onCancel: vi.fn(), onClearScanData: vi.fn(), hasScanData: false,
  }));
}

describe("confirmation prize choices", () => {
  it("requires an explicit choice when several prizes are available", () => {
    const html = render([1, 2]);
    expect(html).toContain("Tu premio");
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(2);
    expect(html).not.toContain("CONFIRMAR");
    expect(html).not.toContain("data-cooldown");
  });
  it("automatically selects the sole prize", () => {
    const html = render([1]);
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("CONFIRMAR");
  });
  it("explains the empty state without offering confirmation", () => {
    const html = render([]);
    expect(html).toContain("No hay premios disponibles");
    expect(html).not.toContain("CONFIRMAR");
  });
  it("shows unavailable CTA when prize load fails", () => {
    const html = render([], new PrizeFetchError({ message: "Error al obtener premios" }, "Error al obtener premios", 500));
    expect(html).toContain("No pudimos consultar los premios");
    expect(html).toContain("NO PUDIMOS CONSULTAR");
    expect(html).not.toContain("Error al obtener premios");
    expect(html).toContain('disabled=""');
    expect(html).not.toContain("CONFIRMAR");
  });
  it("shows a consultation error instead of the empty state on a network failure", () => {
    const html = render([], new TypeError("Failed to fetch"));
    expect(html).toContain("No pudimos consultar los premios");
    expect(html).toContain("Volvé e intentá de nuevo");
    expect(html).not.toContain("No hay premios disponibles");
  });
  it("keeps the specific message when the API confirms there is no stock", () => {
    const html = render([], new PrizeFetchError({ code: "PRIZE_NO_STOCK" }, "", 422));
    expect(html).toContain("Los premios de esta promoción se agotaron");
    expect(html).not.toContain("No pudimos consultar los premios");
  });
  it("keeps loading distinct from an empty result", () => {
    const html = render([], null, true);
    expect(html).toContain("Obteniendo premios");
    expect(html).not.toContain("No hay premios disponibles");
  });
  it("uses a level-two heading for the prize section", () => {
    expect(render([1])).toMatch(/<h2[^>]*>Tu premio<\/h2>/);
  });
});

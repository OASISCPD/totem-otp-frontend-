import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConfirmationSummary } from "./ConfirmationSummary";
import { ConfirmationPrizeOptionRow } from "./ConfirmationPrizeOptionRow";

const summary = {
  title: "Elegí tu premio y",
  emphasis: "confirmá tu ticket",
  campaignLabel: "Promoción seleccionada",
  campaignName: "Sorteo auto 0KM",
};

describe("shared prize presentation", () => {
  it("preserves the participant, campaign and QR beneficiary", () => {
    const html = renderToStaticMarkup(React.createElement(ConfirmationSummary, {
      ...summary, participantName: "Participante", beneficiaryName: "Beneficiario",
    }));
    expect(html).toContain("Participante");
    expect(html).toContain("Sorteo auto 0KM");
    expect(html).toContain("Beneficiario QR: Beneficiario");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("preserves the waiting-for-DNI state without displaying a stale participant", () => {
    const html = renderToStaticMarkup(React.createElement(ConfirmationSummary, {
      ...summary, participantName: "Nombre anterior", awaitingDni: true,
    }));
    expect(html).toContain("Esperando DNI…");
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain("Nombre anterior");
  });

  it("keeps QR campaign validity visible when the participant is absent", () => {
    const html = renderToStaticMarkup(React.createElement(ConfirmationSummary, {
      ...summary, campaignMeta: "Vigente hasta el 30/11",
    }));
    expect(html).not.toContain("Participante");
    expect(html).toContain("Vigente hasta el 30/11");
  });

  it.each([true, false])("exposes prize selection to assistive technology: %s", (selected) => {
    const html = renderToStaticMarkup(React.createElement(ConfirmationPrizeOptionRow, {
      prize: { descripcion_premio: "Sorteo auto 0KM", estado: "ACTIVO" }, selected, onPress: () => {},
    }));
    expect(html).toContain(`aria-pressed="${selected}"`);
    expect(html).not.toContain("ACTIVO");
    expect(html).not.toContain("Beneficio disponible para canjear");
  });

  it("retains ticket-specific copy and exceptional prize statuses", () => {
    const html = renderToStaticMarkup(React.createElement(ConfirmationPrizeOptionRow, {
      prize: { descripcion_premio: "Crédito", estado: "PENDIENTE", es_ticket: 1 }, selected: true,
    }));
    expect(html).toContain("Crédito promocional canjeable");
    expect(html).toContain("PENDIENTE");
    expect(html).not.toContain("<button");
  });
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CampaignsAvailabilityScreen } from "./CampaignsAvailabilityScreen";
import {
  useCampaignAvailability,
  type CampaignAvailabilityItem,
} from "../hooks/useCampaignAvailability";

vi.mock("../hooks/useCampaignAvailability", () => ({
  useCampaignAvailability: vi.fn(),
}));

const campaign = (
  id: number,
  disponible: boolean,
  razones: string[] = [],
  yaParticipoEstaCampana = false,
): CampaignAvailabilityItem => ({
  id_campana: id,
  nombre_campana: disponible ? "Premio disponible" : "Promoción bloqueada",
  detalle_campana: "Ticket de prueba",
  fecha_desde: "2026-01-01",
  fecha_hasta: "2026-12-31",
  codigo_campana: "codigo-interno",
  tipo_campana: "LOCAL",
  estado: "ACTIVA",
  validaciones: {
    disponible,
    razones_bloqueo: razones,
    detalles: {
      participacion_previa: {
        ya_participo_esta_campana: yaParticipoEstaCampana,
        participaciones_esta_campana: yaParticipoEstaCampana ? 1 : 0,
      },
    },
  },
});

function setup(campanas: CampaignAvailabilityItem[]) {
  vi.mocked(useCampaignAvailability).mockReturnValue({
    data: {
      message: "ok",
      n_documento: "12345678",
      resumen: {
        total_campanas: campanas.length,
        disponibles: campanas.filter((c) => c.validaciones.disponible).length,
        no_disponibles: campanas.filter((c) => !c.validaciones.disponible)
          .length,
      },
      campanas,
    },
    loading: false,
    error: null,
    refetch: vi.fn(),
  });
  return renderToStaticMarkup(
    React.createElement(CampaignsAvailabilityScreen, {
      userDni: "12345678",
      userName: "Prueba",
      hasScanData: true,
      onSelect: () => {},
      onBack: () => {},
      onClearScanData: () => {},
    }),
  );
}

describe("Promociones disponibles", () => {
  beforeEach(() => vi.clearAllMocks());

  it("muestra inscribirse y bloqueada solo si ya participó en esa promoción", () => {
    const html = setup([
      campaign(1, true),
      campaign(
        2,
        false,
        ["La promoción ya finalizó (finalizó el 2026-03-31)"],
        true,
      ),
    ]);
    expect(html).toContain("Premio disponible");
    expect(html).toContain("Promoción bloqueada");
    expect(html).toContain(
      'aria-label="Inscribirse en la promoción Premio disponible"',
    );
    expect(html).toContain("Inscribirse");
    expect(html).toContain("La promoción ya finalizó (finalizó el 2026-03-31)");
    expect(html).toContain("1 disponibles");
    expect(html).not.toContain(
      'aria-label="Inscribirse en la promoción Promoción bloqueada"',
    );
  });

  it("oculta promociones bloqueadas si el cliente nunca participó", () => {
    const html = setup([
      campaign(1, true),
      campaign(2, false, ["No cumples con la segmentacion requerida"], false),
    ]);
    expect(html).toContain("Premio disponible");
    expect(html).not.toContain("Promoción bloqueada");
    expect(html).not.toContain("No cumples con la segmentacion requerida");
  });

  it("muestra tarjeta bloqueada cuando ya participó aunque no haya otra disponible", () => {
    const html = setup([
      campaign(2, false, ["Ya alcanzaste el limite de canjes"], true),
    ]);
    expect(html).toContain("Promoción bloqueada");
    expect(html).toContain("Ya alcanzaste el limite de canjes");
    expect(html).toContain("0 disponibles");
  });

  it("muestra el estado vacío si no hay promociones visibles", () => {
    expect(setup([])).toContain("No hay promociones disponibles");
  });

  it("estado vacío si solo hay bloqueadas sin participación previa", () => {
    const html = setup([
      campaign(2, false, ["No hay premios disponibles con stock"], false),
    ]);
    expect(html).toContain("No hay promociones disponibles");
    expect(html).not.toContain("No hay premios disponibles con stock");
  });
});

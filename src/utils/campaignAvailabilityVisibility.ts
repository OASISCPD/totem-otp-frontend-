import type { CampaignAvailabilityItem } from "../hooks/useCampaignAvailability";

export function yaParticipoEnCampana(campana: CampaignAvailabilityItem): boolean {
  const previa = campana.validaciones.detalles?.participacion_previa as
    | { ya_participo_esta_campana?: boolean }
    | undefined;
  return previa?.ya_participo_esta_campana === true;
}

/**
 * Totem: campañas no disponibles solo se listan si el cliente ya participó
 * (informar límite / canje previo). Si nunca participó, no mostrar la tarjeta.
 */
export function shouldShowCampaignInTotemList(
  campana: CampaignAvailabilityItem,
): boolean {
  if (campana.validaciones.disponible) return true;
  return yaParticipoEnCampana(campana);
}

export function filterCampanasForTotemList(
  campanas: CampaignAvailabilityItem[],
): CampaignAvailabilityItem[] {
  return campanas.filter(shouldShowCampaignInTotemList);
}

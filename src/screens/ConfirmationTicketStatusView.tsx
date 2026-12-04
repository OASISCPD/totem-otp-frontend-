import { ConfirmationPrizeLoader } from "./ConfirmationPrizeLoader";
import { ConfirmationSummary } from "./ConfirmationSummary";
import React from "react";
import type { PrizeFetchError } from "../utils/prizeErrorMessage";
import { formatVigenciaRange } from "../utils/ticketStatusPresentation";
import { ConfirmationUnavailableDetail } from "./ConfirmationUnavailableDetail";

type ConfirmationTicketStatusViewProps = {
  isLoading: boolean;
  campaignName: string;
  error: PrizeFetchError | null;
  participantName?: string;
  cashable?: boolean;
};

export const ConfirmationTicketStatusView: React.FC<
  ConfirmationTicketStatusViewProps
> = ({
  isLoading,
  campaignName,
  error,
  participantName,
  cashable = true,
}) => {
  const participant = participantName?.trim();
  const campaignLabel = cashable
    ? "Promoción seleccionada"
    : "Sorteo seleccionado";

  return (
    <div className="confirmation-layout flex min-h-full w-full flex-col items-center justify-start">
      <ConfirmationSummary
        title={cashable ? "Revisá tu promoción y" : "Revisá tu sorteo y"}
        emphasis="el estado de tu premio"
        campaignLabel={campaignLabel}
        campaignName={campaignName}
        participantName={participant || undefined}
        campaignMeta={error ? formatVigenciaRange(error.vigenciaDesde, error.vigenciaHasta) : undefined}
      />

      <section className="confirmation-prize-column w-full min-w-0">
        <div className="confirmation-prize-panel kiosk-confirm-prize-panel">
          <h2 className="confirmation-prize-heading text-center text-[2.55rem] md:text-[2.9rem] font-black tracking-tight text-brand-red mb-7">
            Tu premio
          </h2>

          <div className="confirmation-prize-body flex flex-col gap-6 max-w-full min-h-0">
            {isLoading ? (
              <ConfirmationPrizeLoader />
            ) : error ? (
              <ConfirmationUnavailableDetail error={error} />
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
};

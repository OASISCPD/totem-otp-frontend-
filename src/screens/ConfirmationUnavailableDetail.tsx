import { formatCampaignMessage } from "../utils/campaignMessage";
import React from "react";
import { FaCircleExclamation } from "react-icons/fa6";
import type { PrizeFetchError } from "../utils/prizeErrorMessage";
import { formatPrizeUnavailableDetail } from "../utils/prizeErrorMessage";

type ConfirmationUnavailableDetailProps = {
  error: PrizeFetchError;
};

export const ConfirmationUnavailableDetail: React.FC<
  ConfirmationUnavailableDetailProps
> = ({ error }) => {
  const context = error.code === "CAMPAIGN_BLOCKED"
    ? (error.httpStatus === 422 ? "local-qr" : "campaign")
    : "prize";
  const detail = formatPrizeUnavailableDetail(error);

  return (
    <div className="confirmation-prize-error confirmation-unavailable-detail py-10 md:py-12 text-center w-full">
      <FaCircleExclamation
        className="confirmation-unavailable-detail__icon text-[78px] text-brand-red mb-6 mx-auto"
        aria-hidden
      />
      {detail.showUnavailableHeadline ? (
        <p className="confirmation-unavailable-detail__headline">
          Promoción no disponible
        </p>
      ) : null}
      <ul className="confirmation-unavailable-detail__list">
        {detail.lines.map((line, index) => (
          <li
            key={formatCampaignMessage(line, context)}
            className={
              index === 0
                ? "confirmation-unavailable-detail__item confirmation-unavailable-detail__item--lead"
                : "confirmation-unavailable-detail__item confirmation-unavailable-detail__item--support"
            }
          >
            {formatCampaignMessage(line, context)}
          </li>
        ))}
      </ul>
    </div>
  );
};

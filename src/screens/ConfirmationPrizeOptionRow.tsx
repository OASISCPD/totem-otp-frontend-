import React from "react";
import { FaCheck } from "react-icons/fa6";
import {
  confirmationPrizeStatusLabel,
  confirmationPrizeSubtitle,
  type ConfirmationPrizeRow,
} from "./confirmationPrizeCopy";

type ConfirmationPrizeOptionRowProps = {
  prize: ConfirmationPrizeRow;
  selected: boolean;
  onPress?: () => void;
  cooldown?: boolean;
};

export const ConfirmationPrizeOptionRow: React.FC<
  ConfirmationPrizeOptionRowProps
> = ({ prize, selected, onPress, cooldown }) => {
  const statusLabel = confirmationPrizeStatusLabel(prize.estado);
  const interactive = Boolean(onPress);

  const body = (
    <>
      <div
        className={`confirmation-prize-option-icon kiosk-confirm-prize-option-icon${
          selected ? " confirmation-prize-option-icon--selected" : ""
        }`}
      >
        {selected ? <FaCheck className="text-4xl text-white" aria-hidden /> : null}
      </div>
      <div className="confirmation-prize-option-text min-w-0 flex-1 text-left">
        <p className="confirmation-prize-option-label">
          {prize.descripcion_premio}
        </p>
        {Number(prize.es_ticket) === 1 ? (
          <p className="confirmation-prize-option-subtitle">{confirmationPrizeSubtitle(prize)}</p>
        ) : null}
      </div>
      {statusLabel && statusLabel !== "ACTIVO" ? (
        <span
          className={`confirmation-prize-status-badge${
            statusLabel === "ACTIVO"
              ? " confirmation-prize-status-badge--active"
              : ""
          }`}
        >
          {statusLabel}
        </span>
      ) : null}
    </>
  );

  if (!interactive) {
    return (
      <div
        className={`confirmation-prize-option confirmation-prize-option--readonly kiosk-confirm-prize-option ${
          selected
            ? "confirmation-prize-option--selected"
            : "confirmation-prize-option--idle"
        }`}
      >
        <div className="confirmation-prize-option-content flex items-center gap-5 md:gap-7 min-w-0 w-full">
          {body}
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={prize.descripcion_premio}
      onClick={() => { if (!cooldown) onPress?.(); }}
      data-cooldown={cooldown ? "true" : undefined}
      className={`confirmation-prize-option kiosk-confirm-prize-option kiosk-pressable--panel ${
        selected
          ? "confirmation-prize-option--selected"
          : "confirmation-prize-option--idle"
      }`}
    >
      <div className="confirmation-prize-option-content flex items-center gap-5 md:gap-7 min-w-0 w-full">
        {body}
      </div>
    </button>
  );
};

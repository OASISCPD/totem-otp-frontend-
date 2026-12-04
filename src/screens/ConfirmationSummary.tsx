import type { ReactNode } from "react";
import { FaTicket, FaUser } from "react-icons/fa6";

interface ConfirmationSummaryProps {
  title: string;
  emphasis: string;
  campaignLabel: string;
  campaignName: string;
  participantName?: string;
  awaitingDni?: boolean;
  beneficiaryName?: string;
  campaignMeta?: ReactNode;
}

export function ConfirmationSummary({
  title,
  emphasis,
  campaignLabel,
  campaignName,
  participantName,
  awaitingDni = false,
  beneficiaryName,
  campaignMeta,
}: ConfirmationSummaryProps) {
  return (
    <section className="confirmation-summary-column w-full shrink-0">
      <h1 className="confirmation-title">
        <span className="confirmation-title-line-primary block">{title}</span>
        <span className="confirmation-title-line-secondary block">{emphasis}</span>
      </h1>
      <div className="confirmation-info-list">
        {participantName !== undefined ? (
          <div className={`confirmation-info-card kiosk-confirm-info-card${awaitingDni ? " confirmation-info-card--awaiting-dni" : ""}`}>
            <div className={`confirmation-info-icon kiosk-confirm-info-icon${awaitingDni ? " confirmation-info-icon--awaiting-dni" : ""}`}>
              <FaUser aria-hidden />
            </div>
            <div className="text-left min-w-0">
              <span className="confirmation-info-label kiosk-confirm-label">Participante</span>
              {awaitingDni ? (
                <div className="confirmation-awaiting-dni-copy" aria-live="polite">
                  <p className="confirmation-awaiting-dni-copy__primary kiosk-confirm-value">Esperando DNI…</p>
                  <p className="confirmation-awaiting-dni-copy__secondary confirmation-awaiting-dni-copy__secondary--emphasis">Lectura de documento en curso</p>
                </div>
              ) : (
                <>
                  <p className="confirmation-info-value kiosk-confirm-value">{participantName.trim() || "—"}</p>
                  {beneficiaryName ? <p className="confirmation-info-meta">Beneficiario QR: {beneficiaryName}</p> : null}
                </>
              )}
            </div>
          </div>
        ) : null}
        <div className="confirmation-info-card kiosk-confirm-info-card">
          <div className="confirmation-info-icon kiosk-confirm-info-icon"><FaTicket aria-hidden /></div>
          <div className="text-left min-w-0">
            <span className="confirmation-info-label kiosk-confirm-label">{campaignLabel}</span>
            <p className="confirmation-info-value kiosk-confirm-value">{campaignName}</p>
            {campaignMeta ? <p className="confirmation-info-meta">{campaignMeta}</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

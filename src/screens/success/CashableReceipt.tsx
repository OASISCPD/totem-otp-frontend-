import type { VoucherData } from "./SuccessScreenParts";
import { isPhysicalTitoTicket } from "./voucherKind";

const amountFormatter = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 2,
});

function formatTicketBarcodeKey(value: string): string {
  return value.replace(/\D/g, "").slice(0, 18) || value;
}

/** Mock / TITO receipt illustration en pantalla de éxito. */
export function CashableReceipt({
  voucher,
  creationDate,
  creationTime,
  expirationDate,
}: {
  voucher: VoucherData;
  creationDate: string;
  creationTime: string;
  expirationDate: string;
}) {
  const isTito = isPhysicalTitoTicket(voucher);
  const validation =
    (isTito ? voucher.ticket_validation : undefined) ||
    voucher.qr_voucher ||
    "DEMO";
  const barcodeKey = formatTicketBarcodeKey(validation);
  const tipoLabel = (voucher.ticket_tipo || "PROMOTIONAL").toUpperCase();
  const venuePrimary =
    voucher.ticket_venue_primary?.trim() ||
    (voucher.ticket_location ? "Sala" : "");
  const venueSecondary =
    voucher.ticket_venue_secondary?.trim() ||
    voucher.ticket_location?.trim() ||
    "";
  const valeNumber =
    voucher.ticket_vale_numero?.trim() ||
    String(voucher.id_conversion || "DEMO");
  const amount = amountFormatter.format(voucher.importe ?? 0);

  return (
    <div className="cashable-slip">
      <div className="cashable-slip__body">
        <p className="cashable-slip__welcome">WELCOME</p>
        <div className="cashable-slip__venue">
          {venuePrimary ? <span>{venuePrimary}</span> : null}
          {venueSecondary ? <span>{venueSecondary}</span> : null}
        </div>
        <h2>{tipoLabel}</h2>
        {voucher.ticket_title ? (
          <p className="cashable-slip__subtitle">{voucher.ticket_title}</p>
        ) : null}
        <svg
          className="cashable-slip__barcode"
          viewBox="0 0 400 70"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Array.from({ length: 100 }, (_, index) => (
            <rect
              key={index}
              x={index * 4}
              y="0"
              width={
                1 +
                (barcodeKey.charCodeAt(index % barcodeKey.length) + index * 7) %
                  3
              }
              height="70"
            />
          ))}
        </svg>
        <div className="cashable-slip__validation">
          <b>VALIDACIÓN</b>
          <span>{validation}</span>
        </div>
        <div className="cashable-slip__meta">
          <span>{creationDate}</span>
          <span>{creationTime}</span>
          <span>VALE # {valeNumber}</span>
        </div>
        <strong className="cashable-slip__amount">{amount}</strong>
        <div className="cashable-slip__footer">
          <span>VENCE {expirationDate}</span>
          <span>OGMS</span>
        </div>
      </div>
      <span className="cashable-slip__sidecode" aria-hidden="true">
        {validation}
      </span>
    </div>
  );
}

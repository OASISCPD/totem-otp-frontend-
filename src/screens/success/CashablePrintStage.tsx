import { CashableReceipt } from "./CashableReceipt";
import type { VoucherData } from "./SuccessScreenParts";

interface CashablePrintStageProps {
  voucher: VoucherData;
  isTicketVisible: boolean;
  isPrinting: boolean;
  creationDate: string;
  creationTime: string;
  expirationDate: string;
  logoSrc: string;
}

/** On-screen paper feed using the same receipt as the printable mock. */
export function CashablePrintStage({
  voucher, isTicketVisible, isPrinting, creationDate, creationTime,
  expirationDate,
}: CashablePrintStageProps) {
  return (
    <div className={`cashable-print-stage screen-only${isPrinting ? " cashable-print-stage--printing" : isTicketVisible ? " cashable-print-stage--presented" : ""}`}>
      <div className="cashable-printer" aria-hidden="true">
        <span className="cashable-printer__led" />
        <div className="cashable-printer__slot" />
      </div>
      <div className="cashable-paper-viewport">
        {isTicketVisible && (
          <div className={`cashable-receipt${isPrinting ? " cashable-receipt--printing" : ""}`}>
            <CashableReceipt voucher={voucher} creationDate={creationDate} creationTime={creationTime} expirationDate={expirationDate} />
          </div>
        )}
      </div>
    </div>
  );
}

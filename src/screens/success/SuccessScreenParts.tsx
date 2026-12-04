import { CashableReceipt } from "./CashableReceipt";
import React, { useEffect, useState } from "react";
import { FaCheck, FaCircleInfo } from "react-icons/fa6";
import QRCode from "qrcode";
import { isPhysicalTitoTicket } from "./voucherKind";
import { shouldShowBenefitDisclaimer } from "../../utils/domainInfo";

export type VoucherData = {
  tipo_premio?: "CASHABLE";
  es_ticket?: number;
  importe?: number;
  moneda?: "ARS";
  es_mock?: boolean;
  id_conversion: number;
  qr_voucher?: string;
  descripcion_premio: string;
  nombre_campana: string;
  n_documento: string;
  nombre: string;
  apellido: string;
  /** Vista TITO (desde ticket_para_imprimir). */
  ticket_tipo?: string;
  ticket_title?: string;
  ticket_vale_numero?: string;
  ticket_validation?: string;
  ticket_venue_primary?: string;
  ticket_venue_secondary?: string;
  ticket_location?: string;
  ticket_print_iso?: string;
  ticket_expiration_iso?: string;
  ticket_vigencia_days?: number;
};

export type TicketSizeVariant = "standard" | "compact";

export interface Particle {
  id: number;
  left: string;
  top: string;
  delay: string;
  duration: string;
  size: string;
  color: string;
}

interface VoucherTicketContentProps {
  voucher: VoucherData;
  creationDate: string;
  creationTime: string;
  expirationDate: string;
  mode: "print" | "preview";
  logoSrc: string;
  sizeVariant?: TicketSizeVariant;
  onQrLoad?: () => void;
  showBenefitDisclaimer?: boolean;
}

const TicketLogo = React.memo(function TicketLogo({
  logoSrc,
}: {
  logoSrc: string;
}) {
  return (
    <div className="voucher-ticket__logo-wrap">
      <img
        src={logoSrc}
        alt=""
        aria-hidden="true"
        className="voucher-ticket__logo voucher-ticket__logo--loaded"
        loading="eager"
        decoding="sync"
      />
    </div>
  );
});

export const VoucherTicketContent: React.FC<VoucherTicketContentProps> = React.memo(
  ({
    voucher,
    creationDate,
    creationTime,
    expirationDate,
    mode,
    logoSrc,
    sizeVariant = "standard",
    onQrLoad,
  }) => {
    const [generatedQrSrc, setGeneratedQrSrc] = useState("");
    const qrValue = (voucher.qr_voucher || "").trim();
    const qrSrc = qrValue ? generatedQrSrc : "";

    useEffect(() => {
      let isCancelled = false;
      if (!qrValue) return;

      QRCode.toDataURL(qrValue, {
        width: 300,
        margin: 0,
        color: {
          dark: "#000000",
          light: "#FFFFFF",
        },
      })
        .then((dataUrl: string) => {
          if (!isCancelled) setGeneratedQrSrc(dataUrl);
        })
        .catch((error: unknown) => {
          console.error("Error generating QR data URL:", error);
          if (!isCancelled) setGeneratedQrSrc("");
        });

      return () => {
        isCancelled = true;
      };
    }, [qrValue]);

    if (voucher.tipo_premio === "CASHABLE" || isPhysicalTitoTicket(voucher)) {
      return <CashableReceipt voucher={voucher} creationDate={creationDate} creationTime={creationTime} expirationDate={expirationDate} />;
    }

    return (
      <div className={`voucher-ticket voucher-ticket--${mode} voucher-ticket--${sizeVariant}`}>
        <div
          className="voucher-ticket__safe voucher-ticket__safe--top"
          aria-hidden="true"
        />

        <div className="voucher-ticket__safe voucher-ticket__safe--content">
          <TicketLogo logoSrc={logoSrc} />


          <div className="voucher-ticket__qr-wrap">
            {qrSrc ? (
              <img
                src={qrSrc}
                alt="QR Voucher"
                className="voucher-ticket__qr"
                onLoad={() => onQrLoad?.()}
                loading="eager"
                decoding="sync"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <div className="voucher-ticket__qr" aria-hidden="true" />
            )}
            <p className="voucher-ticket__code">{voucher.qr_voucher?.toUpperCase()}</p>
          </div>

          <div className="voucher-ticket__section voucher-ticket__section--event">
            <p className="voucher-ticket__label">EVENTO</p>
            <p className="voucher-ticket__event-name">{voucher.nombre_campana}</p>
            <p className="voucher-ticket__event-date">FECHA: {creationDate}</p>
            <p className="voucher-ticket__event-time">HORA: {creationTime}</p>
          </div>

          <div className="voucher-ticket__divider" />

          <div className="voucher-ticket__section">
            <p className="voucher-ticket__label">PREMIO</p>
            <p className="voucher-ticket__prize">
              {voucher.descripcion_premio.toUpperCase()}
            </p>
          </div>

          <div className="voucher-ticket__expiry">
            <p className="ticket-date-row">
              VENCE:
              <span className="ticket-date-value">{expirationDate}</span>
            </p>
          </div>

          <div className="voucher-ticket__divider" />

          <div className="voucher-ticket__section">
            <p className="voucher-ticket__label">TITULAR</p>
            <p className="voucher-ticket__holder">
              {voucher.nombre} {voucher.apellido}
            </p>
            <p className="voucher-ticket__dni">DNI: {voucher.n_documento}</p>
          </div>

          <div className="voucher-ticket__divider voucher-ticket__divider--final" />

          {mode === "print" && shouldShowBenefitDisclaimer() && (
            <div className="voucher-ticket__footer">
              <p className="voucher-ticket__disclaimer">
                No posee valor comercial. Ticket Beneficio.
              </p>
            </div>
          )}
        </div>

        <div
          className="voucher-ticket__safe voucher-ticket__safe--bottom"
          aria-hidden="true"
        />
      </div>
    );
  },
);

export const ConfettiLayer: React.FC<{ particles: Particle[] }> = React.memo(
  ({ particles }) => {
    return (
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {particles.map((p) => (
          <div
            key={p.id}
            className="confetti-piece"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}
      </div>
    );
  },
);

interface SuccessHeaderProps {
  isCashableTicket?: boolean;
  printError?: boolean;
  type: "enrollment" | "checkin";
  printPhase: PrintPhase;
  ticketCount?: number;
}

export type PrintPhase =
  | "preparing"
  | "printing1"
  | "between"
  | "printing2"
  | "revealed";

function getSuccessHeaderCopy(
  type: "enrollment" | "checkin",
  printPhase: PrintPhase,
  ticketCount = 1,
) {
  const preparingAccent = type === "enrollment" ? "Registrando" : "Confirmando";
  const preparingPrimary = type === "enrollment" ? "Participación" : "check-in";
  const isPrinting =
    printPhase === "printing1" ||
    printPhase === "between" ||
    printPhase === "printing2";
  const printAccent =
    ticketCount > 1 && (printPhase === "between" || printPhase === "printing2")
      ? printPhase === "between"
        ? "Siguiente ticket"
        : "Imprimiendo ticket"
      : "Imprimiendo";
  const printLabel =
    ticketCount > 1 && (printPhase === "between" || printPhase === "printing2")
      ? "2 de 2"
      : ticketCount > 1
        ? "1 de 2"
        : "tu ticket";
  const readyLabel = ticketCount > 1 ? "Retirá tus Tickets" : "Retirá tu Ticket";

  if (printPhase !== "revealed") {
    return !isPrinting
      ? { accent: preparingAccent, primary: preparingPrimary }
      : { accent: printAccent, primary: printLabel };
  }

  return { accent: "LISTO", primary: readyLabel };
}

export const SuccessHeader: React.FC<SuccessHeaderProps> = ({
  type,
  printPhase,
  ticketCount = 1,
  isCashableTicket = false,
  printError = false,
}) => {
  const copy = isCashableTicket
    ? printError
      ? { accent: "No se pudo", primary: "iniciar la impresión" }
      : printPhase === "revealed"
        ? { accent: "Retirá", primary: "tu ticket" }
        : printPhase === "preparing"
          ? { accent: "Preparando", primary: "tu ticket" }
          : { accent: "Imprimiendo", primary: "tu ticket" }
    : getSuccessHeaderCopy(type, printPhase, ticketCount);

  return (
    <div className="success-header-shell kiosk-success-header animate-in fade-in slide-in-from-top-10 duration-700 transition-transform">
      <h1 className="success-title kiosk-success-title">
        <span className="success-title-tone-accent block">{copy.accent}</span>
        <span className="success-title-tone-primary block">{copy.primary}</span>
      </h1>
    </div>
  );
};

interface EnrollmentStageProps {
  isTicketVisible: boolean;
  voucher?: VoucherData | null;
  creationDate: string;
  creationTime: string;
  expirationDate: string;
  logoSrc: string;
  ticketAnimationClass: string;
  ticketSizeVariant: TicketSizeVariant;
}

export const EnrollmentStage: React.FC<EnrollmentStageProps> = ({
  isTicketVisible,
  voucher,
  creationDate,
  creationTime,
  expirationDate,
  logoSrc,
  ticketAnimationClass,
  ticketSizeVariant,
}) => {
  return (
    <div className="relative w-full flex flex-col items-center justify-center h-[38vh] md:h-[50vh] xl:h-[58vh]">
      <div className="relative flex flex-col items-center justify-start w-[400px] h-[620px] md:w-[760px] md:h-[800px] xl:h-[100%]">
        <div className="success-printer-shell kiosk-success-printer-shell">
          <div className="success-printer-tray absolute bottom-0 w-[240px] md:w-[480px] xl:w-[400px] h-3 md:h-6 bg-black/60 rounded-t-xl md:rounded-t-3xl" />
          <div className="absolute bottom-5 md:bottom-10 right-6 md:right-12 w-2.5 md:h-5 md:w-5 h-2.5 bg-success-green rounded-full shadow-[0_0_10px_#10b981] md:shadow-[0_0_20px_#10b981] animate-pulse" />
          <div className="success-printer-slot w-1/4 h-1 md:h-2 bg-black/20 rounded-full" />
        </div>

        {isTicketVisible && (
          <div className="absolute top-[12.8%] md:top-[17.4%] w-full flex justify-center overflow-hidden z-[3] h-full items-start pt-0">
            <div
              key={voucher?.id_conversion || "generic-voucher"}
              className={`success-ticket-preview kiosk-success-ticket-preview ${ticketAnimationClass}`}
              style={{ fontFamily: "Arial, sans-serif" }}
            >
              {voucher ? (
                <VoucherTicketContent
                  voucher={voucher}
                  creationDate={creationDate}
                  creationTime={creationTime}
                  expirationDate={expirationDate}
                  mode="preview"
                  logoSrc={logoSrc}
                  sizeVariant={ticketSizeVariant}
                />
              ) : (
                <div className="kiosk-voucher-empty-state">
                  <div className="w-16 h-16 md:w-32 md:h-32 bg-gray-200 rounded-lg mb-4" />
                  <div className="w-24 h-4 bg-gray-200 rounded" />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const EnrollmentStageLandscape: React.FC<EnrollmentStageProps> = ({
  isTicketVisible,
  voucher,
  creationDate,
  creationTime,
  expirationDate,
  logoSrc,
  ticketAnimationClass,
  ticketSizeVariant,
}) => {
  return (
    <div className="success-landscape-stage-shell">
      <div className="success-landscape-stage-inner">
        <div className="success-landscape-printer-wrap">
          <div className="success-printer-shell kiosk-success-printer-shell success-printer-shell--landscape">
            <div className="success-printer-tray success-printer-tray--landscape absolute bottom-0 h-5 bg-black/60 rounded-t-[1.75rem]" />
            <div className="success-printer-led success-printer-led--landscape absolute bg-success-green rounded-full shadow-[0_0_24px_#10b981] animate-pulse" />
            <div className="success-printer-slot success-printer-slot--landscape bg-black/20 rounded-full" />
          </div>

          {isTicketVisible && (
            <div className="success-landscape-ticket-viewport">
              <div
                key={voucher?.id_conversion || "generic-voucher"}
                className={`success-ticket-preview kiosk-success-ticket-preview success-ticket-preview--landscape ${ticketAnimationClass}`}
                style={{ fontFamily: "Arial, sans-serif" }}
              >
                {voucher ? (
                  <VoucherTicketContent
                    voucher={voucher}
                    creationDate={creationDate}
                    creationTime={creationTime}
                    expirationDate={expirationDate}
                    mode="preview"
                    logoSrc={logoSrc}
                    sizeVariant={ticketSizeVariant}
                  />
                ) : (
                  <div className="kiosk-voucher-empty-state">
                    <div className="w-16 h-16 md:w-32 md:h-32 bg-gray-200 rounded-lg mb-4" />
                    <div className="w-24 h-4 bg-gray-200 rounded" />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PrintInstructions: React.FC<{ isLandscape?: boolean }> = ({
  isLandscape = false,
}) => {
  return (
    <div
      className={`print:hidden w-full flex flex-col items-center screen-only ${
        isLandscape ? "max-w-[min(40vw,700px)]" : "max-w-[min(92vw,46rem)]"
      }`}
    >
      <span
        className="animate-float-y mb-2 md:mb-3 inline-flex items-center gap-2 text-sm md:text-base font-black uppercase tracking-[0.14em]"
        style={{ color: "var(--ds-notice-text)" }}
      >
        <span aria-hidden="true">↓</span>
        Retiro de la bandeja inferior del tótem
      </span>

      <div
        className="w-full rounded-[1.6rem] border-2 border-dashed px-5 py-4 md:px-7 md:py-5 backdrop-blur-sm"
        style={{
          background: "var(--ds-notice-bg)",
          borderColor: "var(--ds-notice-border)",
        }}
      >
        <div className="flex items-start gap-3 md:gap-4">
          <FaCircleInfo
            className="mt-0.5 flex-shrink-0 text-lg md:text-xl"
            style={{ color: "var(--ds-notice-text)" }}
          />
          <p
            className="text-sm md:text-base font-semibold leading-snug"
            style={{ color: "var(--ds-notice-text)" }}
          >
            Guárdalo para participar de próximas promociones o deposítalo en las
            urnas de sorteos si el premio lo requiere.
          </p>
        </div>
      </div>
    </div>
  );
};

export const CheckinStage: React.FC = () => {
  return (
    <div className="kiosk-checkin-shell">
      <div className="absolute inset-0 border-4 md:border-8 border-dashed border-success-green/30 rounded-full animate-pulse-soft" />
      <FaCheck className="text-8xl md:text-[180px] text-success-green kiosk-inline-loader-icon" />
    </div>
  );
};

interface SuccessCloseButtonProps {
  primaryActionLabel?: string;
  onDone: () => void;
  onShowGoodbye: () => void;
  isLandscape?: boolean;
  fixed?: boolean;
  type?: "enrollment" | "checkin";
  printPhase?: PrintPhase;
  ticketCount?: number;
  noticeMessage?: string | null;
  participantName?: string | null;
  eventName?: string | null;
  creationDate?: string | null;
  creationTime?: string | null;
}

function getActionConfirmationText(
  type: "enrollment" | "checkin",
  participantName?: string | null,
  eventName?: string | null,
  creationDate?: string | null,
  creationTime?: string | null,
) {
  const firstName = String(participantName || "").trim().split(/\s+/)[0] || "Cliente";
  if (type === "checkin") {
    return {
      title: `Listo, ${firstName}`,
      subtitle1: `Tu participación en ${eventName || "el evento"}`,
      subtitle2: `fue confirmada`,
    };
  }
  return {
    title: "Estás anotado",
    subtitle1: `Te esperamos el ${creationDate || "--/--/----"}`,
    subtitle2: `a las ${creationTime || "--:--"}`,
  };
}

export const SuccessCloseButton: React.FC<SuccessCloseButtonProps> = ({
  primaryActionLabel = "Volver a Inicio",
  onDone,
  onShowGoodbye,
  isLandscape = false,
  fixed = true,
  type = "enrollment",
  printPhase = "preparing",
  ticketCount = 1,
  noticeMessage = null,
  participantName,
  eventName,
  creationDate,
  creationTime,
}) => {
  void printPhase;
  void ticketCount;
  const confirmation = getActionConfirmationText(type, participantName, eventName, creationDate, creationTime);

  const wrapperClasses = fixed
    ? `success-close-wrap fixed z-[45] flex items-center gap-3 md:gap-4 screen-only ${isLandscape ? "success-close-wrap--landscape" : "left-1/2 -translate-x-1/2 bottom-[calc(170px+env(safe-area-inset-bottom,0px))] md:bottom-[calc(210px+env(safe-area-inset-bottom,0px))]"}`
    : "success-close-wrap success-close-wrap--inline flex items-center justify-center gap-3 md:gap-4 screen-only w-full";

  return (
    <div className={wrapperClasses}>
      {isLandscape && (
        <div className="success-landscape-status">
        <div className="success-landscape-status__header">
            <span className="success-title-tone-accent block">{confirmation.title}</span>
            <span className="success-title-tone-primary block">{confirmation.subtitle1}</span>
            <span className="success-title-tone-primary block">{confirmation.subtitle2}</span>
        </div>
          {noticeMessage && (
            <div className="success-landscape-status__notice">{noticeMessage}</div>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={onDone}
        aria-label={primaryActionLabel}
        className={`success-close-action${isLandscape ? " success-close-action--landscape" : ""}`}
      >
        <span>{primaryActionLabel}</span>
      </button>
      <button
        type="button"
        onClick={onShowGoodbye}
        aria-label="Cerrar sesión"
        className={`success-clear-action${isLandscape ? " success-clear-action--landscape" : ""}`}
      >
        Cerrar sesión
      </button>
    </div>
  );
};

import React, { useEffect, useReducer, useState } from "react";
import { FaXmark } from "react-icons/fa6";
import QRCode from "qrcode";
import { type VoucherData } from "../hooks/useClientApi";
import { shouldShowBenefitDisclaimer } from "../utils/domainInfo";

interface VoucherInfoScreenProps {
  voucher: VoucherData;
  logoSrc: string;
  onDone: () => void;
}

type VoucherInfoState = {
  isQrLoaded: boolean;
  timeLeft: number;
};

type VoucherInfoAction = { type: "tick" } | { type: "qrReady" };

const initialVoucherInfoState: VoucherInfoState = {
  isQrLoaded: false,
  timeLeft: 15,
};

function voucherInfoReducer(
  state: VoucherInfoState,
  action: VoucherInfoAction,
): VoucherInfoState {
  switch (action.type) {
    case "tick":
      return {
        ...state,
        timeLeft: Math.max(0, state.timeLeft - 1),
      };
    case "qrReady":
      if (state.isQrLoaded) return state;
      return {
        ...state,
        isQrLoaded: true,
      };
    default:
      return state;
  }
}

export const VoucherInfoScreen: React.FC<VoucherInfoScreenProps> = ({
  voucher,
  logoSrc,
  onDone,
}) => {
  const [state, dispatch] = useReducer(voucherInfoReducer, initialVoucherInfoState);
  const [qrSrc, setQrSrc] = useState("");

  useEffect(() => {
    let isCancelled = false;
    const value = (voucher.qr_voucher || "").trim();

    if (!value) return () => { isCancelled = true; };

    QRCode.toDataURL(value, {
      width: 300,
      margin: 0,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    })
      .then((dataUrl: string) => {
        if (isCancelled) return;
        setQrSrc(dataUrl);
        dispatch({ type: "qrReady" });
      })
      .catch((error: unknown) => {
        console.error("QR generation failed:", error);
        if (!isCancelled) setQrSrc("");
      });

    return () => {
      isCancelled = true;
    };
  }, [voucher.qr_voucher]);

  useEffect(() => {
    const timer = setInterval(() => {
      dispatch({ type: "tick" });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (state.timeLeft === 0) {
      onDone();
    }
  }, [state.timeLeft, onDone]);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      if (!state.isQrLoaded) {
        console.warn("QR load timeout, printing anyway");
        dispatch({ type: "qrReady" });
      }
    }, 3000);

    if (state.isQrLoaded) {
      const printTimer = setTimeout(() => {
        window.print();
      }, 800);
      return () => {
        clearTimeout(printTimer);
        clearTimeout(fallbackTimer);
      };
    }

    return () => clearTimeout(fallbackTimer);
  }, [state.isQrLoaded]);

  const radius = 30;
  const stroke = 4;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (state.timeLeft / 15) * circumference;

  return (
    <div className="kiosk-page items-center justify-center">
      <div className="printable-ticket-layout voucher-info-printable hidden flex-col items-center w-[80mm] mx-auto p-0 bg-white text-black text-center font-bold">
        <div className="voucher-ticket voucher-ticket--print w-full">
        <div className="mb-[12mm]">
          <img src={logoSrc} alt="Logo" className="w-[48mm] h-auto object-contain" />
        </div>

        <div className="mb-[12mm]">
          {voucher.qr_voucher && (
            <>
              {qrSrc ? (
                <img
                  src={qrSrc}
                  alt="Voucher QR"
                  className="w-[50mm] h-[50mm] block p-[4mm] border border-[#eee] box-border"
                  onLoad={() => dispatch({ type: "qrReady" })}
                />
              ) : (
                <div className="w-[50mm] h-[50mm] block p-[4mm] border border-[#eee] box-border" />
              )}
              <div className="text-[18pt] font-black mt-[8mm] tracking-[0.08em]">
                {voucher.qr_voucher?.toUpperCase()}
              </div>
            </>
          )}
        </div>

        <div className="text-[10pt] leading-[1.8] w-full">
          <div className="mt-[4mm] pt-[4mm] pb-[2mm]">
            <span className="text-[8pt] text-[#666] block mb-[1mm]">
              CONCEPTO DEL PREMIO
            </span>
            <span className="text-[14pt] font-black block">
              {voucher.descripcion_premio.toUpperCase()}
            </span>
          </div>

          <div className="text-left inline-block w-full py-[1mm] px-[6mm] m-0">
            <p className="ticket-date-row my-[1mm] text-[9pt]">
              FECHA EMISION:{" "}
              <span className="ticket-date-value float-right">
                {new Date(voucher.fecha_creacion).toLocaleDateString("es-AR")}
              </span>
            </p>
            <p className="ticket-date-row my-[1mm] text-[9pt]">
              FECHA VENCIMIENTO:{" "}
              <span className="ticket-date-value float-right">
                {new Date(voucher.fecha_hasta).toLocaleDateString("es-AR")}
              </span>
            </p>
          </div>

          <div className="w-full border-t border-dashed border-[#c4c4c4] my-[2mm] mb-[3mm]" />

          <div className="mt-0 py-[3mm] px-[4mm] pb-[2mm]">
            <span className="text-[8pt] text-[#666] block mb-[1mm]">
              TITULAR DEL VOUCHER
            </span>
            <p className="my-[1mm] text-[14pt] font-black uppercase">
              {voucher.nombre} {voucher.apellido}
            </p>
            <p className="mt-[1mm] mb-[2mm] text-[11pt]">DNI: {voucher.n_documento}</p>
            <div className="w-full border-t border-dashed border-[#c4c4c4] mt-[2mm]" />
          </div>

          {shouldShowBenefitDisclaimer() && (
            <div className="voucher-ticket__footer">
              <div className="voucher-ticket__disclaimer">
                No posee valor comercial. Ticket Beneficio.
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      <div className="kiosk-voucher-preview-card animate-page-show">
        <h2 className="text-white text-[32px] md:text-6xl font-black mb-12 uppercase tracking-tight text-center">
          Voucher Encontrado
        </h2>

        <div className="kiosk-voucher-qr-shell">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="Voucher QR"
              className="w-48 h-48 md:w-64 md:h-64"
              onError={(e) => {
                e.currentTarget.style.display = "none";
                console.error("QR Image failed to load");
              }}
            />
          ) : (
            <div className="w-48 h-48 md:w-64 md:h-64" />
          )}
          <p className="text-navy-950 font-black text-2xl md:text-4xl mt-4 tracking-[0.04em] font-mono">
            {voucher?.qr_voucher?.toUpperCase()}
          </p>
        </div>

        <div className="flex flex-col gap-3 text-center mb-10">
          <p className="text-brand-red text-xl md:text-4xl font-black uppercase tracking-widest leading-tight">
            {voucher.descripcion_premio}
          </p>
          <p className="text-white text-2xl md:text-4xl font-bold">
            {voucher.nombre} {voucher.apellido}
          </p>
          <p className="text-white/40 text-lg md:text-3xl font-mono">
            DNI: {voucher.n_documento}
          </p>
        </div>
      </div>

      <div className="mt-12 flex justify-center screen-only">
        <button type="button" onClick={onDone} aria-label="Finalizar" className="kiosk-close-ring-btn">
          <svg
            height={radius * 2}
            width={radius * 2}
            className="absolute transform -rotate-90 text-brand-red"
          >
            <circle
              stroke="#1E293B"
              strokeWidth={stroke}
              fill="transparent"
              r={normalizedRadius}
              cx={radius}
              cy={radius}
            />
            <circle
              stroke="currentColor"
              strokeDasharray={circumference + " " + circumference}
              style={{ strokeDashoffset }}
              strokeWidth={stroke}
              fill="transparent"
              r={normalizedRadius}
              cx={radius}
              cy={radius}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
          </svg>
          <FaXmark className="text-2xl text-white" />
        </button>
      </div>
    </div>
  );
};

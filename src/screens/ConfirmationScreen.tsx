import { ConfirmationPrizeLoader } from "./ConfirmationPrizeLoader";
import { ConfirmationSummary } from "./ConfirmationSummary";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FaArrowLeft,
  FaArrowRight,
  FaCircleNotch,
} from "react-icons/fa6";
import { CountdownTimer } from "../components/CountdownTimer";
import { useTapCooldown } from "../hooks/useTapCooldown";
import {
  fetchPrizeFromQrLocal,
  fetchPrizeFromQrWeb,
  fetchPrizesByCampaignId,
  type PrizeResponse,
} from "../services/prizeApi";
import { isGen2TicketPrintingEnabledForSite } from "../utils/gen2Availability";
import {
  formatPrizeErrorCtaLabel,
  isPrizePromotionNotFound,
  PrizeFetchError,
} from "../utils/prizeErrorMessage";
import {
  connectGen2PrinterWithRetries,
  getGen2ConnectionErrorMessage,
  loadGen2Printer,
} from "../services/gen2Printer";
import { ConfirmationTicketStatusView } from "./ConfirmationTicketStatusView";
import { ConfirmationPrizeOptionRow } from "./ConfirmationPrizeOptionRow";
import { ConfirmationUnavailableDetail } from "./ConfirmationUnavailableDetail";

interface Prize {
  id_premio: number;
  descripcion_premio: string;
  estado: string;
  es_ticket?: number | boolean | null;
}

interface ConfirmationScreenProps {
  cashable?: boolean;
  localPrizeResponse?: PrizeResponse;
  participantName: string;
  participantDni?: string;
  campaignId: string;
  raffleTitle: string;
  qrLocalPrize?: { campaignCode: string; prizeId: number } | null;
  qrAccionWebCode?: string | null;
  webBeneficiaryName?: string;
  awaitingParticipantDni?: boolean;
  /** QR local inválido sin DNI: deja de escuchar documento en el totem. */
  onQrCampaignBlockedWithoutParticipant?: () => void;
  onConfirm: (prizeIds: number[], ticketPrizeIds: number[]) => void;
  onReportFlowError: (message: string) => void;
  onBeginProcessing?: (message?: string) => void;
  onCancel: () => void;
  onClearScanData: () => void;
  hasScanData: boolean;
  secondsLeft?: number;
  isLingering?: boolean;
}

type ConfirmButtonProps = {
  isLoading: boolean;
  onClick: () => void;
  cooldown: boolean;
  className?: string;
};

const ConfirmButton: React.FC<ConfirmButtonProps> = ({
  isLoading,
  onClick,
  cooldown,
  className = "",
}) => (
  <button
    type="button"
    onClick={onClick}
    data-cooldown={cooldown ? "true" : undefined}
    aria-busy={isLoading}
    className={`confirmation-confirm-btn kiosk-confirm-cta kiosk-cta-with-loader ${className}`}
  >
    <span className="confirmation-confirm-label text-3xl md:text-4xl font-black uppercase tracking-[0.08em]">
      CONFIRMAR
    </span>
    {isLoading ? (
      <FaCircleNotch className="kiosk-radiant-spinner confirmation-confirm-icon text-3xl md:text-4xl" />
    ) : (
      <FaArrowRight className="confirmation-confirm-icon text-3xl md:text-4xl" />
    )}
  </button>
);

export const ConfirmationScreen: React.FC<ConfirmationScreenProps> = ({
  cashable = false,
  localPrizeResponse,
  participantName,
  participantDni = "",
  campaignId,
  raffleTitle,
  qrLocalPrize = null,
  qrAccionWebCode = null,
  webBeneficiaryName,
  awaitingParticipantDni = false,
  onQrCampaignBlockedWithoutParticipant,
  onConfirm,
  onReportFlowError,
  onBeginProcessing,
  onCancel,
  onClearScanData,
  hasScanData,
  secondsLeft,
  isLingering,
}) => {
  const [selectedPrizeIds, setSelectedPrizeIds] = useState<number[]>([]);
  const [isConnectingPrinter, setIsConnectingPrinter] = useState(false);
  const backTap = useTapCooldown();
  const confirmTap = useTapCooldown(1000);
  const prizeTap = useTapCooldown(1000);
  const confirmDelayTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!localPrizeResponse && isGen2TicketPrintingEnabledForSite()) {
      void loadGen2Printer().catch((reason) => {
        console.warn("[Gen2] No se pudo precargar la librería de impresión", reason);
      });
    }
    return () => {
      if (confirmDelayTimeoutRef.current !== null) {
        window.clearTimeout(confirmDelayTimeoutRef.current);
      }
    };
  }, [localPrizeResponse]);

  const normalizedParticipantDni = participantDni.trim();
  const qrLocalQueryKey = qrLocalPrize
    ? ([
        "prizes",
        "qr-local",
        qrLocalPrize.campaignCode,
        qrLocalPrize.prizeId,
        normalizedParticipantDni,
      ] as const)
    : null;

  const needsDniForCampaignPrizes =
    cashable && !qrAccionWebCode && !qrLocalPrize;

  const {
    data: remotePrizes,
    isLoading: isLoadingRemote,
    error: remoteError,
  } = useQuery({
    queryKey: qrAccionWebCode
      ? ["prizes", "qr-web", qrAccionWebCode]
      : qrLocalQueryKey ?? ["prizes", campaignId, normalizedParticipantDni],
    queryFn: (): Promise<PrizeResponse> =>
      qrAccionWebCode
        ? fetchPrizeFromQrWeb(qrAccionWebCode)
        : qrLocalPrize
          ? fetchPrizeFromQrLocal(
              qrLocalPrize.campaignCode,
              qrLocalPrize.prizeId,
              normalizedParticipantDni || undefined,
            )
          : fetchPrizesByCampaignId(
              campaignId,
              normalizedParticipantDni || undefined,
            ),
    enabled: !localPrizeResponse && (qrAccionWebCode
      ? Boolean(qrAccionWebCode.trim())
      : qrLocalPrize
        ? Boolean(qrLocalPrize.campaignCode && qrLocalPrize.prizeId > 0)
        : Boolean(campaignId) &&
          (!needsDniForCampaignPrizes || Boolean(normalizedParticipantDni))),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Totem: cada entrada a confirmación debe traer premios actuales (segmentación/stock).
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const prizeResponse = localPrizeResponse ?? remotePrizes ?? { prizes: [], premio_compuesto: 0, tiene_config: false };
  const isLoading = !localPrizeResponse && isLoadingRemote;
  const error = localPrizeResponse ? null : remoteError;

  useEffect(() => {
    setSelectedPrizeIds([]);
  }, [
    campaignId,
    normalizedParticipantDni,
    qrLocalPrize?.campaignCode,
    qrLocalPrize?.prizeId,
    qrAccionWebCode,
  ]);

  const prizes = prizeResponse.prizes;
  const allowsMultiplePrizes = cashable && prizeResponse.premio_compuesto === 1;
  const effectiveSelectedPrizeIds = useMemo(() => {
    const availableIds = new Set(prizes.map((prize) => prize.id_premio));
    const validSelectedIds = selectedPrizeIds.filter((id) => availableIds.has(id));
    if (validSelectedIds.length > 0) {
      return (allowsMultiplePrizes ? validSelectedIds : validSelectedIds.slice(0, 1)).slice(0, 2);
    }
    return prizes.length === 1 ? [prizes[0].id_premio] : [];
  }, [allowsMultiplePrizes, prizes, selectedPrizeIds]);
  const selectedPrizeIdsSet = new Set(effectiveSelectedPrizeIds);

  const prizeUnavailable = Boolean(error);
  const prizeFetchError =
    error instanceof PrizeFetchError ? error : null;
  const prizeQueryFailed = prizeUnavailable &&
    (!prizeFetchError || (prizeFetchError.httpStatus ?? 0) >= 500);
  const unavailableCtaLabel = prizeQueryFailed
    ? "NO PUDIMOS CONSULTAR"
    : formatPrizeErrorCtaLabel(error);

  const resolvedCampaignName =
    prizeResponse.nombre_campana?.trim() ||
    prizeFetchError?.nombreCampana?.trim() ||
    null;

  const displayCampaignTitle = (() => {
    if (isLoading && !resolvedCampaignName) return "Cargando promoción...";
    if (
      qrLocalPrize &&
      prizeFetchError &&
      isPrizePromotionNotFound(prizeFetchError)
    ) {
      return "Promoción no encontrada";
    }
    return resolvedCampaignName || raffleTitle;
  })();

  const showParticipantCard =
    !qrLocalPrize ||
    Boolean(normalizedParticipantDni) ||
    (!isLoading && !prizeUnavailable);

  const effectiveAwaitingParticipantDni =
    awaitingParticipantDni && !prizeUnavailable && !isLoading;

  const useTicketStatusLayout = Boolean(qrLocalPrize && cashable);
  const showTicketStatusShell =
    useTicketStatusLayout && (isLoading || (prizeUnavailable && !prizeQueryFailed));
  const ticketStatusError = prizeFetchError;

  useEffect(() => {
    if (!qrLocalPrize || normalizedParticipantDni || isLoading || !prizeUnavailable) {
      return;
    }
    onQrCampaignBlockedWithoutParticipant?.();
  }, [
    isLoading,
    normalizedParticipantDni,
    onQrCampaignBlockedWithoutParticipant,
    prizeUnavailable,
    qrLocalPrize,
  ]);

  const handlePrizePress = (prizeId: number) => {
    setSelectedPrizeIds((current) => {
      if (!allowsMultiplePrizes) return [prizeId];
      if (current.includes(prizeId)) return current.filter((id) => id !== prizeId);
      return current.length < 2 ? [...current, prizeId] : current;
    });
  };

  const handleConfirmPress = () => {
    if (
      effectiveAwaitingParticipantDni ||
      effectiveSelectedPrizeIds.length === 0 ||
      prizeUnavailable
    ) {
      return;
    }

    const selectedPrizes = effectiveSelectedPrizeIds
      .map((id) => prizes.find((prize) => prize.id_premio === id))
      .filter((prize): prize is Prize => Boolean(prize));
    const useGen2 = !localPrizeResponse && isGen2TicketPrintingEnabledForSite();
    const hasTicketPrize =
      useGen2 &&
      selectedPrizes.some((prize) => Number(prize.es_ticket ?? 0) === 1);

    console.groupCollapsed("[conversion] Premios a convertir");
    selectedPrizes.forEach((prize) => {
      console.info({
        id_premio: prize.id_premio,
        descripcion_premio: prize.descripcion_premio,
        tipo: Number(prize.es_ticket ?? 0) === 1 ? "ticket" : "voucher",
        es_ticket: prize.es_ticket ?? 0,
      });
    });
    console.groupEnd();

    confirmTap.runWithCooldown(() => {
      void (async () => {
        if (hasTicketPrize) {
          onBeginProcessing?.("Procesando premio");
          setIsConnectingPrinter(true);
          try {
            // La conexión debe iniciarse dentro del click, antes de que el
            // flujo haga requests de red y Web Serial pierda la activación.
            await connectGen2PrinterWithRetries();
            console.info(
              "[Gen2] Impresora conectada; el estado se consulta al imprimir el ticket.",
            );
          } catch (reason) {
            console.error("[Gen2] No se pudo conectar la impresora de tickets", reason);
            onReportFlowError(getGen2ConnectionErrorMessage());
            return;
          } finally {
            setIsConnectingPrinter(false);
          }
        }

        confirmDelayTimeoutRef.current = window.setTimeout(() => {
          onConfirm(
            effectiveSelectedPrizeIds,
            useGen2
              ? selectedPrizes
                  .filter((prize) => Number(prize.es_ticket ?? 0) === 1)
                  .map((prize) => prize.id_premio)
              : [],
          );
          confirmDelayTimeoutRef.current = null;
        }, 1000);
      })();
    });
  };

  return (
    <div
      className={`kiosk-page confirmation-screen overflow-x-hidden${
        showTicketStatusShell ? " confirmation-screen--ticket-status" : ""
      }`}
    >
      <header className="confirmation-header flex items-center justify-between mb-8 h-[132px] z-10 shrink-0">
        <button
          type="button"
          onClick={() => backTap.runWithCooldown(onCancel)}
          data-cooldown={backTap.isCoolingDown ? "true" : undefined}
          aria-label="Volver"
          className="confirmation-back-btn kiosk-back-btn"
        >
          <FaArrowLeft className="text-5xl text-white" />
        </button>

        <div className="flex justify-end">
          <CountdownTimer
            secondsLeft={secondsLeft}
            isLingering={isLingering}
            onClearScanData={onClearScanData}
            hasScanData={hasScanData}
          />
        </div>
      </header>

      <div className="confirmation-main flex-1 min-h-0 relative z-10 px-4 pt-2 md:pt-4 w-full max-w-full overflow-y-auto custom-scrollbar pr-4 kiosk-bottom-safe">
        {showTicketStatusShell ? (
          <ConfirmationTicketStatusView
            isLoading={isLoading}
            campaignName={displayCampaignTitle}
            error={ticketStatusError}
            cashable={cashable}
            participantName={
              showParticipantCard ? participantName : undefined
            }
          />
        ) : (
        <div className="confirmation-layout flex min-h-full w-full flex-col items-center justify-start">
          <ConfirmationSummary
            title={cashable ? "Elegí tu premio y" : "Revisá tus datos y"}
            emphasis={cashable ? "confirmá tu ticket" : "Confirmá tu registro"}
            campaignLabel={cashable ? "Promoción seleccionada" : "Sorteo seleccionado"}
            campaignName={displayCampaignTitle}
            participantName={showParticipantCard ? participantName : undefined}
            awaitingDni={effectiveAwaitingParticipantDni}
            beneficiaryName={webBeneficiaryName}
          />

          <section className="confirmation-prize-column w-full min-w-0">
            <div className="confirmation-prize-panel kiosk-confirm-prize-panel">
              <h2 className="confirmation-prize-heading text-center text-[2.55rem] md:text-[2.9rem] font-black tracking-tight text-brand-red mb-7">
                Tu premio
              </h2>
              {cashable && allowsMultiplePrizes ? (
                <p className="confirmation-prize-multi-hint mb-5 text-center text-xl font-bold">
                  Elegí hasta 2 premios ({effectiveSelectedPrizeIds.length}/2)
                </p>
              ) : null}

              <div className="confirmation-prize-body flex flex-col gap-6 max-w-full min-h-0">
                {isLoading ? (
                  <ConfirmationPrizeLoader />
                ) : ticketStatusError && !prizeQueryFailed ? (
                  <ConfirmationUnavailableDetail error={ticketStatusError} />
                ) : prizeQueryFailed || prizes.length === 0 ? (
                  <div className="confirmation-empty">
                    <div role="status" aria-live="polite">
                      <h3 className="confirmation-empty__title">
                        {prizeQueryFailed ? "No pudimos consultar los premios" : "No hay premios disponibles"}
                      </h3>
                      <p className="confirmation-empty__detail">
                        {prizeQueryFailed
                          ? "Volvé e intentá de nuevo en unos minutos. Si el problema sigue, acercate a Atención al Cliente."
                          : "Volvé para elegir otra opción."}
                      </p>
                    </div>
                    <button type="button" className="confirmation-empty__back" onClick={() => backTap.runWithCooldown(onCancel)}>
                      Volver
                    </button>
                  </div>
                ) : (
                  <div className="confirmation-prize-list flex flex-col gap-5 w-full">
                    {prizes.map((prize: Prize) => (
                      <ConfirmationPrizeOptionRow
                        key={prize.id_premio}
                        prize={prize}
                        selected={selectedPrizeIdsSet.has(
                          prize.id_premio,
                        )}
                        cooldown={prizeTap.isCoolingDown}
                        onPress={() =>
                          prizeTap.runWithCooldown(() =>
                            handlePrizePress(prize.id_premio),
                          )
                        }
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="confirmation-desktop-cta hidden">
                {effectiveSelectedPrizeIds.length > 0 ? (
                  <ConfirmButton
                    className="confirmation-confirm-btn--wide"
                    isLoading={confirmTap.isCoolingDown || isConnectingPrinter}
                    onClick={handleConfirmPress}
                    cooldown={confirmTap.isCoolingDown || isConnectingPrinter}
                  />
                ) : null}
              </div>
            </div>
          </section>
        </div>
        )}
      </div>

      {showTicketStatusShell && !isLoading && prizeUnavailable && (
        <div className="confirmation-mobile-cta mt-auto space-y-6 relative z-10 px-4 w-full max-w-full kiosk-bottom-safe">
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="confirmation-confirm-btn confirmation-confirm-btn--unavailable kiosk-confirm-cta w-full opacity-85 cursor-not-allowed"
          >
            <span className="confirmation-confirm-label confirmation-confirm-label--unavailable text-2xl md:text-3xl font-black uppercase tracking-[0.06em] leading-tight text-center px-2">
              {unavailableCtaLabel}
            </span>
          </button>
        </div>
      )}

      {!showTicketStatusShell &&
      !effectiveAwaitingParticipantDni &&
      (effectiveSelectedPrizeIds.length > 0 || prizeUnavailable) && (
        <div className="confirmation-mobile-cta mt-auto space-y-6 relative z-10 px-4 w-full max-w-full kiosk-bottom-safe animate-in fade-in slide-in-from-bottom-10 duration-500 transition-transform">
          {prizeUnavailable ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="confirmation-confirm-btn confirmation-confirm-btn--unavailable kiosk-confirm-cta w-full opacity-80 cursor-not-allowed"
            >
              <span className="confirmation-confirm-label confirmation-confirm-label--unavailable text-2xl md:text-3xl font-black uppercase tracking-[0.06em] leading-tight text-center px-2">
                {unavailableCtaLabel}
              </span>
            </button>
          ) : (
            <ConfirmButton
              isLoading={confirmTap.isCoolingDown || isConnectingPrinter}
              onClick={handleConfirmPress}
              cooldown={confirmTap.isCoolingDown || isConnectingPrinter}
            />
          )}
        </div>
      )}
    </div>
  );
};

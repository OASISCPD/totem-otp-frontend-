import type { FC } from "react";
import { FaCircleNotch } from "react-icons/fa6";

interface CampaignInscribeButtonProps {
  isPending: boolean;
  isBusy: boolean;
  onSelect: () => void;
  ariaLabel?: string;
}

export const CampaignInscribeButton: FC<CampaignInscribeButtonProps> = ({
  isPending,
  isBusy,
  ariaLabel,
  onSelect,
}) => (
  <button
    type="button"
    onClick={(event) => {
      event.stopPropagation();
      onSelect();
    }}
    aria-label={ariaLabel}
    disabled={isBusy}
    data-cooldown={isPending ? "true" : undefined}
    className="kiosk-pressable group relative w-full flex items-center justify-center gap-2 md:gap-3 xl:gap-4 px-5 md:px-7 xl:px-8 h-11 md:h-13 xl:h-16 2xl:h-20 rounded-full xl:rounded-[2rem] text-white font-black uppercase tracking-widest xl:tracking-[0.16em] text-[11px] md:text-sm xl:text-xl 2xl:text-2xl bg-gradient-to-tr from-brand-red to-brand-red-bright shadow-[0_7px_18px_rgb(var(--brand-red-rgb)/0.32)] xl:shadow-[0_8px_18px_rgb(var(--brand-red-rgb)/0.3)] border border-white/10 active:scale-95 transition-transform overflow-hidden"
  >
    {/* Inner Shine Effect */}
    <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

    <span className="raffle-available-cta-label relative z-10">Inscribirse</span>
    {isPending ? (
      <FaCircleNotch className="kiosk-radiant-spinner relative z-10 text-xs md:text-base xl:text-2xl 2xl:text-3xl raffle-available-cta-icon" />
    ) : null}
  </button>
);


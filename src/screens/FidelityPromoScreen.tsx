import React from "react";
import { FaChevronLeft } from "react-icons/fa6";
import { CountdownTimer } from "../components/CountdownTimer";

type FidelityPromoScreenProps = {
  onBack: () => void;
  onDone: () => void;
  userDni?: string;
  secondsLeft?: number;
  isLingering?: boolean;
};

const PRIZES = [50000, 50000, 75000, 100000, 125000, 150000];
const REVEAL_ALL = true;
const PRINTING_MS = 2600;
const ALREADY_PLAYED_STORAGE_KEY = "fidelity-promo-played-v1";

const FIDELITY_GAME_CSS = `
        .fidelity-game-screen {
          position: relative;
          overflow: hidden;
          background: radial-gradient(120% 80% at 50% -10%, #3D0B0D 0%, #240808 38%, #020101 78%);
        }
        .fidelity-noise {
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: .16;
          mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E");
        }
        .fidelity-kicker {
          width: 100%;
          max-width: 52rem;
          margin: 0 auto;
          padding: 1.2rem 2rem;
          font-family: var(--font-campaign);
          font-size: clamp(1.1rem, 1.6vw, 1.5rem);
          font-weight: 600;
          letter-spacing: 0.26em;
          line-height: 1.2;
          text-transform: uppercase;
          color: #F0E6CB;
          background: linear-gradient(90deg, transparent, rgba(110,21,26,.65) 22%, rgba(179,46,51,.5) 50%, rgba(110,21,26,.65) 78%, transparent);
          border-top: 1px solid rgba(205,159,101,.5);
          border-bottom: 1px solid rgba(205,159,101,.5);
          text-shadow: 0 0 38px rgba(205,159,101,.45), 0 2px 6px rgba(0,0,0,.6);
        }
        .fidelity-title {
          font-family: var(--font-campaign);
          font-size: clamp(3.2rem, 6.5vw, 5.5rem);
          font-weight: 800;
          letter-spacing: -0.035em;
          line-height: .96;
          text-transform: uppercase;
          color: #F7EFDC;
          text-shadow: 0 0 24px rgba(205,159,101,0.18), 0 2px 12px rgba(0,0,0,0.72);
        }
        .fidelity-title-accent {
          font-style: normal;
          color: #E5BE7A;
        }
        .fidelity-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 2.5rem 3.5rem;
          width: min(100%, 40rem);
          margin: 0 auto;
          perspective: 1400px;
          padding: .6rem 0 1.6rem;
        }
        .fidelity-envelope {
          position: relative;
          aspect-ratio: 1.5 / 1;
          background: none;
          border: 0;
          padding: 0;
          transform-style: preserve-3d;
          transition: transform .58s cubic-bezier(.2,.9,.3,1), opacity .5s ease, filter .5s ease;
        }
        .fidelity-envelope:not(:disabled) {
          cursor: pointer;
        }
        .fidelity-envelope-card {
          position: absolute;
          inset: 0;
          transform-style: preserve-3d;
          transition: transform .85s cubic-bezier(.3,.9,.3,1), filter .45s ease;
        }
        .fidelity-envelope.is-open .fidelity-envelope-card {
          transform: rotateY(180deg);
        }
        .fidelity-envelope-face {
          position: absolute;
          inset: 0;
          backface-visibility: hidden;
          border-radius: 4px;
          overflow: hidden;
        }
        .fidelity-envelope-face--front {
          filter: drop-shadow(0 18px 34px rgba(0,0,0,.75));
        }
        .fidelity-envelope-svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .fidelity-envelope-face--back {
          transform: rotateY(180deg);
          display: grid;
          place-items: center;
          background: linear-gradient(160deg,#F7EFDC,#D9C49B);
          border: 1px solid #CD9F65;
          box-shadow: 0 20px 50px -18px rgba(0,0,0,.9);
          color: #6E151A;
        }
        .fidelity-envelope-amount {
          font-family: var(--font-body);
          font-size: clamp(1.3rem, 2.6vw, 1.8rem);
          font-weight: 500;
          line-height: 1.15;
        }
        .fidelity-envelope-cap {
          font-family: var(--font-campaign);
          font-size: .85rem;
          font-weight: 600;
          letter-spacing: .26em;
          text-transform: uppercase;
          color: #8A5F32;
        }
        .fidelity-hint {
          font-family: var(--font-campaign);
          font-size: clamp(.9rem, 1.2vw, 1.1rem);
          font-weight: 600;
          letter-spacing: .26em;
          line-height: 1.2;
          text-transform: uppercase;
          color: #CD9F65;
        }
        .fidelity-header-block {
          width: 100%;
          max-width: 50rem;
          padding-top: clamp(5rem, 12vh, 9rem);
        }
        .fidelity-start-wrap {
          min-height: 8rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fidelity-result-card {
          width: min(92vw, 36rem);
          padding: 2.8rem 2.4rem 2.4rem;
        }
        .fidelity-action {
          font-family: var(--font-campaign);
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .fidelity-action--invite {
          position: relative;
          isolation: isolate;
          overflow: hidden;
        }
        .fidelity-action--invite::before {
          content: "";
          position: absolute;
          top: 0;
          left: -32%;
          width: 30%;
          height: 100%;
          background: linear-gradient(
            90deg,
            rgba(255,255,255,0) 0%,
            rgba(255,255,255,.08) 30%,
            rgba(255,248,223,.32) 50%,
            rgba(255,255,255,.08) 70%,
            rgba(255,255,255,0) 100%
          );
          transform: skewX(-18deg);
          opacity: .9;
          animation: fidelity-cta-sheen 4.6s ease-in-out infinite;
          pointer-events: none;
        }
        .fidelity-action--invite::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,.16),
            0 12px 28px -14px rgba(179,46,51,.55);
          pointer-events: none;
        }
        .fidelity-result-label {
          font-family: var(--font-campaign);
          font-size: .9rem;
          font-weight: 600;
          letter-spacing: .26em;
          text-transform: uppercase;
          color: #CD9F65;
        }
        .fidelity-result-prize {
          font-family: var(--font-campaign);
          font-weight: 800;
          letter-spacing: -0.035em;
          line-height: .96;
          color: #F0E6CB;
        }
        .fidelity-result-sub {
          font-family: var(--font-body);
          font-weight: 500;
          line-height: 1.2;
          color: rgba(255,255,255,.78);
        }
        .fidelity-print-lite {
          position: relative;
          width: min(100%, 18.5rem);
          height: 16rem;
          margin: 0 auto;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          overflow: hidden;
        }
        .fidelity-printer-shell {
          position: absolute;
          top: 1.8rem;
          left: 50%;
          width: 14rem;
          height: 8rem;
          border-radius: 1.5rem;
          border: 1px solid rgba(255,255,255,.05);
          background: linear-gradient(180deg, rgba(76,76,88,.96), rgba(24,24,29,.98));
          transform: translateX(-50%);
          box-shadow:
            0 1.8rem 2.8rem rgba(0,0,0,.42),
            inset 0 1px 0 rgba(255,255,255,.12);
        }
        .fidelity-printer-slot {
          position: absolute;
          left: 50%;
          top: 1.25rem;
          width: 4.4rem;
          height: .5rem;
          border-radius: 999px;
          background: rgba(0,0,0,.42);
          transform: translateX(-50%);
        }
        .fidelity-printer-led {
          position: absolute;
          top: 1.15rem;
          right: 1.35rem;
          width: .75rem;
          height: .75rem;
          border-radius: 999px;
          background: #D2AC47;
          box-shadow: 0 0 18px rgba(210,172,71,.75);
          animation: fidelity-printer-led 1.35s ease-in-out infinite;
        }
        .fidelity-printer-tray {
          position: absolute;
          left: 50%;
          bottom: -.2rem;
          width: 11.5rem;
          height: 1.1rem;
          border-radius: 1rem 1rem .4rem .4rem;
          background: rgba(0,0,0,.55);
          transform: translateX(-50%);
        }
        .fidelity-print-sheet {
          position: absolute;
          left: 50%;
          top: 4.15rem;
          width: 8.9rem;
          height: 9.2rem;
          border-radius: .55rem;
          background:
            linear-gradient(180deg, rgba(110,21,26,.08), rgba(110,21,26,.03)),
            linear-gradient(180deg, #FFFDF7, #EFE5CF);
          transform: translateX(-50%);
          box-shadow: 0 1rem 1.8rem rgba(0,0,0,.28);
          overflow: hidden;
          animation: fidelity-print-eject 1.9s cubic-bezier(.2,.8,.22,1) infinite;
        }
        .fidelity-print-sheet::before {
          content: "";
          position: absolute;
          left: 1rem;
          right: 1rem;
          top: 1.15rem;
          height: 1.15rem;
          border-radius: .2rem;
          background: linear-gradient(90deg, rgba(110,21,26,.12), rgba(205,159,101,.22));
        }
        .fidelity-print-sheet::after {
          content: "";
          position: absolute;
          left: 1rem;
          right: 1rem;
          top: 3rem;
          height: 3rem;
          background:
            linear-gradient(rgba(110,21,26,.14), rgba(110,21,26,.14)) 0 0 / 100% 2px no-repeat,
            linear-gradient(rgba(110,21,26,.1), rgba(110,21,26,.1)) 0 1rem / 76% 2px no-repeat,
            linear-gradient(rgba(110,21,26,.1), rgba(110,21,26,.1)) 0 2rem / 58% 2px no-repeat;
        }
        .fidelity-envelope.is-dim {
          opacity: .42;
          filter: saturate(.6);
        }
        .fidelity-envelope.is-locked {
          cursor: default;
          opacity: .78;
          filter: saturate(.84) brightness(.92);
        }
        .fidelity-envelope.is-locked .fidelity-envelope-face--front {
          filter: drop-shadow(0 14px 24px rgba(0,0,0,.48));
        }
        .fidelity-envelope-lock {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(10,4,4,.08), rgba(10,4,4,.24));
        }
        .fidelity-envelope.is-picked {
          transform: translateY(-10px) scale(1.05);
        }
        .fidelity-envelope.is-idle {
          animation: fidelity-idle-float 4.6s ease-in-out infinite;
        }
        .fidelity-envelope:nth-child(1).is-idle {
          animation-delay: -0.2s;
          animation-duration: 5.1s;
        }
        .fidelity-envelope:nth-child(2).is-idle {
          animation-delay: -1.1s;
          animation-duration: 4.3s;
        }
        .fidelity-envelope:nth-child(3).is-idle {
          animation-delay: -2.2s;
          animation-duration: 5.4s;
        }
        .fidelity-envelope:nth-child(4).is-idle {
          animation-delay: -0.7s;
          animation-duration: 4.8s;
        }
        .fidelity-envelope:nth-child(5).is-idle {
          animation-delay: -1.8s;
          animation-duration: 5.6s;
        }
        .fidelity-envelope:nth-child(6).is-idle {
          animation-delay: -2.7s;
          animation-duration: 4.5s;
        }
        .fidelity-envelope.is-gather {
          z-index: 20;
        }
        .fidelity-envelope.is-shuffle .fidelity-envelope-card {
          filter: drop-shadow(0 22px 34px rgba(0,0,0,.28));
        }
        .fidelity-envelope.is-deal {
          transition-duration: .72s;
          transition-timing-function: cubic-bezier(.18,.8,.18,1);
        }

        /* === OPTIMIZACION TOTEM VERTICAL 1080x1920 === */
        @media (min-width: 900px) and (min-height: 1600px) {
          .fidelity-header-block {
            padding-top: clamp(7rem, 14vh, 12rem);
          }
          .fidelity-kicker {
            font-size: clamp(1.3rem, 1.8vw, 1.7rem);
            padding: 1.4rem 2.5rem;
            max-width: 58rem;
          }
          .fidelity-title {
            font-size: clamp(4rem, 8vw, 7rem);
          }
          .fidelity-grid {
            gap: 3rem 4.5rem;
            width: min(100%, 48rem);
            padding: 1rem 0 2rem;
          }
          .fidelity-envelope {
            min-height: 9rem;
          }
          .fidelity-envelope-amount {
            font-size: clamp(1.6rem, 3vw, 2.2rem);
          }
          .fidelity-envelope-cap {
            font-size: 1rem;
          }
          .fidelity-hint {
            font-size: clamp(1.1rem, 1.5vw, 1.4rem);
            min-height: 2rem;
          }
          .fidelity-start-wrap {
            min-height: 10rem;
          }
          .fidelity-action {
            font-size: clamp(1.1rem, 1.8vw, 1.5rem);
            padding: 1.2rem 3rem;
          }
          .fidelity-result-card {
            width: min(88vw, 42rem);
            padding: 3.2rem 3rem 3rem;
          }
          .fidelity-result-label {
            font-size: 1.1rem;
          }
          .fidelity-result-prize {
            font-size: clamp(3.5rem, 7vw, 6rem);
          }
          .fidelity-result-sub {
            font-size: clamp(1.2rem, 2vw, 1.6rem);
          }
        }
        @media (min-width: 768px) {
          .fidelity-grid {
            gap: 2.1rem 3.4rem;
            width: min(100%, 35rem);
          }
          .fidelity-envelope {
            min-height: 6.8rem;
          }
          .fidelity-header-block {
            padding-top: clamp(6rem, 14vh, 9.5rem);
          }
          .fidelity-start-wrap {
            min-height: 8.5rem;
          }
          .fidelity-result-card {
            width: min(88vw, 32rem);
            padding: 2.6rem 2.5rem 2.4rem;
          }
        }
        @media (min-width: 1024px) {
          .fidelity-grid {
            width: min(100%, 38rem);
            gap: 2.2rem 4rem;
          }
          .fidelity-envelope {
            min-height: 7.4rem;
          }
          .fidelity-header-block {
            max-width: 44rem;
            padding-top: clamp(8rem, 17vh, 11.5rem);
          }
        }
        @keyframes fidelity-idle-float {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); }
          25% { transform: translate3d(0, -5px, 0) rotate(-0.8deg) scale(1.01); }
          50% { transform: translate3d(0, 3px, 0) rotate(0.65deg) scale(0.995); }
          75% { transform: translate3d(0, -3px, 0) rotate(-0.45deg) scale(1.005); }
        }
        @keyframes fidelity-cta-sheen {
          0%, 18% {
            left: -38%;
            opacity: 0;
          }
          30% {
            opacity: .85;
          }
          52% {
            left: 112%;
            opacity: .45;
          }
          100% {
            left: 112%;
            opacity: 0;
          }
        }
        @keyframes fidelity-print-eject {
          0%, 12% {
            transform: translateX(-50%) translateY(-5.2rem);
          }
          56%, 80% {
            transform: translateX(-50%) translateY(.15rem);
          }
          100% {
            transform: translateX(-50%) translateY(3.4rem);
          }
        }
        @keyframes fidelity-printer-led {
          0%, 100% {
            opacity: .55;
            box-shadow: 0 0 10px rgba(210,172,71,.35);
          }
          50% {
            opacity: 1;
            box-shadow: 0 0 20px rgba(210,172,71,.78);
          }
        }
`;

type GameState = "intro" | "mixing" | "idle" | "opened" | "printing" | "already-played";

type EnvelopeModel = {
  id: number;
  prize: number;
  isOpen: boolean;
  isDim: boolean;
  isPicked: boolean;
};

type MixStyle = {
  transform?: string;
  transitionProperty?: string;
  transitionDuration?: string;
  transitionTimingFunction?: string;
  transitionDelay?: string;
  zIndex: number;
};

function formatPrize(value: number) {
  return `$${value.toLocaleString("es-AR")}`;
}

function shufflePrizes() {
  const items = [...PRIZES];
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function buildEnvelopes() {
  return shufflePrizes().map((prize, index) => ({
    id: index + 1,
    prize,
    isOpen: false,
    isDim: false,
    isPicked: false,
  }));
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function EnvelopeArt({ number }: { number: number }) {
  return (
    <svg className="fidelity-envelope-svg" viewBox="0 0 300 200" aria-hidden="true">
      <defs>
        <linearGradient id={`fidelity-cuerpo-${number}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a5f32" />
          <stop offset=".35" stopColor="#CD9F65" />
          <stop offset=".55" stopColor="#F5E3BC" />
          <stop offset="1" stopColor="#A87A42" />
        </linearGradient>
        <linearGradient id={`fidelity-solapa-${number}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F5E3BC" />
          <stop offset="1" stopColor="#B98B4E" />
        </linearGradient>
        <radialGradient id={`fidelity-lacre-${number}`} cx="38%" cy="30%" r="72%">
          <stop offset="0" stopColor="#B32E33" />
          <stop offset=".55" stopColor="#6E151A" />
          <stop offset="1" stopColor="#3A0B0E" />
        </radialGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="292"
        height="192"
        rx="8"
        fill={`url(#fidelity-cuerpo-${number})`}
        stroke="#6b4520"
        strokeWidth="2"
      />
      <path
        d="M10 10 L150 108 L290 10 Z"
        fill={`url(#fidelity-solapa-${number})`}
        stroke="#6b4520"
        strokeWidth="1.4"
      />
      <rect
        x="16"
        y="16"
        width="268"
        height="168"
        rx="5"
        fill="none"
        stroke="#F5E3BC"
        strokeWidth="1.2"
        opacity=".4"
      />
      <circle
        cx="150"
        cy="128"
        r="34"
        fill={`url(#fidelity-lacre-${number})`}
        stroke="#CD9F65"
        strokeWidth="2.5"
      />
      <circle
        cx="150"
        cy="128"
        r="26"
        fill="none"
        stroke="#CD9F65"
        strokeWidth="1.2"
        opacity=".55"
      />
      <ellipse
        cx="139"
        cy="114"
        rx="15"
        ry="9"
        fill="#F5E3BC"
        opacity=".22"
        transform="rotate(-28 139 114)"
      />
      <text
        x="150"
        y="129"
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="var(--font-campaign)"
        fontWeight="800"
        fontSize="34"
        letterSpacing="-0.02em"
        fill="#F9EFD4"
        stroke="#4A0A10"
        strokeWidth="1.2"
        paintOrder="stroke fill"
      >
        {number}
      </text>
    </svg>
  );
}

function getPlayedMap() {
  try {
    const raw = window.localStorage.getItem(ALREADY_PLAYED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, true>) : {};
  } catch {
    return {};
  }
}

function hasPlayed(userDni?: string) {
  if (!userDni?.trim()) return false;
  return Boolean(getPlayedMap()[userDni.trim()]);
}

function markAsPlayed(userDni?: string) {
  if (!userDni?.trim()) return;
  const playedMap = getPlayedMap();
  playedMap[userDni.trim()] = true;
  window.localStorage.setItem(ALREADY_PLAYED_STORAGE_KEY, JSON.stringify(playedMap));
}

type MixPhase = "idle" | "gather" | "shuffle" | "deal";

type FidelityEnvelopeGridProps = {
  envelopes: EnvelopeModel[];
  gameState: GameState;
  mixPhase: MixPhase;
  mixStyles: Record<number, MixStyle>;
  isIntro: boolean;
  gridRef: React.RefObject<HTMLDivElement | null>;
  envelopeRefs: React.RefObject<Record<number, HTMLButtonElement | null>>;
  onPick: (id: number) => void;
};

function FidelityEnvelopeGrid({
  envelopes,
  gameState,
  mixPhase,
  mixStyles,
  isIntro,
  gridRef,
  envelopeRefs,
  onPick,
}: FidelityEnvelopeGridProps) {
  return (
    <div ref={gridRef} className="fidelity-grid">
      {envelopes.map((envelope) => (
        <button
          key={envelope.id}
          ref={(node) => {
            envelopeRefs.current[envelope.id] = node;
          }}
          data-envelope-id={envelope.id}
          type="button"
          disabled={gameState !== "idle"}
          onClick={() => onPick(envelope.id)}
          className={`fidelity-envelope ${
            envelope.isOpen ? "is-open" : ""
          } ${envelope.isDim ? "is-dim" : ""} ${
            envelope.isPicked ? "is-picked" : ""
          } ${isIntro ? "is-locked" : ""} ${
            gameState === "mixing" && mixPhase === "gather" ? "is-gather" : ""
          } ${
            gameState === "mixing" && mixPhase === "shuffle" ? "is-shuffle" : ""
          } ${
            gameState === "mixing" && mixPhase === "deal" ? "is-deal" : ""
          } ${
            gameState === "idle" || gameState === "intro" ? "is-idle" : ""
          }`}
          style={
            {
              transform: mixStyles[envelope.id]?.transform,
              transitionProperty: mixStyles[envelope.id]?.transitionProperty,
              transitionDuration: mixStyles[envelope.id]?.transitionDuration,
              transitionTimingFunction:
                mixStyles[envelope.id]?.transitionTimingFunction,
              transitionDelay: mixStyles[envelope.id]?.transitionDelay,
              zIndex: mixStyles[envelope.id]?.zIndex,
            } as React.CSSProperties
          }
          aria-label={`Sobre ${envelope.id}`}
        >
          <span className="fidelity-envelope-card">
            <span className="fidelity-envelope-face fidelity-envelope-face--front">
              <EnvelopeArt number={envelope.id} />
              {isIntro ? <span className="fidelity-envelope-lock" /> : null}
            </span>
            <span className="fidelity-envelope-face fidelity-envelope-face--back">
              <span className="flex flex-col items-center gap-2">
                <span className="fidelity-envelope-cap">Sobre {envelope.id}</span>
                <span className="fidelity-envelope-amount">
                  {formatPrize(envelope.prize)}
                </span>
              </span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

type FidelityOverlaysProps = {
  showResult: boolean;
  isPrinting: boolean;
  resultEnvelope: EnvelopeModel | null;
  onPrint: () => void;
};

function FidelityOverlays({
  showResult,
  isPrinting,
  resultEnvelope,
  onPrint,
}: FidelityOverlaysProps) {
  return (
    <>
      <div
        className={`fixed inset-0 z-20 grid place-items-center bg-[rgba(2,1,1,.88)] backdrop-blur-[10px] transition-opacity duration-500 ${
          showResult ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="fidelity-result-card rounded-[3px] border border-[#CD9F65]/40 bg-[linear-gradient(165deg,rgba(110,21,26,.5),rgba(36,8,8,.9))] text-center shadow-[0_40px_90px_-30px_#000]">
          <div className="fidelity-result-label">
            {resultEnvelope ? `Sobre ${resultEnvelope.id}` : "Sobre"}
          </div>
          <div className="fidelity-result-prize mt-4 text-[3.2rem] md:text-[4.5rem]">
            {resultEnvelope ? formatPrize(resultEnvelope.prize) : "—"}
          </div>
          <div className="fidelity-result-sub mt-4 text-lg md:text-xl">
            Felicitaciones, es tuyo
          </div>
          <button
            type="button"
            onClick={onPrint}
            className="fidelity-action fidelity-action--invite kiosk-pressable mt-10 inline-flex items-center justify-center rounded-[2px] border border-[#CD9F65]/75 bg-[linear-gradient(180deg,#B32E33,#6E151A)] px-10 py-5 text-base md:text-lg text-[#F0E6CB]"
          >
            Imprimir
          </button>
        </div>
      </div>

      <div
        className={`fixed inset-0 z-20 grid place-items-center bg-[rgba(2,1,1,.88)] backdrop-blur-[10px] transition-opacity duration-500 ${
          isPrinting
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="fidelity-result-card rounded-[3px] border border-[#CD9F65]/40 bg-[linear-gradient(165deg,rgba(110,21,26,.5),rgba(36,8,8,.9))] text-center shadow-[0_40px_90px_-30px_#000]">
          <div className="fidelity-result-label">Imprimiendo premio</div>
          <div className="mt-5 fidelity-print-lite">
            <div className="fidelity-printer-shell">
              <div className="fidelity-printer-slot" />
              <div className="fidelity-printer-led" />
              <div className="fidelity-printer-tray" />
            </div>
            <div className="fidelity-print-sheet" />
          </div>
          <div className="fidelity-result-sub mt-6 text-lg md:text-xl">
            Retirá tu comprobante y continuamos al inicio
          </div>
        </div>
      </div>
    </>
  );
}

export function FidelityPromoScreen({
  onBack,
  onDone,
  userDni = "",
  secondsLeft,
  isLingering,
}: FidelityPromoScreenProps) {
  // El estado inicial se deriva del storage en el primer render: montar en
  // "already-played" directo evita el flash de "intro" que causaba el effect.
  // El padre resetea este subtree con key={userDni} cuando cambia el escaneo,
  // así que este initializer vuelve a correr y el estado converge sin effect.
  const [gameState, setGameState] = React.useState<GameState>(() =>
    hasPlayed(userDni) ? "already-played" : "intro",
  );
  const [mixPhase, setMixPhase] = React.useState<MixPhase>("idle");
  const [envelopes, setEnvelopes] = React.useState<EnvelopeModel[]>(() => buildEnvelopes());
  const [selectedEnvelopeId, setSelectedEnvelopeId] = React.useState<number | null>(null);
  const [showResult, setShowResult] = React.useState(false);
  const [mixStyles, setMixStyles] = React.useState<Record<number, MixStyle>>({});
  const gridRef = React.useRef<HTMLDivElement | null>(null);
  const envelopeRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});

  const resultEnvelope =
    envelopes.find((envelope) => envelope.id === selectedEnvelopeId) ?? null;

  React.useEffect(() => {
    if (gameState !== "mixing") return;

    setMixPhase("gather");
    const nodes = envelopes
      .map((envelope) => envelopeRefs.current[envelope.id])
      .filter(Boolean) as HTMLButtonElement[];
    const gridNode = gridRef.current;
    if (!nodes.length || !gridNode) return;

    const gridRect = gridNode.getBoundingClientRect();
    const centerX = gridRect.left + gridRect.width / 2;
    const centerY = gridRect.top + gridRect.height / 2;
    const base = nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        id: Number(node.dataset.envelopeId),
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      };
    });

    setMixStyles(
      Object.fromEntries(
        base.map((item, index) => [
          item.id,
          {
            transitionProperty: "transform, opacity, filter",
            transitionDuration: ".48s, .4s, .4s",
            transitionTimingFunction: "cubic-bezier(.4,0,.2,1), ease, ease",
            transitionDelay: `${index * 35}ms`,
            zIndex: 10 + index,
            transform: `translate3d(${centerX - item.cx}px, ${centerY - item.cy}px, 0) rotate(${randomBetween(-6, 6).toFixed(1)}deg) scale(.9)`,
          },
        ]),
      ),
    );

    const gatherTimer = window.setTimeout(() => {
      setMixPhase("shuffle");
      setEnvelopes(buildEnvelopes());
      setMixStyles(
        Object.fromEntries(
          base.map((item) => [
            item.id,
            {
              transitionProperty: "transform, opacity, filter",
              transitionDuration: ".68s, .4s, .4s",
              transitionTimingFunction: "cubic-bezier(.28,.78,.2,1), ease, ease",
              transitionDelay: "0ms",
              zIndex: 10 + Math.floor(randomBetween(0, 20)),
              transform:
                `translate3d(${centerX - item.cx + randomBetween(-18, 18).toFixed(1)}px, ${centerY - item.cy + randomBetween(-10, 10).toFixed(1)}px, 0) ` +
                `rotate(${randomBetween(-9, 9).toFixed(1)}deg) scale(.9)`,
            },
          ]),
        ),
      );
    }, 520);

    const shuffleTimer = window.setTimeout(() => {
      setMixPhase("deal");
      setMixStyles(
        Object.fromEntries(
          envelopes.map((envelope, index) => [
            envelope.id,
            {
              transitionProperty: "transform, opacity, filter",
              transitionDuration: ".72s, .4s, .4s",
              transitionTimingFunction: "cubic-bezier(.18,.8,.18,1)",
              transitionDelay: `${index * 70}ms`,
              zIndex: 10 + index,
              transform: "",
            },
          ]),
        ),
      );
    }, 1040);

    const mixingTimer = window.setTimeout(() => {
      setMixStyles({});
      setMixPhase("idle");
      setGameState("idle");
    }, 1980);

    return () => {
      window.clearTimeout(gatherTimer);
      window.clearTimeout(shuffleTimer);
      window.clearTimeout(mixingTimer);
    };
  }, [envelopes, gameState]);

  const handleStart = () => {
    if (gameState === "already-played") return;
    setSelectedEnvelopeId(null);
    setShowResult(false);
    setEnvelopes(buildEnvelopes());
    setMixStyles({});
    setGameState("mixing");
  };

  const handlePickEnvelope = (id: number) => {
    if (gameState !== "idle") return;

    setSelectedEnvelopeId(id);
    setGameState("opened");
    setEnvelopes((current) =>
      current.map((envelope) => ({
        ...envelope,
        isOpen: envelope.id === id || REVEAL_ALL,
        isPicked: envelope.id === id,
        isDim: envelope.id !== id,
      })),
    );

    window.setTimeout(() => {
      setShowResult(true);
    }, 1500);
  };

  function handleExitToHome() {
    setShowResult(false);
    onDone();
  }

  function handlePrint() {
    if (!resultEnvelope) return;
    markAsPlayed(userDni);
    setShowResult(false);
    setGameState("printing");
    window.setTimeout(() => {
      handleExitToHome();
    }, PRINTING_MS);
  }

  const hintText =
    gameState === "mixing"
      ? "Mezclando"
      : gameState === "idle"
        ? "Elegí uno de los seis sobres"
        : "";

  const effectiveHintText =
    gameState === "intro"
      ? "Paso 1: tocá comenzar para habilitar los sobres"
      : hintText;
  const isIntro = gameState === "intro";

  return (
    <div className="kiosk-page raffle-page relative flex min-h-0 flex-col animate-page-show overflow-hidden">
      <style>{FIDELITY_GAME_CSS}</style>

      <div className="flex items-center justify-between px-6 md:px-0 pt-8 md:pt-10 xl:pt-6 pb-5 md:pb-8">
        <button
          type="button"
          onClick={onBack}
          className="kiosk-pressable inline-flex h-16 w-16 md:h-20 md:w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white shadow-[0_8px_18px_rgba(0,0,0,0.25)]"
          aria-label="Volver al inicio"
        >
          <FaChevronLeft className="text-2xl md:text-3xl" />
        </button>
        <CountdownTimer
          secondsLeft={secondsLeft}
          isLingering={isLingering}
          hasScanData
          onClearScanData={onDone}
        />
      </div>

      <div className="relative flex-1 min-h-0 px-6 md:px-0 pb-8 xl:pb-10">
        <section className="fidelity-game-screen relative z-10 mx-auto flex h-full min-h-[40rem] max-w-6xl flex-col items-center rounded-[2rem] border border-white/10 px-6 py-8 text-center shadow-[0_18px_44px_rgba(0,0,0,0.32)] md:px-10 md:py-10 xl:px-14 xl:py-12">
          <div className="fidelity-noise" />

          <div className="fidelity-header-block relative z-10 flex w-full flex-col items-center gap-5">
            <div className="fidelity-kicker">
              <span className="block">¡Tu fidelidad en Bingo Pilar</span>
              <span className="mt-1 block">tiene premio!</span>
            </div>
            <div>
              <h1 className="fidelity-title">
                El Sobre <em className="fidelity-title-accent">Dorado</em>
              </h1>
              <div className="mx-auto mt-4 h-px w-[60vw] max-w-[20rem] bg-[linear-gradient(90deg,transparent,#CD9F65,transparent)] opacity-50" />
            </div>
          </div>

          <div className="relative z-10 flex flex-1 w-full flex-col items-center justify-start gap-5 pt-10 pb-8 md:pt-12 md:pb-10 xl:pt-14 xl:pb-10">
            <div className="fidelity-hint min-h-[1.5rem]">
              {gameState === "already-played"
                ? "Esta promoción es de una sola participación por persona"
                : effectiveHintText}
            </div>

            {gameState === "already-played" ? (
              <div className="flex w-full max-w-[40rem] flex-1 flex-col items-center justify-center gap-6 rounded-[1.5rem] border border-[#CD9F65]/20 bg-white/[0.03] px-8 py-10">
                <div className="fidelity-result-label">Participación registrada</div>
                <div className="fidelity-result-prize text-[2.2rem] md:text-[3rem]">
                  Ya jugaste
                </div>
                <div className="fidelity-result-sub max-w-[28rem] text-base md:text-lg">
                  Este beneficio es por única vez. Si ya imprimiste tu premio, podés continuar desde el inicio.
                </div>
                <button
                  type="button"
                  onClick={onBack}
                  className="fidelity-action fidelity-action--invite kiosk-pressable inline-flex items-center justify-center rounded-[2px] border border-[#CD9F65]/75 bg-[linear-gradient(180deg,#B32E33,#6E151A)] px-10 py-5 text-base text-[#F0E6CB]"
                >
                  Volver al inicio
                </button>
              </div>
            ) : (
              <FidelityEnvelopeGrid
                envelopes={envelopes}
                gameState={gameState}
                mixPhase={mixPhase}
                mixStyles={mixStyles}
                isIntro={isIntro}
                gridRef={gridRef}
                envelopeRefs={envelopeRefs}
                onPick={handlePickEnvelope}
              />
            )}

            <div className="fidelity-start-wrap pt-4 md:pt-6">
              {gameState === "intro" ? (
                <button
                  type="button"
                  onClick={handleStart}
                  className="fidelity-action fidelity-action--invite kiosk-pressable inline-flex items-center justify-center rounded-[2px] border border-[#CD9F65]/75 bg-[linear-gradient(180deg,#B32E33,#6E151A)] px-10 py-5 text-base md:text-lg text-[#F0E6CB] shadow-[0_14px_34px_-14px_rgba(179,46,51,.9)]"
                >
                  Comenzar
                </button>
              ) : null}
            </div>
          </div>
        </section>
      </div>

      <FidelityOverlays
        showResult={showResult}
        isPrinting={gameState === "printing"}
        resultEnvelope={resultEnvelope}
        onPrint={handlePrint}
      />
    </div>
  );
}

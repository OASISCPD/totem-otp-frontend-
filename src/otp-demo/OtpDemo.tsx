import { useEffect, useMemo, useRef, useState } from "react";
import { FaArrowLeft, FaDeleteLeft, FaGift, FaMobileScreen, FaSliders, FaCircleCheck, FaIdCard, FaPrint, FaCommentSms } from "react-icons/fa6";
import { StatusLoader } from "../components/StatusLoader";
import { getBaseDomainConfig } from "../utils/domainInfo";
import {
  ATC, DEMO_OTP, eligibility, fixture, FREE_PHONE, issue, MAX_ATTEMPTS, promotions,
  scenarios, SESSION_MS, TAKEN_PHONE, validate,
  type Challenge, type Failure, type Scenario,
} from "./model";
import { ConfirmationScreen } from "../screens/ConfirmationScreen";
import { SuccessScreen } from "../screens/SuccessScreen";
import type { VoucherData } from "../screens/success/SuccessScreenParts";
import { ErrorModal } from "../components/ErrorModal";
import type { PrizeResponse } from "../services/prizeApi";
import { CampaignsAvailabilityView } from "../screens/CampaignsAvailabilityScreen";
import { useScanner } from "../hooks/useScanner";
import { extractDniFromScan, isValidDni } from "../utils/dniParser";
import type { CampaignAvailabilityResponse } from "../hooks/useCampaignAvailability";
import { HomeScreen } from "../screens/HomeScreen";
import { KioskBackground } from "../components/KioskBackground";
import "./keypad.css";
import { useAppTheme, type AppTheme } from "../hooks/useAppTheme";

type Step = "home" | "offers" | "phone" | "edit" | "otp" | "confirmation" | "receipt";
const primary = "confirmation-confirm-btn kiosk-confirm-cta min-h-12 px-4 text-base md:text-2xl disabled:opacity-50";
const secondary = "kiosk-pressable min-h-11 rounded-xl border border-current px-3 font-semibold disabled:opacity-50";
const demoTerminal = "T-DEMO-01";
const { config: brand, domainName } = getBaseDomainConfig();
const phoneDisplay = (phone: string) => phone.replace(/^(\d{2})(\d{4})(\d{4})$/, "$1 $2-$3");

const loadingCopy = {
  lookup: { icon: FaIdCard, title: "Verificando tu DNI", subtitle: "Estamos preparando tu sesión." },
  send: { icon: FaCommentSms, title: "Enviando el código", subtitle: "El código llegará al celular que confirmaste." },
  register: { icon: FaGift, title: "Registrando tu canje", subtitle: "Estamos confirmando el premio seleccionado." },
  print: { icon: FaPrint, title: "Preparando el comprobante", subtitle: "El TITO simulado aparecerá en pantalla." },
} satisfies Record<Failure, { icon: typeof FaIdCard; title: string; subtitle: string }>;

function DemoLoader({ stage, overlay = false }: { stage: Failure; overlay?: boolean }) {
  const { icon: Icon, title, subtitle } = loadingCopy[stage];
  return (
    <div role="status" aria-atomic="true">
      <StatusLoader icon={<Icon />} title={title} subtitle={subtitle} overlay={overlay}
        compact={!overlay} showProgress={false} className="otp-stage-loader" />
    </div>
  );
}

export function OtpDemo() {
  const [scenario, setScenario] = useState<Scenario>("unverified");
  const [run, setRun] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const { theme, setTheme } = useAppTheme();
  function selectScenario(next: Scenario) {
    setScenario(next);
    setRun((value) => value + 1);
    setAudit([]);
  }

  const phoneScenarios = [
    { id: "unverified", label: "Celular editable" },
    { id: "missing", label: "Sin celular registrado" },
    { id: "verified", label: "Celular verificado" },
  ] as const;

  const controls = (
    <aside className="otp-demo-tools">
      <button type="button" className="otp-demo-tools-toggle kiosk-pressable"
        aria-expanded={toolsOpen} aria-controls="otp-dev-panel" onClick={() => setToolsOpen((open) => !open)}>
        <FaSliders aria-hidden="true" /> Controles de demo
      </button>
      {toolsOpen && (
        <div id="otp-dev-panel" className="kiosk-card otp-demo-tools-panel">
          <fieldset>
            <legend>Estado inicial del celular</legend>
            <div className="otp-demo-presets">
              {phoneScenarios.map(({ id, label }) => (
                <button key={id} type="button" className="kiosk-pressable"
                  aria-pressed={scenario === id} onClick={() => selectScenario(id)}>
                  {scenario === id && <FaCircleCheck aria-hidden="true" />}{label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="otp-demo-facts">
            <span>Código <strong>{DEMO_OTP}</strong></span>
            <span>Celular de prueba <strong>{phoneDisplay(FREE_PHONE)}</strong></span>
          </div>
          <details>
            <summary>Otros escenarios y registro</summary>
            <div className="otp-demo-advanced">
              <label htmlFor="demo-scenario">Escenario</label>
              <select id="demo-scenario" value={scenario} onChange={(event) => selectScenario(event.target.value as Scenario)}>
                {Object.entries(scenarios).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <p>Celular ocupado para probar el conflicto <strong>{phoneDisplay(TAKEN_PHONE)}</strong></p>
              <details>
                <summary>Registro local ({audit.length})</summary>
                <pre>{JSON.stringify(audit, null, 2)}</pre>
              </details>
            </div>
          </details>
          <button className="otp-demo-tools-toggle kiosk-pressable" type="button" onClick={() => selectScenario(scenario)}>
            Reiniciar escenario
          </button>
        </div>
      )}
    </aside>
  );
  return (
    <div className={`kiosk-container theme-${theme} brand-${brand.brandVariant}`}>
      <div className="relative z-10 h-full flex flex-col">
        <KioskBackground />
        <main className="flex-1 h-full flex flex-col min-h-0 relative z-10 overflow-hidden">
          <DemoSession key={`${scenario}-${run}`} scenario={scenario} controls={controls} onScanStart={() => setToolsOpen(false)}
            theme={theme} onToggleTheme={() => setTheme((value) => value === "light" ? "dark" : "light")}
            onAudit={(entry) => setAudit((rows) => [...rows, entry])} />
        </main>
      </div>
    </div>
  );
}

interface AuditEntry {
  dni: string;
  celular: string;
  fecha: string;
  totem: string;
  promocion?: string;
  premio?: string;
  etapa: string;
  resultado: string;
}

function DemoSession({ scenario, onAudit, theme, onToggleTheme, controls, onScanStart }: {
  scenario: Scenario;
  onAudit: (entry: AuditEntry) => void;
  theme: AppTheme;
  onToggleTheme: () => void;
  controls: React.ReactNode;
  onScanStart: () => void;
}) {
  const client = fixture(scenario);
  const [step, setStep] = useState<Step>("home");
  const [scanned, setScanned] = useState(false);
  const [phone, setPhone] = useState(client.phone);
  const [draft, setDraft] = useState(client.phone);
  const [verified, setVerified] = useState(client.verified);
  const [promotion, setPromotion] = useState<(typeof promotions)[number]>();
  const [redeemed, setRedeemed] = useState<string[]>([]);
  const [challenge, setChallenge] = useState<Challenge>();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState<Failure | null>(null);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState<(() => void)>();
  const [now, setNow] = useState(Date.now);
  const [deadline, setDeadline] = useState(0);
  const pending = useRef<number | undefined>(undefined);
  const failed = useRef(new Set<Failure>());
  const sent = useRef(false);
  const registered = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const verificationOpen = step === "phone" || step === "edit" || step === "otp";
  const localPrizeResponse = useMemo<PrizeResponse | undefined>(() => promotion && ({
    premio_compuesto: 0, tiene_config: true, nombre_campana: promotion.title,
    prizes: [{ id_premio: 1, descripcion_premio: promotion.prize, estado: "ACTIVO" }],
  }), [promotion]);
  const remaining = challenge ? Math.max(0, Math.ceil((challenge.resendAt - now) / 1000)) : 0;
  const warning = deadline > 0 && deadline - now <= 15_000;

  const voucher = useMemo<VoucherData | undefined>(() => promotion && ({
    id_conversion: 1,
    tipo_premio: "CASHABLE",
    ticket_title: "TITO SIMULADO — SIN VALIDEZ",
    descripcion_premio: promotion.prize,
    importe: promotion.amount,
    nombre_campana: promotion.title,
    n_documento: client.dni,
    nombre: "Cliente",
    apellido: "Demo",
  }), [client.dni, promotion]);

  function log(etapa: string, resultado: string, celular = phone) {
    onAudit({ dni: client.dni, celular, fecha: new Date().toISOString(), totem: demoTerminal,
      promocion: promotion?.title, premio: promotion?.prize, etapa, resultado });
  }

  function clearSession() {
    window.clearTimeout(pending.current);
    pending.current = undefined;
    registered.current = false;
    sent.current = false;
    setStep("home");
    setScanned(false);
    setDeadline(0);
    setPhone(client.phone);
    setDraft(client.phone);
    setVerified(client.verified);
    setPromotion(undefined);
    setRedeemed([]);
    setChallenge(undefined);
    setToken("");
    setBusy(null);
    setRetry(undefined);
  }

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(pending.current);
    };
  }, []);

  useEffect(() => {
    const dialog = modal.current;
    if (verificationOpen && dialog && !dialog.open) dialog.showModal();
  }, [verificationOpen]);
  useEffect(() => { heading.current?.focus(); }, [step]);

  useEffect(() => {
    if (!deadline) return;
    const timeout = window.setTimeout(() => {
      // Clear any in-flight simulated operation before returning to the scanner.
      clearSession();
      setMessage("La sesión venció por inactividad. Escaneá tu DNI para comenzar.");
    }, Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timeout);
    // The fixture stays fixed for this keyed session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);

  function touch() {
    setNow(Date.now());
    setDeadline(Date.now() + SESSION_MS);
  }

  function go(next: Step) {
    setMessage("");
    setRetry(undefined);
    setToken("");
    setChallenge(undefined);
    setStep(next);
    touch();
  }

  function simulate(kind: Failure, error: string, done: () => void) {
    if (pending.current !== undefined) return;
    touch();
    setMessage("");
    setRetry(undefined);
    setBusy(kind);
    pending.current = window.setTimeout(() => {
      pending.current = undefined;
      setBusy(null);
      if (scenario === kind && !failed.current.has(kind)) {
        failed.current.add(kind);
        log(kind, "error simulado");
        setMessage(error);
        setRetry(() => () => simulate(kind, error, done));
        return;
      }
      done();
    }, 550);
  }

  function scan() {
    onScanStart();
    simulate("lookup", "No pudimos identificar tu DNI. Volvé a intentar.", () => {
      if (eligibility[scenario] && !["unavailable", "limit"].includes(scenario)) {
        setMessage(eligibility[scenario]!);
        log("identificación", "bloqueada");
        return;
      }
      log("identificación", "correcta");
      setScanned(true);
      go("phone");
    });
  }

  useScanner((raw) => {
    const dni = extractDniFromScan(raw);
    if (dni && isValidDni(dni)) scan();
  }, undefined, step === "home" && !scanned && !busy);

  function send(destination = phone) {
    if (!/^\d{10}$/.test(destination) || destination === TAKEN_PHONE) {
      setMessage(destination === TAKEN_PHONE
        ? "Este celular ya está asociado a otro DNI. Ingresá otro número o acercate a Atención al Cliente."
        : "Ingresá 10 dígitos, con código de área y sin 0 ni 15.");
      return;
    }
    const current = challenge;
    if (current && (!current.remaining || Date.now() < current.resendAt)) return;
    simulate("send", "No pudimos enviar el código. Volvé a intentar.", () => {
      const expired = scenario === "expired" && !sent.current;
      sent.current = true;
      go("otp");
      setPhone(destination);
      setChallenge(issue("phone", Date.now(), current?.remaining ?? MAX_ATTEMPTS, expired));
      log(current ? "reenvío" : "envío", "phone", destination);
    });
  }

  function printReceipt(item: (typeof promotions)[number]) {
    simulate("print", "No pudimos mostrar el comprobante. Podés volver a intentar.", () => {
      log("impresión", "simulada");
      setRedeemed((items) => [...items, item.id]);
      go("receipt");
    });
  }

  function register(item: (typeof promotions)[number]) {
    if (registered.current) return;
    simulate("register", "No pudimos registrar el canje. Podés volver a intentar.", () => {
      registered.current = true;
      log("registro", "autorizado");
      printReceipt(item);
    });
  }

  function confirm() {
    if (!challenge || token.length !== 4 || busy || retry) return;
    touch();
    const result = validate(challenge, token, Date.now());
    if (result !== "accepted") {
      if (result === "blocked") return;
      const attempts = challenge.remaining - 1;
      setChallenge({ ...challenge, remaining: attempts });
      setToken("");
      log(challenge.purpose, result);
      setMessage(attempts === 0 ? "Agotaste los intentos. Acercate a Atención al Cliente."
        : result === "expired" ? "El código venció. Solicitá uno nuevo cuando se habilite el reenvío."
        : "El código ingresado es incorrecto. Revisalo y volvé a intentar.");
      return;
    }
    log(challenge.purpose, "validado");
    setVerified(true);
    go("home");

  }

  function end() {
    if (step !== "home" || busy) log("sesión", step === "receipt" ? "finalizada" : "cancelada");
    clearSession();
    setMessage("");
  }

  const action = (label: string, handler: () => void, disabled = false) => (
    <button type="button" className={primary} onClick={handler} disabled={disabled}>{label}</button>
  );

  const titles: Record<Step, string> = {
    home: "Escaneá tu DNI", offers: "Tus promociones", phone: "Confirmá tu celular",
    edit: phone ? "Editá tu celular" : "Registrá tu celular", otp: "Ingresá el código",
    confirmation: "", receipt: "",
  };
  const Icon = FaMobileScreen;

  const home = (
      <HomeScreen
        onStart={() => go("offers")}
        onHelp={() => {}}
        onClearScanData={end}
        onManualEntry={async () => false}
        onOpenFidelityPromo={() => {}}
        onOpenCampaignsAvailability={() => go("offers")}
        onOpenCampaignsV2={() => go("offers")}
        onOpenVipClub={() => {}}
        onAcceptTerms={() => {}}
        onRejectTerms={() => {}}
        scannedUser={scanned ? {
          dni: client.dni, firstName: "Cliente", lastName: "Demo", gender: "",
          birthDate: "", phone, email: "", conversionsCount: 1,
        } : null}
        vipBalance={null}
        flags={{ isScanned: scanned, hasAcceptedTerms: scanned, isManualDniEntryEnabled: false }}
        terminalId={demoTerminal}
        systemLabel={brand.systemLabel}
        domainName={domainName}
        theme={theme}
        onToggleTheme={onToggleTheme}
        additionalActions={
          <div className="grid shrink-0 gap-2" data-scan-hint-ignore>
            {message && <p role="alert" className="font-semibold">{message}</p>}
            {busy ? <DemoLoader stage={busy} /> :
              retry ? action("Reintentar", retry) :
                !scanned && <button type="button" className={secondary} onClick={scan}>Simular escaneo de DNI</button>}
            {controls}
          </div>
        }
      />
  );

  if (step === "home") return home;

  const offers = (() => {
    const blocked = eligibility[scenario];
    const campanas = promotions.map((item, index) => {
      const used = redeemed.includes(item.id);
      return {
        id_campana: index + 1, nombre_campana: item.title, detalle_campana: item.prize,
        fecha_desde: "", fecha_hasta: "", codigo_campana: item.id, tipo_campana: "", estado: "",
        validaciones: {
          disponible: !used && !blocked,
          razones_bloqueo: used ? ["Ya canjeaste esta promoción."] : blocked ? [blocked] : [],
          detalles: { participacion_previa: { ya_participo_esta_campana: used || Boolean(blocked) } },
        },
      };
    });
    const available = campanas.filter((item) => item.validaciones.disponible).length;
    const data: CampaignAvailabilityResponse = {
      message: "", n_documento: client.dni, campanas,
      resumen: { total_campanas: campanas.length, disponibles: available, no_disponibles: campanas.length - available },
    };

    return (
      <CampaignsAvailabilityView
        userName="Cliente Demo"
        userDni={client.dni}
        hasScanData
        onBack={() => go("home")}
        onClearScanData={end}
        showHistory={false}
        availability={{ data, loading: false, error: null }}
        onSelect={(item) => {
          setPromotion(promotions[item.id_campana - 1]);
          registered.current = false;
          go("confirmation");
        }}
      />
    );
  })();

  if (step === "offers") return offers;

  if (step === "confirmation" && promotion && localPrizeResponse) {
    return (
      <>
        <ConfirmationScreen
          cashable
          localPrizeResponse={localPrizeResponse}
          participantName="Cliente Demo"
          participantDni={client.dni}
          campaignId={promotion.id}
          raffleTitle={promotion.title}
          hasScanData
          onCancel={() => go("offers")}
          onClearScanData={end}
          onReportFlowError={setMessage}
          onConfirm={() => { if (!retry) register(promotion); }}
        />
        {busy && <DemoLoader stage={busy} overlay />}
        <ErrorModal isOpen={Boolean(retry)} message={message} onRetry={() => retry?.()} onBackToHome={end} />
      </>
    );
  }

  if (step === "receipt" && promotion) {
    return (
      <SuccessScreen
        type="enrollment"
        simulatePrinting
        voucher={voucher}
        noticeMessage="TITO SIMULADO — SIN VALIDEZ"
        logoSrc={brand.ticketLogoSrc}
        onDone={end}
        onShowGoodbye={end}
      />
    );
  }

  return (
    <>
      {home}
      <dialog ref={modal} className="manual-dni-modal-panel otp-dialog" aria-labelledby="otp-dialog-title"
        onCancel={(event) => { event.preventDefault(); end(); }}>
        <section className="otp-dialog-body">
          <header className={busy ? "sr-only" : "otp-dialog-header"}>
            <span className="manual-dni-icon-shell otp-dialog-icon"><Icon aria-hidden="true" /></span>
            <h2 id="otp-dialog-title" ref={heading} tabIndex={-1}>{titles[step]}</h2>
          </header>
          {message && <p role="alert" className="rounded-2xl border border-current p-3 font-semibold">{message}</p>}
          {warning && <div role="status" className="rounded-2xl border border-current p-3 font-semibold">La sesión está por vencer. <button type="button" className={secondary} onClick={touch}>Continuar sesión</button></div>}
          {busy ? <DemoLoader stage={busy} /> :
            retry ? action("Reintentar", retry) : (
              <>
                {step === "phone" && <>
                  <p className="otp-dialog-detail">DNI {client.dni}</p>
                  {phone ? <>
                    <div className="otp-phone-summary"><strong>{phoneDisplay(phone)}</strong><span>{verified && <FaCircleCheck aria-hidden="true" />}{verified ? "Celular verificado" : "Pendiente de verificación"}</span></div>
                    <p>Confirmá el número al que vamos a enviar el código.</p>
                    {verified && <p className="otp-dialog-detail">{ATC}</p>}
                    {action("Enviar código por SMS", () => send())}
                  </> : <p>Tu DNI todavía no tiene un celular registrado.</p>}
                  {!verified && <button type="button" className={phone ? secondary : primary} onClick={() => {
                    setDraft(phone);
                    go("edit");
                  }}>{phone ? "Editar número" : "Registrar celular"}</button>}
                </>}
                {step === "edit" && <>
                  <NumericEntry label="Número de celular" value={draft} onChange={(value) => { touch(); setDraft(value); }} size={10} />
                  <p>Incluí el código de área, sin 0 ni 15.</p>
                  {action("Enviar código por SMS", () => send(draft), draft.length !== 10)}
                </>}
                {step === "otp" && challenge && <>
                  <p>Enviamos un SMS al <strong>{phoneDisplay(phone)}</strong> para verificar tu celular.</p>
                  {challenge.remaining > 0 && <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); confirm(); }}>
                    <NumericEntry label="Código SMS de 4 dígitos" value={token} onChange={(value) => { touch(); setToken(value); }} size={4} />
                    <button className={primary} disabled={token.length !== 4}>Confirmar</button>
                  </form>}
                  <div className="otp-code-actions">
                    <p role="status">Intentos restantes: {challenge.remaining} de {MAX_ATTEMPTS}</p>
                    <button type="button" className={secondary} disabled={remaining > 0 || !challenge.remaining}
                      onClick={() => send()}>{remaining ? `Reenviar en ${remaining} s` : "Reenviar código"}</button>
                  </div>
                </>}
              </>
          )}
          <nav className="otp-dialog-nav" aria-label="Verificación de celular">
            {!busy && !retry && step === "edit" &&
              <button type="button" className={secondary} onClick={() => go("phone")}>
                <FaArrowLeft aria-hidden="true" /> Volver
              </button>}
            <button type="button" className={secondary} onClick={end}>Cancelar</button>
          </nav>
        </section>
      </dialog>
    </>
  );
}

function NumericEntry({ label, value, onChange, size }: {
  label: string; value: string; onChange: (value: string) => void; size: number;
}) {
  function append(digit: string) {
    onChange((value + digit).slice(0, size));
  }

  return (
    <div className="otp-numeric">
      <label htmlFor="otp-numeric">{label}</label>
      <div className={size === 4 ? "otp-code-field" : "otp-phone-field"}>
        <input id="otp-numeric" inputMode="numeric" autoComplete={size === 4 ? "one-time-code" : "off"} value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, size))} />
        {size === 4 && <div className="otp-code-slots" aria-hidden="true">
          {Array.from({ length: 4 }, (_, index) => (
            <span key={index} data-next={index === value.length}>{value[index] ?? ""}</span>
          ))}
        </div>}
      </div>
      <div className="otp-keypad" role="group" aria-label="Teclado numérico">
        {"123456789".split("").map((digit) => (
          <button key={digit} type="button" className="kiosk-pressable" onClick={() => append(digit)}>{digit}</button>
        ))}
        <button type="button" className="kiosk-pressable otp-key-action" onClick={() => onChange("")}>Limpiar</button>
        <button type="button" className="kiosk-pressable" onClick={() => append("0")}>0</button>
        <button type="button" className="kiosk-pressable otp-key-action" aria-label="Borrar último dígito"
          onClick={() => onChange(value.slice(0, -1))}><FaDeleteLeft aria-hidden="true" /></button>
      </div>
    </div>
  );
}

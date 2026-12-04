export const RESEND_MS = 30_000;
export const OTP_MS = 90_000;
export const SESSION_MS = 120_000;
export const MAX_ATTEMPTS = 3;
export const DEMO_OTP = "2026";
export const FREE_PHONE = "1100000102";
export const TAKEN_PHONE = "1100000101";
export const ATC = "Para cambiar tu celular, acercate al stand de Atención al Cliente.";

export const scenarios = {
  verified: "S01 · Celular verificado",
  missing: "S02 · Sin celular",
  unverified: "S03 · Celular sin verificar",
  conflict: "S04 · Celular asociado a otro DNI",
  invalid: "S05 · Código incorrecto",
  expired: "S06 · Código vencido",
  resend: "S07 · Reenvío",
  invalidDni: "S08 · DNI inválido",
  inactive: "S08 · DNI inactivo",
  empty: "S08 · Sin promociones",
  unavailable: "S08 · Promoción no habilitada",
  limit: "S08 · Límite alcanzado",
  lookup: "S09 · Error de consulta",
  send: "S09 · Error de envío",
  register: "S09 · Error de registro",
  print: "S09 · Error de impresión",
  session: "S10 · Cancelación e inactividad",
  repeat: "S11 · Dos canjes",
} as const;

export type Scenario = keyof typeof scenarios;
export type Purpose = "phone" | "redemption";
export type Failure = "lookup" | "send" | "register" | "print";

export function fixture(scenario: Scenario) {
  const missing = scenario === "missing" || scenario === "conflict";
  const unverified = ["unverified", "invalid", "expired", "resend"].includes(scenario);
  return {
    dni: scenario === "invalidDni" ? "00.000.000" : "99.000.042",
    phone: missing ? "" : FREE_PHONE,
    verified: !missing && !unverified,
  };
}

export const promotions = [
  { id: "bienvenida", title: "Beneficio de bienvenida", amount: 5000, prize: "$ 5.000 en créditos promocionales" },
  { id: "visita", title: "Beneficio por tu visita", amount: 3000, prize: "$ 3.000 en créditos promocionales" },
];

export const eligibility: Partial<Record<Scenario, string>> = {
  invalidDni: "El DNI escaneado es inválido. Volvé a escanearlo.",
  inactive: "El DNI escaneado no está activo. Acercate a Atención al Cliente.",
  empty: "No tenés promociones disponibles en este momento.",
  unavailable: "Esta promoción no está habilitada para tu DNI.",
  limit: "Alcanzaste el límite de canjes de esta promoción.",
};

export interface Challenge {
  purpose: Purpose;
  expires: number;
  resendAt: number;
  remaining: number;
}

export function issue(purpose: Purpose, now: number, remaining: number, expired: boolean): Challenge {
  return {
    purpose,
    expires: expired ? now : now + OTP_MS,
    resendAt: now + RESEND_MS,
    remaining,
  };
}

export function validate(challenge: Challenge, code: string, now: number) {
  if (challenge.remaining === 0) return "blocked";
  if (now >= challenge.expires) return "expired";
  return DEMO_OTP === code ? "accepted" : "invalid";
}

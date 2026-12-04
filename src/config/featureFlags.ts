/**
 * Flags temporales para ocultar features sin borrar código.
 * Cambiá a `true` para reactivar cada bloque.
 */
export const FEATURE_FLAGS = {
  /** Card "Promoción por invitación" (Sobre Dorado) */
  invitePromoCard: false,

  /** Card "MIS PUNTOS - CLUB VIP" y UI VIP en home/goodbye */
  vipClubCard: true,

  /** Consultas a GET /api/v1/vip/balance/:dni */
  vipBalanceApi: true,

  /**
   * true = no socios VIP: panel con QR de inscripción en VipClubScreen.
   * false = mensaje para inscribirse en el stand de atención al público.
   */
  qrEnabledVip: true,

  /** Card Dev Domain (selector Pilar / Zarate / NCA) */
  devDomainCard: false,

  /**
   * Master switch Gen2/TITO. Por sucursal solo Pilar y Zárate (ver gen2Availability).
   * false = todo usa impresión de voucher QR (ventana del SO) en éxito.
   */
  gen2TicketPrinting: true,

  /**
   * true = 14 caracteres alfanum → QR_TICKET (entrada show → GET /shows/ticket).
   * false = esos códigos caen en UNKNOWN hasta reactivar el flujo.
   */
  qrTicketScanEnabled: false,
} as const;

/** Kill-switch global; para UI/flujo por sucursal usar `isGen2TicketPrintingEnabledForSite`. */
export function isGen2TicketPrintingEnabled(): boolean {
  return FEATURE_FLAGS.gen2TicketPrinting;
}

export function isQrTicketScanEnabled(): boolean {
  return FEATURE_FLAGS.qrTicketScanEnabled;
}

export function isVipSignupQrEnabled(): boolean {
  return FEATURE_FLAGS.qrEnabledVip;
}


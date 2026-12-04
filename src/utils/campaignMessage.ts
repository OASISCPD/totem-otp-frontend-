const campaignMessages = new Map<string, string>([
  ["No cumples con la segmentacion requerida para ningun premio de esta promoción", "Esta promoción es exclusiva para un grupo de clientes. ¡Te invitamos a descubrir otros beneficios para vos!"],
  ["Hay premios con stock, pero ninguno habilitado para este DNI por segmentacion", "Este beneficio está reservado para determinados clientes. ¡Seguí explorando las promociones disponibles!"],
  ["No cumples con la segmentacion requerida para esta promoción", "Esta promoción tiene condiciones especiales de participación. ¡Te invitamos a conocer otros beneficios!"],
  ["La promoción es solo para clientes nuevos y ya tenes participaciones previas", "Esta promoción está pensada para quienes participan por primera vez. ¡Pero tenemos otras oportunidades para vos!"],
  ["La promoción es solo para clientes activos en la base de datos", "Por el momento, esta promoción está disponible para clientes activos. Si necesitás ayuda, acercate a Atención al Cliente."],
  ["Esta promocion no permite haber participado en otras promociones", "Esta promoción es exclusiva para quienes aún no participaron de otros beneficios. ¡Te invitamos a conocer las demás opciones!"],
  ["Dni ya registrado en esta promocion y las no compatibles", "¡Ya participaste de una promoción que no se puede combinar con esta! Te invitamos a descubrir otros beneficios disponibles."],
  ["No hay premios disponibles con stock", "¡Los premios de esta promoción ya se agotaron! Te invitamos a descubrir otras oportunidades."],
  ["La promoción no tiene premios configurados", "Esta promoción no está disponible por el momento. ¡Te invitamos a conocer otras opciones!"],
  ["No estas incluido en la segmentacion habilitada para este premio", "Este premio es exclusivo para determinados clientes. ¡Te invitamos a explorar otros beneficios disponibles!"],
]);

const frequencyMessages = new Map<string, string>([
  ["esta semana", "¡Ya disfrutaste de este beneficio esta semana! Podrás volver a participar la próxima."],
  ["hoy", "¡Ya participaste hoy! Te esperamos mañana para volver a disfrutar de esta promoción."],
  ["este mes", "¡Ya aprovechaste este beneficio este mes! Podrás volver a participar el próximo mes."],
  ["esta promoción", "¡Ya disfrutaste de esta promoción! Te invitamos a descubrir otros beneficios disponibles."],
]);

type MessageContext = "campaign" | "local-qr" | "prize";

export function formatCampaignMessage(message: string, context: MessageContext): string {
  // Accept both the current API copy and the wording used by earlier deployments.
  const period = message.match(
    /^(?:Ya usaste (?:tu canje|tus \d+ canjes) (?:de |en )|Ya alcanzaste el l[ií]mite de \d+ canje\(s\) para )(esta semana|hoy|este mes|esta promoción)(?: en esta promoción|\.)?$/,
  )?.[1];
  if (period === "esta semana") {
    if (context === "local-qr") return "¡Ya disfrutaste de esta promoción esta semana! Podrás volver a participar la próxima.";
    if (context === "prize") return "¡Ya aprovechaste este beneficio esta semana! Podrás volver a participar la próxima.";
  }
  if (period) return frequencyMessages.get(period) ?? message;

  if (/^Esta promoción no esta disponible el dia de hoy \([^)]+\)$/.test(message)) {
    return "¡Hoy esta promoción está haciendo una pausa! Consultá los días habilitados para participar.";
  }

  const hours = message.match(/^Esta promoción solo esta disponible entre (\d{1,2}:\d{2})(?::\d{2})? y (\d{1,2}:\d{2})(?::\d{2})?$/);
  if (hours) return `¡Todavía no es el momento de participar! Esta promoción está disponible de ${hours[1]} a ${hours[2]} hs.`;

  const exclusion = message.match(/^No podes participar: ya participaste en (otra promocion|una promocion no compatible) en los ultimos (\d+) dia\(s\)$/);
  if (exclusion) {
    const days = exclusion[2] === "1" ? "1 día" : `${exclusion[2]} días`;
    return exclusion[1] === "otra promocion"
      ? `¡Vemos que ya disfrutaste de otra promoción recientemente! Podrás participar nuevamente cuando hayan pasado ${days} desde tu último canje.`
      : `¡Ya aprovechaste una promoción recientemente! Esta tiene un período de espera de ${days} desde tu participación anterior.`;
  }

  return campaignMessages.get(message) ?? message;
}

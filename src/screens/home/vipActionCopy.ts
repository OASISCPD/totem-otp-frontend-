type VipActionCopyInput = {
  isIdle: boolean;
  isMember: boolean;
  isLoading: boolean;
};

export function getHomeActionStateClass(isDisabled: boolean) {
  return isDisabled ? "home-action-btn--disabled" : "";
}

export function getRaffleActionCopy(
  canStartEnrollment: boolean,
  isLoading: boolean,
  hasDni: boolean,
) {
  if (isLoading) return "Cargando...";
  if (!hasDni) {
    return "Escaneá tu DNI para ver los sorteos o promociones disponibles";
  }
  if (!canStartEnrollment) {
    return "Aceptá los términos para ver los sorteos o promociones";
  }
  return "Ver sorteos o promociones vigentes";
}

export function getVipActionCopy({
  isIdle,
  isMember,
  isLoading,
}: VipActionCopyInput) {
  if (isLoading) {
    return { title: "CLUB VIP", subtitle: "Cargando..." };
  }

  if (isIdle) {
    return {
      title: "CLUB VIP",
      subtitle: "Escaneá tu DNI para conocer tu estado",
    };
  }

  if (isMember) {
    return {
      title: "MI CLUB VIP",
      subtitle: "Consultá tus puntos y categoría",
    };
  }

  return {
    title: "CLUB VIP",
    subtitle: "Creá tu cuenta y empezá a sumar puntos",
  };
}

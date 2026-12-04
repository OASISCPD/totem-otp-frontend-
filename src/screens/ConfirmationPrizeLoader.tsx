import { FaCircleNotch } from "react-icons/fa6";

export function ConfirmationPrizeLoader() {
  return (
    <div className="confirmation-loading" role="status" aria-live="polite" aria-busy="true">
      <FaCircleNotch className="confirmation-loading__icon" aria-hidden />
      <div>
        <p className="confirmation-loading__title">Obteniendo premios</p>
        <p className="confirmation-loading__detail">Preparando opciones disponibles</p>
      </div>
    </div>
  );
}

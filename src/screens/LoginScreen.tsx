import React, { useId, useState } from "react";
import { FaEye, FaEyeSlash, FaLock, FaUser } from "react-icons/fa6";

interface LoginScreenProps {
  brandName: string;
  onLogin: (
    username: string,
    password: string,
  ) => Promise<{ ok: boolean; message?: string }>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ brandName, onLogin }) => {
  const errorId = useId();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !password.trim()) {
      setError("Complete usuario y clave");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onLogin(username.trim(), password.trim());

      if (!result.ok) {
        setError(result.message || "Credenciales inválidas");
        return;
      }

      setError("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="kiosk-page items-center justify-center">
      <div className="kiosk-card p-8 md:p-12 w-full max-w-[780px] animate-page-show">
        <div className="text-center mb-10">
          <p className="text-brand-red text-xs md:text-sm font-black uppercase tracking-[0.35em] mb-3">
            Acceso Operador
          </p>
          <h1 className="kiosk-header-text text-4xl md:text-6xl">{brandName}</h1>
          <p className="text-text-muted text-base md:text-xl mt-4">
            Ingrese usuario y clave para habilitar la terminal
          </p>
        </div>

        <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="flex flex-col gap-6">
          <div className="kiosk-input">
            <FaUser className="kiosk-input__icon" aria-hidden="true" />
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Usuario"
              aria-label="Usuario"
              aria-describedby={error ? errorId : undefined}
            />
          </div>

          <div className="kiosk-input">
            <FaLock className="kiosk-input__icon" aria-hidden="true" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Clave"
              aria-label="Clave"
              aria-describedby={error ? errorId : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ocultar clave" : "Mostrar clave"}
              className="kiosk-input__action"
            >
              {showPassword ? (
                <FaEye className="text-xl" />
              ) : (
                <FaEyeSlash className="text-xl" />
              )}
            </button>
          </div>

          {error && (
            <p id={errorId} role="alert" className="text-center text-brand-red font-black uppercase tracking-wider">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-action btn-primary md:h-24 disabled:opacity-70"
          >
            {isSubmitting ? "VALIDANDO..." : "INGRESAR"}
          </button>
        </form>
      </div>
    </div>
  );
};


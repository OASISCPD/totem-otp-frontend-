import React from "react";

interface StatusLoaderProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  overlay?: boolean;
  compact?: boolean;
  mode?: "default" | "scan";
  showProgress?: boolean;
  showDots?: boolean;
  size?: "default" | "large";
  className?: string;
}

export const StatusLoader: React.FC<StatusLoaderProps> = ({
  icon,
  title,
  subtitle,
  overlay = false,
  compact = false,
  mode = "default",
  showProgress = true,
  showDots = true,
  size = "default",
  className = "",
}) => {
  return (
    <div
      className={[
        "status-loader",
        overlay ? "status-loader--overlay" : "",
        compact ? "status-loader--compact" : "",
        size === "large" ? "status-loader--large" : "",
        mode === "scan" ? "status-loader--scan" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="status-loader__panel">
        <div className="status-loader__orbital" aria-hidden="true">
          <div className="status-loader__ring status-loader__ring--base" />
          <div className="status-loader__ring status-loader__ring--active" />
          <div className="status-loader__ring status-loader__ring--inner" />
          <div className="status-loader__core">
            <div className="status-loader__icon-shell text-brand-red">
              {icon}
            </div>
          </div>
        </div>

        <div className="status-loader__copy">
          <h2 className="status-loader__title">{title}</h2>
          {subtitle ? <p className="status-loader__subtitle">{subtitle}</p> : null}
        </div>

        {showProgress ? (
          <div className="status-loader__progress" aria-hidden="true">
            <span className="status-loader__progress-bar" />
          </div>
        ) : null}

        {showDots ? (
          <div className="status-loader__dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        ) : null}
      </div>
    </div>
  );
};

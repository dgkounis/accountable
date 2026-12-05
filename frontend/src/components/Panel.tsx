import type { CSSProperties, ReactNode } from "react";

export function Panel({
  title,
  subtitle,
  right,
  className = "",
  style,
  children,
  label,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  label?: string;
}) {
  return (
    <section
      className={`panel ${className}`}
      style={style}
      aria-label={label ?? (typeof title === "string" ? title : undefined)}
    >
      {(title || right) && (
        <div className="panel-head">
          <div>
            {title && <h2 className="panel-title">{title}</h2>}
            {subtitle && <div className="panel-sub">{subtitle}</div>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

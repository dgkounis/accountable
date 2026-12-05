import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { errorMessage } from "../api/client";

export function Loading({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      {label}
    </div>
  );
}

/** A page or panel that couldn't load, with a way to try again. */
export function LoadError({ error }: { error: unknown }) {
  const qc = useQueryClient();
  return (
    <div className="empty" role="alert">
      <p>{errorMessage(error)}</p>
      <button
        type="button"
        className="btn small"
        onClick={() => qc.refetchQueries({ type: "active" })}
      >
        Try again
      </button>
    </div>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { FormEvent, ReactNode } from "react";

/**
 * A centered 560 px dialog for add and edit forms (D5). Enter saves, Escape cancels.
 * On opening, focus goes to the control whose id is `initialFocus`.
 */
export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel = "Save",
  busy = false,
  onSubmit,
  children,
  small = false,
  initialFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  submitLabel?: string;
  busy?: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  small?: boolean;
  initialFocus?: string;
}) {
  const focusInitialControl = (event: Event) => {
    const control = initialFocus ? document.getElementById(initialFocus) : null;
    if (!control) return;
    event.preventDefault();
    control.focus();
  };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className={`dialog${small ? " small" : ""}`}
          aria-describedby={undefined}
          onOpenAutoFocus={focusInitialControl}
        >
          <Dialog.Title className="dialog-title">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="panel-sub">{description}</Dialog.Description>
          )}
          <Dialog.Close asChild>
            <button type="button" className="icon-btn dialog-close" aria-label="Close">
              <X size={18} />
            </button>
          </Dialog.Close>
          <form className="form" style={{ marginTop: 18 }} onSubmit={onSubmit} noValidate>
            {children}
            <div className="dialog-actions">
              <Dialog.Close asChild>
                <button type="button" className="btn">
                  Cancel
                </button>
              </Dialog.Close>
              <button type="submit" className="btn primary" disabled={busy}>
                {busy ? "Saving..." : submitLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A label, a control and its error underneath. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? " invalid" : ""}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && (
        <span className="error" role="alert" id={`${htmlFor}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}

import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { errorMessage } from "../api/client";
import { useDeleteImpact, useDeleteRecord, type RecordKind } from "../api/hooks";
import type { ContactDeleteImpact, DealDeleteImpact, OrganizationDeleteImpact } from "../api/types";
import { plural } from "../lib/format";

export type DeleteTarget =
  | { kind: "organizations"; id: number; name: string }
  | { kind: "contacts"; id: number; name: string }
  | { kind: "deals"; id: number; name: string };

const NOUN: Record<RecordKind, string> = {
  organizations: "Organization",
  contacts: "Contact",
  deals: "Deal",
};

/** What happens to the linked records, with real counts (R11, D5). */
export function deleteMessage(target: DeleteTarget, impact: unknown): string[] {
  const end = "This can't be undone.";
  if (target.kind === "organizations") {
    const { contacts, deals } = impact as OrganizationDeleteImpact;
    if (contacts === 0 && deals === 0) return [end];
    const parts = [
      contacts ? plural(contacts, "contact") : "",
      deals ? plural(deals, "deal") : "",
    ].filter(Boolean);
    return [`Its ${parts.join(" and ")} will be kept, with no organization. ${end}`];
  }
  if (target.kind === "contacts") {
    const { activities, deals } = impact as ContactDeleteImpact;
    const lines: string[] = [];
    if (activities > 0)
      lines.push(
        `This also deletes ${plural(activities, "activity", "activities")} logged on ${target.name}.`,
      );
    if (deals === 1)
      lines.push(
        `The deal where ${target.name} is the main contact will be kept, with no main contact.`,
      );
    if (deals > 1)
      lines.push(
        `The ${deals} deals where ${target.name} is the main contact will be kept, with no main contact.`,
      );
    lines.push(end);
    return [lines.join(" ")];
  }
  const { activities } = impact as DealDeleteImpact;
  const also =
    activities > 0
      ? `This also deletes its ${plural(activities, "activity", "activities")} and its stage history.`
      : "This also deletes its stage history.";
  return [`${also} ${end}`];
}

/** A small dialog: "Delete <name>?", what happens to linked records, Cancel (default) and Delete. */
export function ConfirmDelete({
  target,
  onClose,
  onDeleted,
}: {
  target: DeleteTarget | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const impact = useDeleteImpact(target?.kind ?? "deals", target?.id ?? null);
  const remove = useDeleteRecord(target?.kind ?? "deals");

  const confirm = () => {
    if (!target) return;
    remove.mutate(target.id, {
      onSuccess: () => {
        toast.success(`${NOUN[target.kind]} deleted`);
        onClose();
        onDeleted?.();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <Dialog.Root open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog small"
          role="alertdialog"
          aria-describedby="confirm-delete-body"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (document.getElementById("confirm-delete-cancel") as HTMLButtonElement | null)?.focus();
          }}
        >
          <Dialog.Title className="dialog-title">Delete {target?.name}?</Dialog.Title>
          <div className="dialog-body" id="confirm-delete-body">
            {impact.isPending || !target ? (
              <p className="muted">Checking linked records...</p>
            ) : impact.isError ? (
              <p>{errorMessage(impact.error)}</p>
            ) : (
              deleteMessage(target, impact.data).map((line) => <p key={line}>{line}</p>)
            )}
          </div>
          <div className="dialog-actions">
            <Dialog.Close asChild>
              <button type="button" className="btn" id="confirm-delete-cancel">
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="button"
              className="btn danger"
              onClick={confirm}
              disabled={remove.isPending || impact.isPending}
            >
              {remove.isPending ? "Deleting..." : "Delete"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

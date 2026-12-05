import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { errorMessage } from "../api/client";
import { useDeleteActivity, useDeleteStageChange } from "../api/hooks";
import type { TimelineEntry } from "../api/types";

/** Confirm deleting one timeline entry. It never changes the deal it belongs to (R11). */
export function ConfirmEntryDelete({
  entry,
  onClose,
}: {
  entry: TimelineEntry | null;
  onClose: () => void;
}) {
  const deleteActivity = useDeleteActivity();
  const deleteStageChange = useDeleteStageChange();
  const isStage = entry?.kind === "stage_change";
  const mutation = isStage ? deleteStageChange : deleteActivity;
  const confirm = () => {
    if (!entry) return;
    mutation.mutate(entry.id, {
      onSuccess: () => {
        toast.success(isStage ? "Stage change deleted" : "Activity deleted");
        onClose();
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };
  return (
    <Dialog.Root open={entry !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog small"
          role="alertdialog"
          aria-describedby="entry-delete-body"
        >
          <Dialog.Title className="dialog-title">
            {isStage ? "Delete this stage change?" : "Delete this activity?"}
          </Dialog.Title>
          <div className="dialog-body" id="entry-delete-body">
            <p>&ldquo;{entry?.description}&rdquo;</p>
            <p className="muted">
              {isStage
                ? "The deal keeps its stage, probability and close date. This can't be undone."
                : "This can't be undone."}
            </p>
          </div>
          <div className="dialog-actions">
            <Dialog.Close asChild>
              <button type="button" className="btn">
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="button"
              className="btn danger"
              onClick={confirm}
              disabled={mutation.isPending}
            >
              Delete
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

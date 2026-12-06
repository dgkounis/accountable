import * as Checkbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "../api/client";
import { useSaveActivity } from "../api/hooks";

/** Mark a follow-up done or not done (R10, R17). */
export function DoneCheckbox({
  id,
  activityId,
  done,
  label,
}: {
  id?: string;
  activityId: number;
  done: boolean;
  label: string;
}) {
  const save = useSaveActivity();
  return (
    <Checkbox.Root
      id={id}
      className="checkbox"
      checked={done}
      disabled={save.isPending}
      aria-label={done ? `Mark not done: ${label}` : `Mark done: ${label}`}
      onCheckedChange={(checked) =>
        save.mutate(
          { id: activityId, body: { done: checked === true } },
          {
            onSuccess: () => toast.success(checked === true ? "Marked done" : "Marked not done"),
            onError: (error) => toast.error(errorMessage(error)),
          },
        )
      }
    >
      <Checkbox.Indicator>
        <Check size={13} strokeWidth={3} color="var(--on-bright)" />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveStageChange } from "../api/hooks";
import type { TimelineEntry } from "../api/types";
import { showSaveError } from "../forms/serverErrors";
import { toLocalInput } from "../lib/format";
import { stageChangeSchema, type StageChangeValues } from "../lib/schemas";
import { Field, FormDialog } from "./FormDialog";

/** A smaller dialog for a stage-change entry: only its wording and time can change (concern 4). */
export function StageChangeDialog({
  entry,
  onClose,
}: {
  entry: TimelineEntry;
  onClose: () => void;
}) {
  const save = useSaveStageChange();
  const form = useForm<StageChangeValues, unknown, ReturnType<typeof stageChangeSchema.parse>>({
    resolver: zodResolver(stageChangeSchema),
    defaultValues: { description: entry.description, changed_at: toLocalInput(entry.at) },
  });
  const { register, handleSubmit, setError, getValues, formState } = form;
  // The time is sent only if it was changed, so editing the wording keeps the exact time.
  const onSubmit = handleSubmit(({ changed_at, ...rest }) =>
    save.mutate(
      {
        id: entry.id,
        body: getValues("changed_at") === toLocalInput(entry.at) ? rest : { ...rest, changed_at },
      },
      {
        onSuccess: () => {
          toast.success("Stage change saved");
          onClose();
        },
        onError: (error) => showSaveError(error, setError, ["description", "changed_at"]),
      },
    ),
  );
  return (
    <FormDialog
      open
      small
      onOpenChange={(o) => !o && onClose()}
      title="Edit stage change"
      description="The stages themselves can't change, because they record a move that happened."
      busy={save.isPending}
      onSubmit={onSubmit}
      initialFocus="stage-change-description"
    >
      <Field
        label="Wording"
        htmlFor="stage-change-description"
        error={formState.errors.description?.message}
      >
        <input id="stage-change-description" className="input" {...register("description")} />
      </Field>
      <Field
        label="Date and time"
        htmlFor="stage-change-when"
        error={formState.errors.changed_at?.message}
      >
        <input
          id="stage-change-when"
          className="input mono"
          type="datetime-local"
          {...register("changed_at")}
        />
      </Field>
    </FormDialog>
  );
}

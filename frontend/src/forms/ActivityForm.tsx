import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSaveActivity } from "../api/hooks";
import type { ActivityType, TimelineEntry } from "../api/types";
import { Field, FormDialog } from "../components/FormDialog";
import { toLocalInput } from "../lib/format";
import { activitySchema, type ActivityValues } from "../lib/schemas";
import { ACTIVITY_TYPES } from "../lib/stages";
import { showSaveError } from "./serverErrors";

/** Edit an activity: type, description, when, and the follow-up date (R17). */
export function ActivityForm({ entry, onClose }: { entry: TimelineEntry; onClose: () => void }) {
  const save = useSaveActivity();
  const form = useForm<ActivityValues, unknown, ReturnType<typeof activitySchema.parse>>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: (entry.type ?? "note") as ActivityType,
      description: entry.description,
      occurred_at: toLocalInput(entry.at),
      follow_up_date: entry.follow_up_date ?? "",
    },
  });
  const { register, handleSubmit, setError, getValues, formState } = form;
  const errors = formState.errors;
  // The field shows whole minutes, so the time is sent only if it was changed; otherwise
  // saving would round the saved time down to the minute and could reorder the timeline.
  const onSubmit = handleSubmit(({ occurred_at, ...rest }) =>
    save.mutate(
      {
        id: entry.id,
        body: getValues("occurred_at") === toLocalInput(entry.at) ? rest : { ...rest, occurred_at },
      },
      {
        onSuccess: () => {
          toast.success("Activity saved");
          onClose();
        },
        onError: (error) =>
          showSaveError(error, setError, ["type", "description", "occurred_at", "follow_up_date"]),
      },
    ),
  );
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Edit activity"
      busy={save.isPending}
      onSubmit={onSubmit}
      initialFocus="activity-description"
    >
      <Field label="Type" htmlFor="activity-type" error={errors.type?.message}>
        <select id="activity-type" className="select" {...register("type")}>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Description" htmlFor="activity-description" error={errors.description?.message}>
        <textarea
          id="activity-description"
          className="textarea"
          rows={4}
          {...register("description")}
        />
      </Field>
      <div className="form-row">
        <Field label="Date and time" htmlFor="activity-when" error={errors.occurred_at?.message}>
          <input
            id="activity-when"
            className="input mono"
            type="datetime-local"
            {...register("occurred_at")}
          />
        </Field>
        <Field
          label="Follow up on"
          htmlFor="activity-follow-up"
          error={errors.follow_up_date?.message}
          hint="Optional"
        >
          <input
            id="activity-follow-up"
            className="input mono"
            type="date"
            {...register("follow_up_date")}
          />
        </Field>
      </div>
    </FormDialog>
  );
}

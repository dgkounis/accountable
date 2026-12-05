import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useSaveActivity } from "../api/hooks";
import type { ActivityType } from "../api/types";
import { showSaveError } from "../forms/serverErrors";
import { toLocalInput } from "../lib/format";
import { activitySchema, type ActivityValues } from "../lib/schemas";
import { ACTIVITY_TYPES } from "../lib/stages";
import { ActivityIcon } from "./ActivityIcon";
import { Field } from "./FormDialog";

/** The "Log activity" box on contact and deal pages (R17, D9). */
export function ActivityComposer({
  target,
}: {
  target: { contact_id: number } | { deal_id: number };
}) {
  const save = useSaveActivity();
  const blank = (): ActivityValues => ({
    type: "note",
    description: "",
    occurred_at: toLocalInput(new Date()),
    follow_up_date: "",
  });
  const form = useForm<ActivityValues, unknown, ReturnType<typeof activitySchema.parse>>({
    resolver: zodResolver(activitySchema),
    defaultValues: blank(),
  });
  const { register, handleSubmit, setValue, reset, setError, control, formState } = form;
  const type = useWatch({ control, name: "type" });
  const errors = formState.errors;

  // Until the user changes the date and time, it means "now": the field keeps up with the
  // clock while the page is open, and the time of saving is what gets sent (R4).
  const whenTouched = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!whenTouched.current) setValue("occurred_at", toLocalInput(new Date()));
    }, 30_000);
    return () => clearInterval(timer);
  }, [setValue]);
  const whenField = register("occurred_at");

  const onSubmit = (event: FormEvent<HTMLFormElement>) =>
    void handleSubmit((values) =>
      save.mutate(
        {
          body: {
            ...values,
            occurred_at: whenTouched.current ? values.occurred_at : new Date().toISOString(),
            ...target,
          },
        },
        {
          onSuccess: () => {
            toast.success("Activity logged");
            whenTouched.current = false;
            reset({ ...blank(), type: values.type });
          },
          onError: (error) =>
            showSaveError(error, setError, [
              "type",
              "description",
              "occurred_at",
              "follow_up_date",
            ]),
        },
      ),
    )(event);

  return (
    <section className="panel composer" aria-label="Log activity">
      <h2 className="panel-title" style={{ marginBottom: 12 }}>
        Log activity
      </h2>
      <form onSubmit={onSubmit} noValidate>
        <div className="segmented types" role="group" aria-label="Activity type">
          {ACTIVITY_TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={type === t.key}
              onClick={() => setValue("type", t.key as ActivityType)}
            >
              <ActivityIcon type={t.key} size={14} />
              {t.label}
            </button>
          ))}
        </div>
        <Field
          label="Description"
          htmlFor="composer-description"
          error={errors.description?.message}
        >
          <textarea
            id="composer-description"
            className="textarea"
            rows={3}
            placeholder="What happened, or what needs to happen?"
            {...register("description")}
          />
        </Field>
        <div className="composer-row">
          <Field label="Date and time" htmlFor="composer-when" error={errors.occurred_at?.message}>
            <input
              id="composer-when"
              className="input mono"
              type="datetime-local"
              {...whenField}
              onChange={(e) => {
                whenTouched.current = true;
                void whenField.onChange(e);
              }}
            />
          </Field>
          <Field
            label="Follow up on"
            htmlFor="composer-follow-up"
            error={errors.follow_up_date?.message}
          >
            <input
              id="composer-follow-up"
              className="input mono"
              type="date"
              {...register("follow_up_date")}
            />
          </Field>
          <button type="submit" className="btn primary" disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Log activity"}
          </button>
        </div>
      </form>
    </section>
  );
}

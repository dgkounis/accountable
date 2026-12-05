import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, type FormEvent } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { useContacts, useOrganizations, useSaveDeal, useToday } from "../api/hooks";
import type { Contact, Deal, Stage } from "../api/types";
import { Field, FormDialog } from "../components/FormDialog";
import { dealSchema, type DealValues } from "../lib/schemas";
import { STAGES, isOpen, usualProbability } from "../lib/stages";
import { showSaveError } from "./serverErrors";

/** The main-contact picker's groups: the chosen organization's contacts first (R3). */
export function contactGroups(
  contacts: Pick<Contact, "id" | "name" | "organization_id">[],
  organizationId: number | null,
) {
  const byName = [...contacts].sort((a, b) => a.name.localeCompare(b.name));
  if (organizationId === null) return { atOrganization: [], others: byName };
  return {
    atOrganization: byName.filter((c) => c.organization_id === organizationId),
    others: byName.filter((c) => c.organization_id !== organizationId),
  };
}

const FIELDS = [
  "name",
  "organization_id",
  "contact_id",
  "stage",
  "value",
  "probability",
  "close_date",
];

type DealOutput = ReturnType<typeof dealSchema.parse>;

/** The form's starting values: the deal's own, or a new deal's from what the page knows. */
function dealDefaults(
  deal: Deal | undefined,
  stage: Stage,
  initialOrganizationId?: number,
  initialContactId?: number,
): DealValues {
  const orgId = deal ? deal.organization_id : initialOrganizationId;
  const contactId = deal ? deal.contact_id : initialContactId;
  return {
    name: deal?.name ?? "",
    organization_id: orgId ? String(orgId) : "",
    contact_id: contactId ? String(contactId) : "",
    stage,
    value: deal ? String(deal.value) : "",
    probability: String(deal?.probability ?? usualProbability(stage)),
    close_date: deal?.close_date ?? "",
  };
}

/**
 * When editing, the probability and close date are sent only if typed by hand: the backend
 * treats a value sent with a stage change as set by hand (R7, concern 9).
 */
function dealBody(
  values: DealOutput,
  editing: boolean,
  touched: { probability: boolean; closeDate: boolean },
) {
  if (!editing) return values;
  const { probability, close_date, ...rest } = values;
  return {
    ...rest,
    ...(touched.probability ? { probability } : {}),
    ...(touched.closeDate ? { close_date } : {}),
  };
}

/** The main-contact picker, with the chosen organization's contacts first (R3). */
function ContactSelect({
  field,
  contacts,
  organizationId,
}: {
  field: UseFormRegisterReturn;
  contacts: Contact[];
  organizationId: string;
}) {
  const groups = contactGroups(contacts, organizationId ? Number(organizationId) : null);
  const hasGroup = groups.atOrganization.length > 0;
  return (
    <select id="deal-contact" className="select" {...field}>
      <option value="">No main contact</option>
      {hasGroup && (
        <optgroup label="At this organization">
          {groups.atOrganization.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label={hasGroup ? "Other contacts" : "All contacts"}>
        {groups.others.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

export function DealForm({
  open,
  onClose,
  deal,
  initialStage,
  initialOrganizationId,
  initialContactId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  deal?: Deal;
  initialStage?: Stage;
  initialOrganizationId?: number;
  initialContactId?: number;
  onSaved?: (deal: Deal) => void;
}) {
  const save = useSaveDeal();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const today = useToday();
  const stage = deal?.stage ?? initialStage ?? "new";
  // A probability or close date typed by hand is kept; otherwise they follow the stage (R7).
  const probabilityTouched = useRef(false);
  const closeDateTouched = useRef(false);

  const form = useForm<DealValues, unknown, DealOutput>({
    resolver: zodResolver(dealSchema),
    defaultValues: dealDefaults(deal, stage, initialOrganizationId, initialContactId),
  });
  const { register, handleSubmit, setError, setValue, getValues, control, formState } = form;
  const errors = formState.errors;
  const chosenOrg = useWatch({ control, name: "organization_id" });

  const stageField = register("stage");
  const probabilityField = register("probability");
  const closeDateField = register("close_date");
  const orgField = register("organization_id");

  // Until typed by hand, the probability and close date follow the stage. Going back to the
  // deal's own stage puts back its saved values, so nothing changes unless the user meant it.
  const onStageChange = (next: Stage) => {
    if (!probabilityTouched.current) {
      const saved = deal && next === deal.stage ? deal.probability : usualProbability(next);
      setValue("probability", String(saved));
    }
    if (!closeDateTouched.current) {
      const closesToday = !isOpen(next) && next !== stage;
      setValue("close_date", closesToday ? today : (deal?.close_date ?? ""), {
        shouldValidate: formState.isSubmitted,
      });
    }
  };

  const onOrganizationChange = (next: string) => {
    if (deal || getValues("contact_id")) return;
    // Suggest the organization's only contact when there is just one.
    const atOrg = (contacts.data ?? []).filter((c) => String(c.organization_id) === next);
    if (atOrg.length === 1) setValue("contact_id", String(atOrg[0].id));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) =>
    void handleSubmit((values) => {
      const touched = {
        probability: probabilityTouched.current,
        closeDate: closeDateTouched.current,
      };
      return save.mutate(
        { id: deal?.id, body: dealBody(values, Boolean(deal), touched) },
        {
          onSuccess: (saved) => {
            toast.success("Deal saved");
            onClose();
            onSaved?.(saved);
          },
          onError: (error) => showSaveError(error, setError, FIELDS),
        },
      );
    })(event);

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={deal ? "Edit deal" : "New deal"}
      submitLabel={deal ? "Save" : "Add deal"}
      busy={save.isPending}
      onSubmit={onSubmit}
      initialFocus="deal-name"
    >
      <Field label="Name" htmlFor="deal-name" error={errors.name?.message}>
        <input id="deal-name" className="input" autoComplete="off" {...register("name")} />
      </Field>
      <div className="form-row">
        <Field label="Organization" htmlFor="deal-org" error={errors.organization_id?.message}>
          <select
            id="deal-org"
            className="select"
            {...orgField}
            onChange={(e) => {
              void orgField.onChange(e);
              onOrganizationChange(e.target.value);
            }}
          >
            <option value="">No organization</option>
            {(organizations.data ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Main contact" htmlFor="deal-contact" error={errors.contact_id?.message}>
          <ContactSelect
            field={register("contact_id")}
            contacts={contacts.data ?? []}
            organizationId={chosenOrg}
          />
        </Field>
      </div>
      <div className="form-row">
        <Field label="Stage" htmlFor="deal-stage" error={errors.stage?.message}>
          <select
            id="deal-stage"
            className="select"
            {...stageField}
            onChange={(e) => {
              void stageField.onChange(e);
              onStageChange(e.target.value as Stage);
            }}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Value (USD)" htmlFor="deal-value" error={errors.value?.message}>
          <input
            id="deal-value"
            className="input mono"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            {...register("value")}
          />
        </Field>
      </div>
      <div className="form-row">
        <Field
          label="Probability of close (%)"
          htmlFor="deal-probability"
          error={errors.probability?.message}
        >
          <input
            id="deal-probability"
            className="input mono"
            inputMode="numeric"
            autoComplete="off"
            {...probabilityField}
            onChange={(e) => {
              probabilityTouched.current = true;
              void probabilityField.onChange(e);
            }}
          />
        </Field>
        <Field
          label="Close date"
          htmlFor="deal-close"
          error={errors.close_date?.message}
          hint="Expected, or actual once won or lost"
        >
          <input
            id="deal-close"
            className="input mono"
            type="date"
            {...closeDateField}
            onChange={(e) => {
              closeDateTouched.current = true;
              void closeDateField.onChange(e);
            }}
          />
        </Field>
      </div>
    </FormDialog>
  );
}

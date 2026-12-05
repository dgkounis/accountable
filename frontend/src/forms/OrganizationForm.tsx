import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useOrganizations, useSaveOrganization } from "../api/hooks";
import type { Organization } from "../api/types";
import { Field, FormDialog } from "../components/FormDialog";
import { organizationSchema, type OrganizationValues } from "../lib/schemas";
import { showSaveError } from "./serverErrors";

/** The industries already used, for suggestions (R1). */
export function industrySuggestions(organizations: Pick<Organization, "industry">[]): string[] {
  const seen = new Map<string, string>();
  for (const { industry } of organizations) {
    const value = industry?.trim();
    if (value && !seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function OrganizationForm({
  open,
  onClose,
  organization,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  organization?: Organization;
  onSaved?: (organization: Organization) => void;
}) {
  const save = useSaveOrganization();
  const organizations = useOrganizations();
  const industries = useMemo(
    () => industrySuggestions(organizations.data ?? []),
    [organizations.data],
  );
  const form = useForm<OrganizationValues, unknown, ReturnType<typeof organizationSchema.parse>>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const { register, handleSubmit, setError, formState } = form;
  const errors = formState.errors;

  const onSubmit = handleSubmit((body) =>
    save.mutate(
      { id: organization?.id, body },
      {
        onSuccess: (saved) => {
          toast.success("Organization saved");
          onClose();
          onSaved?.(saved);
        },
        onError: (error) =>
          showSaveError(error, setError, ["name", "website", "industry", "notes"]),
      },
    ),
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={organization ? "Edit organization" : "New organization"}
      submitLabel={organization ? "Save" : "Add organization"}
      busy={save.isPending}
      onSubmit={onSubmit}
      initialFocus="org-name"
    >
      <Field label="Name" htmlFor="org-name" error={errors.name?.message}>
        <input id="org-name" className="input" autoComplete="off" {...register("name")} />
      </Field>
      <div className="form-row">
        <Field label="Website" htmlFor="org-website" error={errors.website?.message}>
          <input
            id="org-website"
            className="input"
            placeholder="https://"
            autoComplete="off"
            {...register("website")}
          />
        </Field>
        <Field label="Industry" htmlFor="org-industry" error={errors.industry?.message}>
          <input
            id="org-industry"
            className="input"
            list="industry-suggestions"
            autoComplete="off"
            {...register("industry")}
          />
          <datalist id="industry-suggestions" data-testid="industry-suggestions">
            {industries.map((industry) => (
              <option key={industry} value={industry} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Notes" htmlFor="org-notes" error={errors.notes?.message}>
        <textarea id="org-notes" className="textarea" rows={4} {...register("notes")} />
      </Field>
    </FormDialog>
  );
}

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useOrganizations, useSaveContact } from "../api/hooks";
import type { Contact } from "../api/types";
import { Field, FormDialog } from "../components/FormDialog";
import { contactSchema, type ContactValues } from "../lib/schemas";
import { STATUSES } from "../lib/stages";
import { showSaveError } from "./serverErrors";

const FIELDS = ["name", "email", "phone", "job_title", "organization_id", "status"];

/** The form's starting values: the contact's own, or blank with the given organization. */
function contactDefaults(contact?: Contact, initialOrganizationId?: number): ContactValues {
  const orgId = contact ? contact.organization_id : initialOrganizationId;
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: orgId ? String(orgId) : "",
    status: contact?.status ?? "lead",
  };
}

export function ContactForm({
  open,
  onClose,
  contact,
  initialOrganizationId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  contact?: Contact;
  initialOrganizationId?: number;
  onSaved?: (contact: Contact) => void;
}) {
  const save = useSaveContact();
  const organizations = useOrganizations();
  const form = useForm<ContactValues, unknown, ReturnType<typeof contactSchema.parse>>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, initialOrganizationId),
  });
  const { register, handleSubmit, setError, formState } = form;
  const errors = formState.errors;

  const onSubmit = handleSubmit((body) =>
    save.mutate(
      { id: contact?.id, body },
      {
        onSuccess: (saved) => {
          toast.success("Contact saved");
          onClose();
          onSaved?.(saved);
        },
        onError: (error) => showSaveError(error, setError, FIELDS),
      },
    ),
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={contact ? "Edit contact" : "New contact"}
      submitLabel={contact ? "Save" : "Add contact"}
      busy={save.isPending}
      onSubmit={onSubmit}
      initialFocus="contact-name"
    >
      <Field label="Name" htmlFor="contact-name" error={errors.name?.message}>
        <input id="contact-name" className="input" autoComplete="off" {...register("name")} />
      </Field>
      <div className="form-row">
        <Field label="Email" htmlFor="contact-email" error={errors.email?.message}>
          <input
            id="contact-email"
            className="input"
            type="email"
            autoComplete="off"
            {...register("email")}
          />
        </Field>
        <Field label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <input id="contact-phone" className="input" autoComplete="off" {...register("phone")} />
        </Field>
      </div>
      <div className="form-row">
        <Field label="Job title" htmlFor="contact-job" error={errors.job_title?.message}>
          <input id="contact-job" className="input" autoComplete="off" {...register("job_title")} />
        </Field>
        <Field label="Status" htmlFor="contact-status" error={errors.status?.message}>
          <select id="contact-status" className="select" {...register("status")}>
            {STATUSES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Organization" htmlFor="contact-org" error={errors.organization_id?.message}>
        <select id="contact-org" className="select" {...register("organization_id")}>
          <option value="">No organization</option>
          {(organizations.data ?? []).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
    </FormDialog>
  );
}

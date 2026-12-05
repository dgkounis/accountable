/** Zod form schemas, matching the backend's validation (R1 to R4, concern 5). Form values are strings. */
import { z } from "zod";
import { fromLocalInput } from "./format";

export const NAME_MAX = 200;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const emptyToNull = (v: string) => (v === "" ? null : v);

export function isValidWebsite(value: string): boolean {
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(value);
    const host = url.hostname;
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      host.includes(".") &&
      !host.startsWith(".") &&
      !host.endsWith(".")
    );
  } catch {
    return false;
  }
}

const name = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(NAME_MAX, `Use ${NAME_MAX} characters or fewer`);
const optionalText = z.string().trim().transform(emptyToNull);
const optionalId = z.string().transform((v) => (v === "" ? null : Number(v)));
const optionalDate = z
  .string()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Enter a valid date")
  .transform(emptyToNull);

export const organizationSchema = z.object({
  name,
  website: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || isValidWebsite(v),
      "Enter a web address starting with http:// or https://",
    )
    .transform(emptyToNull),
  industry: optionalText,
  notes: optionalText,
});

export const contactSchema = z.object({
  name,
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || EMAIL_PATTERN.test(v), "Enter a valid email address")
    .transform(emptyToNull),
  phone: optionalText,
  job_title: optionalText,
  organization_id: optionalId,
  status: z.enum(["lead", "qualified", "customer"], { message: "Choose a status" }),
});

const STAGE_KEYS = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;

export const dealSchema = z
  .object({
    name,
    organization_id: optionalId,
    contact_id: optionalId,
    stage: z.enum(STAGE_KEYS, { message: "Choose a stage" }),
    value: z
      .string()
      .trim()
      .min(1, "Enter a value")
      .transform((v) => v.replace(/[$,\s]/g, ""))
      .refine((v) => /^\d+$/.test(v), "Enter a whole number of dollars, 0 or more")
      .transform(Number)
      .refine((v) => v <= 1_000_000_000, "Enter 1,000,000,000 or less"),
    probability: z
      .string()
      .trim()
      .refine((v) => /^\d+$/.test(v) && Number(v) <= 100, "Enter a whole number from 0 to 100")
      .transform(Number),
    close_date: optionalDate,
  })
  .superRefine((deal, ctx) => {
    if ((deal.stage === "won" || deal.stage === "lost") && !deal.close_date) {
      ctx.addIssue({
        code: "custom",
        path: ["close_date"],
        message: "Enter a close date for a won or lost deal",
      });
    }
  });

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"], { message: "Choose a type" }),
  description: z.string().trim().min(1, "Enter a description"),
  occurred_at: z
    .string()
    .min(1, "Enter a date and time")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date and time")
    .transform(fromLocalInput),
  follow_up_date: optionalDate,
});

export const stageChangeSchema = z.object({
  description: z.string().trim().min(1, "Enter a description"),
  changed_at: z
    .string()
    .min(1, "Enter a date and time")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date and time")
    .transform(fromLocalInput),
});

export type OrganizationValues = z.input<typeof organizationSchema>;
export type ContactValues = z.input<typeof contactSchema>;
export type DealValues = z.input<typeof dealSchema>;
export type ActivityValues = z.input<typeof activitySchema>;
export type StageChangeValues = z.input<typeof stageChangeSchema>;

/** The first error for each field, for tests and messages. */
export function fieldErrors(result: {
  success: boolean;
  error?: z.ZodError;
}): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) {
    const key = String(issue.path[0]);
    out[key] ??= issue.message;
  }
  return out;
}

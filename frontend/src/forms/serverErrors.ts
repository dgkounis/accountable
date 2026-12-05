import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { ApiError, errorMessage } from "../api/client";

/** Show the backend's 422 errors under their fields, and anything else as a toast. */
export function showSaveError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: string[],
) {
  if (error instanceof ApiError && error.status === 422) {
    let shown = false;
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      if (fields.includes(field)) {
        setError(field as Path<T>, { message });
        shown = true;
      }
    }
    if (shown) return;
  }
  toast.error(errorMessage(error));
}

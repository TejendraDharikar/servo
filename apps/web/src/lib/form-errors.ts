import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "./api-client";

interface ValidationIssue {
  path?: (string | number)[];
  message?: string;
}

/**
 * Copies the API's per-field validation errors onto the form.
 * Returns true if at least one field error was applied.
 */
export function applyApiFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): boolean {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return false;

  let applied = false;
  for (const issue of error.details as ValidationIssue[]) {
    const field = issue.path?.[0];
    if (typeof field === "string" && (fields as readonly string[]).includes(field)) {
      setError(field as Path<T>, { type: "server", message: issue.message ?? "Invalid value." });
      applied = true;
    }
  }
  return applied;
}

/** Only allow redirects to paths on this site (blocks "//evil.com" and absolute URLs). */
export function safeRedirectPath(value: string | null, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}

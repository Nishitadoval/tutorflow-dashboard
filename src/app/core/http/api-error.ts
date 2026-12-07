import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns a failed request into a sentence for the UI. The REST API answers
 * validation problems with `{ error: "name: A name is required" }`, which is
 * written for humans and worth showing as-is; anything else (network down,
 * a gateway error, an unexpected body) falls back to the caller's message.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500) {
    const body = error.error as { error?: unknown } | null;
    if (body && typeof body.error === 'string' && body.error.trim()) return body.error;
  }
  return fallback;
}

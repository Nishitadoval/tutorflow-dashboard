import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage } from './api-error';

const FALLBACK = 'Something went wrong.';

describe('apiErrorMessage', () => {
  it("shows the API's own message for validation errors", () => {
    const error = new HttpErrorResponse({ status: 400, error: { error: 'name: A name is required' } });
    expect(apiErrorMessage(error, FALLBACK)).toBe('name: A name is required');
  });

  it('falls back when the server is unreachable', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }), FALLBACK)).toBe(FALLBACK);
  });

  it('does not show raw server-error bodies', () => {
    const error = new HttpErrorResponse({ status: 500, error: { error: 'SQLITE_ERROR: stack trace' } });
    expect(apiErrorMessage(error, FALLBACK)).toBe(FALLBACK);
  });

  it('falls back when a 4xx body has no usable message', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 400, error: '<html>' }), FALLBACK)).toBe(FALLBACK);
    expect(apiErrorMessage(new HttpErrorResponse({ status: 400, error: { error: '  ' } }), FALLBACK)).toBe(FALLBACK);
    expect(apiErrorMessage(new HttpErrorResponse({ status: 400, error: null }), FALLBACK)).toBe(FALLBACK);
  });

  it('falls back for values that are not HTTP errors', () => {
    expect(apiErrorMessage(new Error('boom'), FALLBACK)).toBe(FALLBACK);
  });
});

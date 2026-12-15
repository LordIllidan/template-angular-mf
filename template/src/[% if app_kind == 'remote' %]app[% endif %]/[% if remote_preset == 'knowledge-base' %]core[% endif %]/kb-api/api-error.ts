import { HttpErrorResponse } from '@angular/common/http';

/** A failed knowledge-base API call, ready to show to the user. */
export interface ApiError {
  readonly status: number;
  /** Polish message for the user (includes the server's reason where it helps, e.g. 409). */
  readonly message: string;
  /** Seconds to wait before retrying (429 `Retry-After`), when the server said so. */
  readonly retryAfter: number | null;
}

/** `detail` of an RFC 9457 problem+json body, when it is a string. */
function problemDetail(body: unknown): string | null {
  if (typeof body === 'object' && body !== null && 'detail' in body) {
    return typeof body.detail === 'string' && body.detail.trim() !== '' ? body.detail : null;
  }
  return null;
}

/** `Retry-After` in seconds (the HTTP-date form is not used by the knowledge-base API). */
function retryAfterSeconds(error: HttpErrorResponse): number | null {
  const seconds = Number(error.headers.get('Retry-After') ?? '');
  return Number.isInteger(seconds) && seconds > 0 ? seconds : null;
}

function withDetail(message: string, detail: string | null): string {
  return detail === null ? message : `${message}: ${detail}`;
}

function messageFor(status: number, detail: string | null, retryAfter: number | null): string {
  if (status === 0) return 'Brak połączenia z bazą wiedzy. Sprawdź sieć i spróbuj ponownie.';
  if (status === 401) return 'Sesja wygasła. Zaloguj się ponownie.';
  if (status === 403) return 'Brak uprawnień do tej operacji.';
  if (status === 404)
    return withDetail('Nie znaleziono (element mógł zostać już rozpatrzony)', detail);
  if (status === 409) return withDetail('Operacja odrzucona', detail);
  if (status === 429) {
    return retryAfter === null
      ? 'Zbyt wiele zapytań. Spróbuj ponownie za chwilę.'
      : `Zbyt wiele zapytań. Spróbuj ponownie za ${String(retryAfter)} s.`;
  }
  if (status >= 500) return 'Baza wiedzy jest chwilowo niedostępna. Spróbuj ponownie później.';
  return withDetail('Nieprawidłowe zapytanie', detail);
}

/** Maps any error of an API call (RFC 9457 problem+json from the knowledge-base API) to an ApiError. */
export function toApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: -1, message: 'Nieoczekiwany błąd aplikacji.', retryAfter: null };
  }
  const retryAfter = error.status === 429 ? retryAfterSeconds(error) : null;
  return {
    status: error.status,
    message: messageFor(error.status, problemDetail(error.error), retryAfter),
    retryAfter,
  };
}

import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { toApiError } from './api-error';

function problem(status: number, detail?: unknown, headers?: Record<string, string>) {
  return new HttpErrorResponse({
    status,
    error: { type: 'about:blank', title: 'x', status, detail },
    headers: new HttpHeaders(headers),
  });
}

describe('toApiError', () => {
  it('shows the server reason of a 409 conflict', () => {
    const error = toApiError(problem(409, 'relation worksFor: domain Product is not allowed'));
    expect(error.status).toBe(409);
    expect(error.message).toBe(
      'Operacja odrzucona: relation worksFor: domain Product is not allowed',
    );
  });

  it('tells how long to wait on 429 from Retry-After', () => {
    const error = toApiError(problem(429, 'rate limited', { 'Retry-After': '30' }));
    expect(error.retryAfter).toBe(30);
    expect(error.message).toContain('za 30 s');
  });

  it('handles 429 without a usable Retry-After', () => {
    const error = toApiError(problem(429, undefined, { 'Retry-After': 'soon' }));
    expect(error.retryAfter).toBeNull();
    expect(error.message).toContain('za chwilę');
  });

  it.each([
    [0, 'Brak połączenia'],
    [401, 'Sesja wygasła'],
    [403, 'Brak uprawnień'],
    [404, 'Nie znaleziono'],
    [503, 'chwilowo niedostępna'],
    [422, 'Nieprawidłowe zapytanie'],
  ])('maps status %i to a Polish message', (status, text) => {
    expect(toApiError(problem(status)).message).toContain(text);
  });

  it('ignores a non-string detail (FastAPI validation errors are arrays)', () => {
    expect(toApiError(problem(422, [{ msg: 'x' }])).message).toBe('Nieprawidłowe zapytanie');
  });

  it('maps errors that are not HTTP errors', () => {
    expect(toApiError(new Error('boom')).message).toBe('Nieoczekiwany błąd aplikacji.');
  });
});

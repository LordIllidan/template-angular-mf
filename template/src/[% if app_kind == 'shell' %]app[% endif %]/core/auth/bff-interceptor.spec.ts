import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { BROWSER_LOCATION } from './auth';
import { bffInterceptor } from './bff-interceptor';

function setup(): {
  http: HttpClient;
  backend: HttpTestingController;
  assign: ReturnType<typeof vi.fn>;
} {
  const assign = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([bffInterceptor])),
      provideHttpClientTesting(),
      { provide: BROWSER_LOCATION, useValue: { assign, pathname: '/', search: '' } },
    ],
  });
  return {
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    assign,
  };
}

describe('bffInterceptor', () => {
  it('adds the anti-forgery header to same-origin calls', async () => {
    const { http, backend } = setup();

    const call = firstValueFrom(http.get('/api/things'));
    const request = backend.expectOne('/api/things');
    request.flush([]);
    await call;

    expect(request.request.headers.get('X-CSRF')).toBe('1');
  });

  it('never adds it to other origins', async () => {
    const { http, backend } = setup();

    const call = firstValueFrom(http.get('https://cdn.example.com/x.json'));
    const request = backend.expectOne('https://cdn.example.com/x.json');
    request.flush({});
    await call;

    expect(request.request.headers.has('X-CSRF')).toBe(false);
  });

  it('sends the user to login when the session expired (401)', async () => {
    const { http, backend, assign } = setup();

    const call = firstValueFrom(http.get('/api/things'));
    backend.expectOne('/api/things').flush(null, { status: 401, statusText: 'Unauthorized' });

    await expect(call).rejects.toThrow();
    expect(assign).toHaveBeenCalledWith('/bff/login?returnUrl=%2F');
  });
});

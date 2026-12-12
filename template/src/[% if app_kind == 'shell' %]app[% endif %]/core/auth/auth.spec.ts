import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Auth, BFF, BROWSER_LOCATION } from './auth';

function setup(): { auth: Auth; http: HttpTestingController; assign: ReturnType<typeof vi.fn> } {
  const assign = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BROWSER_LOCATION, useValue: { assign, pathname: '/orders', search: '?x=1' } },
    ],
  });
  return { auth: TestBed.inject(Auth), http: TestBed.inject(HttpTestingController), assign };
}

describe('Auth', () => {
  it('loads the current user from the BFF session once', async () => {
    const { auth, http } = setup();

    const signedIn = auth.ensureSignedIn();
    http.expectOne(BFF.user).flush([
      { type: 'sub', value: 'u1' },
      { type: 'name', value: 'Anna' },
    ]);

    expect(await signedIn).toBe(true);
    expect(auth.currentUser()?.name).toBe('Anna');
    expect(await auth.ensureSignedIn()).toBe(true);
    http.verify();
  });

  it('redirects to the BFF login with the current URL when there is no session', async () => {
    const { auth, http, assign } = setup();

    const signedIn = auth.ensureSignedIn();
    http.expectOne(BFF.user).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(await signedIn).toBe(false);
    expect(assign).toHaveBeenCalledWith('/bff/login?returnUrl=%2Forders%3Fx%3D1');
  });

  it('propagates other errors (BFF down) instead of looping through login', async () => {
    const { auth, http, assign } = setup();

    const signedIn = auth.ensureSignedIn();
    http.expectOne(BFF.user).flush(null, { status: 503, statusText: 'Unavailable' });

    await expect(signedIn).rejects.toThrow();
    expect(assign).not.toHaveBeenCalled();
  });

  it('logs out through the BFF', () => {
    const { auth, assign } = setup();
    auth.logout();
    expect(assign).toHaveBeenCalledWith('/bff/logout');
  });
});

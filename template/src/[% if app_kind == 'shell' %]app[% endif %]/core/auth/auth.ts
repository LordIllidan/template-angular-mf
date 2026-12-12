import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/**
 * Authentication = BFF (backend for frontend) session: the gateway/BFF runs the OIDC flow and keeps the
 * tokens; the browser only has an HttpOnly session cookie. The SPA never sees or stores tokens
 * (docs/contract.md#authentication). Endpoints follow the Duende BFF convention.
 */
export const BFF = {
  user: '/bff/user',
  login: '/bff/login',
  logout: '/bff/logout',
} as const;

export interface CurrentUser {
  readonly id: string;
  readonly name: string;
}

/** `GET /bff/user` returns the session's claims. */
interface Claim {
  readonly type: string;
  readonly value: string;
}

function toCurrentUser(claims: readonly Claim[]): CurrentUser {
  const claim = (type: string) => claims.find((c) => c.type === type)?.value;
  const id = claim('sub') ?? '';
  return { id, name: claim('name') ?? claim('preferred_username') ?? id };
}

/** Browser navigation, injectable so tests can observe redirects. */
export const BROWSER_LOCATION = new InjectionToken<
  Pick<Location, 'assign' | 'pathname' | 'search'>
>('BROWSER_LOCATION', { providedIn: 'root', factory: () => inject(DOCUMENT).location });

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly location = inject(BROWSER_LOCATION);
  private readonly user = signal<CurrentUser | null>(null);

  readonly currentUser = this.user.asReadonly();

  /** Resolves the session once; redirects to the BFF login when there is none. */
  async ensureSignedIn(): Promise<boolean> {
    if (this.user() !== null) {
      return true;
    }
    try {
      const claims = await firstValueFrom(this.http.get<readonly Claim[]>(BFF.user));
      this.user.set(toCurrentUser(claims));
      return true;
    } catch (error: unknown) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.login();
        return false;
      }
      throw error;
    }
  }

  login(): void {
    const returnUrl = this.location.pathname + this.location.search;
    this.location.assign(`${BFF.login}?returnUrl=${encodeURIComponent(returnUrl)}`);
  }

  logout(): void {
    this.location.assign(BFF.logout);
  }
}

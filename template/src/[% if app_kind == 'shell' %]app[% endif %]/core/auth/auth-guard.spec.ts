import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth } from './auth';
import { authGuard } from './auth-guard';

@Component({ template: '<p>chroniona</p>', changeDetection: ChangeDetectionStrategy.OnPush })
class ProtectedPage {}

describe('authGuard', () => {
  it.each([
    [true, '/protected'],
    [false, '/'],
  ])('signed in: %s -> ends at %s', async (signedIn, expectedUrl) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            canActivateChild: [authGuard],
            children: [{ path: 'protected', component: ProtectedPage }],
          },
        ]),
        { provide: Auth, useValue: { ensureSignedIn: () => Promise.resolve(signedIn) } },
      ],
    });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/protected');

    expect(TestBed.inject(Router).url).toBe(expectedUrl);
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { a11yViolations } from '../testing/a11y';
import { App } from './app';
import { signal } from '@angular/core';
import { Auth } from './core/auth/auth';
import { REMOTES } from './core/remotes/shell-context';

const auth = { currentUser: signal({ id: 'u1', name: 'Anna Nowak' }), logout: vi.fn() };

describe('App (shell layout)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: auth },
        {
          provide: REMOTES,
          useValue: [
            { name: 'orders', remoteEntry: 'x', routePath: 'orders', label: 'Zamówienia' },
          ],
        },
      ],
    }).compileComponents();
  });

  it('renders a navigation entry for every remote', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const link = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="nav-orders"]');
    expect(link?.textContent).toContain('Zamówienia');
    expect(link?.getAttribute('href')).toBe('/orders');
  });

  it('offers a skip link that moves focus to the main content (WCAG 2.4.1)', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[data-testid="skip-link"]')?.click();
    expect(document.activeElement).toBe(el.querySelector('main'));
  });

  it('shows the signed-in user and logs out through the BFF', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('[data-testid="current-user"]')?.textContent).toContain('Anna Nowak');
    el.querySelector<HTMLButtonElement>('[data-testid="logout"]')?.click();
    expect(auth.logout).toHaveBeenCalled();
  });

  it('has no accessibility violations', async () => {
    const fixture = TestBed.createComponent(App);
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

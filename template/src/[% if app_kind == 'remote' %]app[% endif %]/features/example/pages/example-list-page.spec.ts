import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { EXAMPLE_ITEMS_URL } from '../data-access/example-items';
import { ExampleListPage } from './example-list-page';

const item = (name: string) => ({
  id: name,
  name,
  status: 'new',
  createdAt: '2026-01-01T10:00:00Z',
  completedAt: null,
});

function render(): {
  fixture: ComponentFixture<ExampleListPage>;
  http: HttpTestingController;
  el: HTMLElement;
} {
  TestBed.configureTestingModule({
    imports: [ExampleListPage],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(ExampleListPage);
  const http = TestBed.inject(HttpTestingController);
  // Not whenStable(): a pending request keeps the app unstable until the test flushes it.
  TestBed.tick();
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('ExampleListPage', () => {
  it('lists items from the API and adds a new one through the form', async () => {
    const { fixture, http, el } = render();
    http.expectOne(EXAMPLE_ITEMS_URL).flush([item('Pierwszy')]);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="example-table"]')?.textContent).toContain('Pierwszy');

    const input = el.querySelector<HTMLInputElement>('[data-testid="new-item-name"]');
    if (input === null) {
      throw new Error('input not rendered');
    }
    input.value = 'Z testu';
    input.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('[data-testid="add-item"]')?.click();
    http.expectOne({ method: 'POST', url: EXAMPLE_ITEMS_URL }).flush(item('Z testu'));
    const reload = await vi.waitFor(() => {
      TestBed.tick();
      return http.expectOne(EXAMPLE_ITEMS_URL);
    });
    reload.flush([item('Z testu'), item('Pierwszy')]);
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="example-table"]')?.textContent).toContain('Z testu');
    expect(input.value).toBe('');
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('shows an accessible error when the list cannot be loaded', async () => {
    const { fixture, http, el } = render();
    http.expectOne(EXAMPLE_ITEMS_URL).flush(null, { status: 503, statusText: 'Unavailable' });
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="load-error"]')?.getAttribute('role')).toBe('alert');
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

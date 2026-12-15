import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { CurationPage } from './curation-page';

const O = 'https://example.com/ontology#';
const fact = (id: number) => ({
  id,
  chunk_id: 100,
  item: 'relation',
  reason: 'domain Product is not allowed for worksFor',
  status: 'open',
  entities: [['Czujnik X200', `${O}Product`]],
  relations: [['Czujnik X200', `${O}worksFor`, 'Acme Polska']],
});
const CANDIDATE = {
  id: 5,
  entity: { id: 2, name: 'Acme Polska', class_iri: `${O}Organization`, concept_iri: null },
  target: { id: 3, name: 'ACME Polska', class_iri: `${O}Organization`, concept_iri: null },
  score: 0.9,
  reason: 'similar names',
  status: 'open',
};
const FACTS_URL = '/api/curation/rejected-facts';
const CANDIDATES_URL = '/api/curation/merge-candidates';

async function render(): Promise<{
  fixture: ComponentFixture<CurationPage>;
  http: HttpTestingController;
  el: HTMLElement;
}> {
  TestBed.configureTestingModule({
    imports: [CurationPage],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(CurationPage);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick();
  http.expectOne((r) => r.url === FACTS_URL).flush([fact(1), fact(2)]);
  http.expectOne((r) => r.url === CANDIDATES_URL).flush([CANDIDATE]);
  await fixture.whenStable();
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

function click(el: HTMLElement, selector: string): void {
  el.querySelector<HTMLButtonElement>(selector)?.click();
}

describe('CurationPage', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('shows why an accept was refused (409) at the fact and keeps it in the queue', async () => {
    const { fixture, http, el } = await render();
    expect(await a11yViolations(fixture)).toEqual([]);

    click(el, '[data-testid="accept-fact"]');
    http
      .expectOne(`${FACTS_URL}/1/accept`)
      .flush(
        { status: 409, title: 'Conflict', detail: 'worksFor: domain Product not allowed' },
        { status: 409, statusText: 'Conflict' },
      );
    await vi.waitFor(() => {
      expect(el.querySelector('[data-testid="fact-error"]')?.textContent).toContain(
        'Operacja odrzucona: worksFor: domain Product not allowed',
      );
    });
    expect(el.querySelectorAll('[data-testid="rejected-fact"]')).toHaveLength(2);
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('merges a candidate, announces it and reloads the queue', async () => {
    const { fixture, http, el } = await render();
    click(el, '[data-testid="merge"]');
    http
      .expectOne(`${CANDIDATES_URL}/5/merge`)
      .flush({ moved_relation_ids: [1], removed_relation_ids: [] });
    const reload = await vi.waitFor(() => {
      TestBed.tick();
      return http.expectOne((r) => r.url === CANDIDATES_URL);
    });
    reload.flush([]);
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="curation-status"]')?.textContent).toContain(
      'Encje scalone.',
    );
    expect(el.querySelector('[data-testid="no-merge-candidates"]')).not.toBeNull();
  });

  it('dismisses a fact and clears its earlier error', async () => {
    const { fixture, http, el } = await render();
    click(el, '[data-testid="accept-fact"]');
    http.expectOne(`${FACTS_URL}/1/accept`).flush(null, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() => {
      expect(el.querySelector('[data-testid="fact-error"]')).not.toBeNull();
    });

    click(el, '[data-testid="dismiss-fact"]');
    http.expectOne(`${FACTS_URL}/1/dismiss`).flush(null, { status: 204, statusText: 'No Content' });
    const reload = await vi.waitFor(() => {
      TestBed.tick();
      return http.expectOne((r) => r.url === FACTS_URL);
    });
    reload.flush([fact(2)]);
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="fact-error"]')).toBeNull();
    expect(el.querySelectorAll('[data-testid="rejected-fact"]')).toHaveLength(1);
    expect(el.querySelector('[data-testid="curation-status"]')?.textContent).toContain(
      'Fakt odrzucony.',
    );
  });

  it('explains a missing curator scope', async () => {
    TestBed.configureTestingModule({
      imports: [CurationPage],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(CurationPage);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http
      .expectOne((r) => r.url === FACTS_URL)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    http
      .expectOne((r) => r.url === CANDIDATES_URL)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('[data-testid="facts-error"]')?.textContent).toContain(
      'Brak uprawnień',
    );
    expect(el.querySelector('[data-testid="candidates-error"]')?.getAttribute('role')).toBe(
      'alert',
    );
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

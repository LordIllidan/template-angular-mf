import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { GraphPage } from './graph-page';

const O = 'https://example.com/ontology#';
const anna = { id: 1, name: 'Anna Kowalska', class_iri: `${O}Person` };
const acme = { id: 2, name: 'Acme Polska', class_iri: `${O}Organization` };
const relation = (id: number, subject: number, object: number) => ({
  id,
  relation_iri: `${O}worksFor`,
  subject_id: subject,
  object_id: object,
  evidence_chunk_ids: [],
  valid_from: null,
  valid_to: null,
});
const SUBGRAPH = {
  seeds: [anna],
  entities: [anna, acme],
  relations: [relation(10, 1, 2)],
  evidence: [],
};
const ONTOLOGY = {
  classes: [{ iri: `${O}Person`, label_pl: 'Osoba' }],
  relations: [{ iri: `${O}worksFor`, label_pl: 'pracuje dla' }],
};

async function render(): Promise<{
  fixture: ComponentFixture<GraphPage>;
  http: HttpTestingController;
  el: HTMLElement;
}> {
  TestBed.configureTestingModule({
    imports: [GraphPage],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(GraphPage);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick();
  http.expectOne('/api/ontology').flush(ONTOLOGY);
  await fixture.whenStable();
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

function type(el: HTMLElement, testId: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`);
  if (input === null) {
    throw new Error(`${testId} not rendered`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('GraphPage', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('explores a neighbourhood, re-centres on an entity and finds paths', async () => {
    const { fixture, http, el } = await render();
    expect(await a11yViolations(fixture)).toEqual([]);

    type(el, 'entity-query', 'Anna');
    type(el, 'as-of', '2022-01-01');
    el.querySelector<HTMLButtonElement>('[data-testid="expand"]')?.click();
    const expand = http.expectOne('/api/graph/expand');
    expect(expand.request.body).toEqual(
      expect.objectContaining({ query: 'Anna', entity_ids: [], hops: 2, as_of: '2022-01-01' }),
    );
    expand.flush(SUBGRAPH);
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="seeds"]')?.textContent).toContain(
      'Anna Kowalska (Osoba)',
    );
    expect(el.querySelector('[data-testid="relation"]')?.textContent).toBe('pracuje dla');
    expect(await a11yViolations(fixture)).toEqual([]);

    const loader = TestbedHarnessEnvironment.loader(fixture);
    const [from, to] = await loader.getAllHarnesses(
      MatSelectHarness.with({ ancestor: '[data-testid="path-form"]' }),
    );
    await from?.clickOptions({ text: /Anna/ });
    await to?.clickOptions({ text: /Acme/ });
    el.querySelector<HTMLButtonElement>('[data-testid="find-paths"]')?.click();
    const paths = http.expectOne((r) => r.url === '/api/graph/paths');
    expect(paths.request.params.get('as_of')).toBe('2022-01-01');
    paths.flush([SUBGRAPH]);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="paths"] h3')?.textContent).toContain(
      'Ścieżka 1 (1 krok)',
    );

    el.querySelector<HTMLButtonElement>(
      '[data-testid="fact-list"] button.entity:last-of-type',
    )?.click();
    const recentre = http.expectOne('/api/graph/expand');
    expect(recentre.request.body).toEqual(expect.objectContaining({ query: '', entity_ids: [2] }));
    recentre.flush({ seeds: [acme], entities: [acme], relations: [], evidence: [] });
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="no-facts"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="path-form"]')).toBeNull();
  });

  it('does not send an empty query and shows errors and empty results', async () => {
    const { fixture, http, el } = await render();
    el.querySelector<HTMLButtonElement>('[data-testid="expand"]')?.click();
    http.expectNone('/api/graph/expand');

    type(el, 'entity-query', 'Nikt');
    el.querySelector<HTMLButtonElement>('[data-testid="expand"]')?.click();
    http
      .expectOne('/api/graph/expand')
      .flush({ seeds: [], entities: [], relations: [], evidence: [] });
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="seeds"]')?.textContent).toContain('Nie znaleziono');

    el.querySelector<HTMLButtonElement>('[data-testid="expand"]')?.click();
    http.expectOne('/api/graph/expand').flush(null, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="graph-error"]')?.textContent).toContain(
      'Brak uprawnień',
    );
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

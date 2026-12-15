import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EXPAND_LIMIT, KbGraph } from './kb-graph';

const O = 'https://example.com/ontology#';
const anna = { id: 1, name: 'Anna Kowalska', class_iri: `${O}Person` };
const acme = { id: 2, name: 'Acme Polska', class_iri: `${O}Organization` };
const SUBGRAPH = {
  seeds: [anna],
  entities: [anna, acme],
  relations: [
    {
      id: 10,
      relation_iri: `${O}worksFor`,
      subject_id: 1,
      object_id: 2,
      evidence_chunk_ids: [100],
      valid_from: '2021-03-01',
      valid_to: null,
    },
  ],
  evidence: [
    {
      chunk_id: 100,
      document_uri: 'file:///umowa.md',
      title: 'Umowa',
      heading: 'Strony',
      content: 'Anna pracuje w Acme.',
      score: 1,
      channels: [],
    },
  ],
};
const ONTOLOGY = {
  classes: [{ iri: `${O}Person`, label_pl: 'Osoba' }],
  relations: [{ iri: `${O}worksFor`, label_pl: 'pracuje dla' }],
};

async function setup(): Promise<{ service: KbGraph; http: HttpTestingController }> {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const service = TestBed.inject(KbGraph);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick();
  http.expectOne('/api/ontology').flush(ONTOLOGY);
  await TestBed.inject(ApplicationRef).whenStable();
  return { service, http };
}

describe('KbGraph', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('expands a neighbourhood and labels facts with the ontology', async () => {
    const { service, http } = await setup();
    const done = service.expand({ query: ' Anna ', entityIds: [], hops: 2, asOf: '2022-01-01' });
    const request = http.expectOne({ method: 'POST', url: '/api/graph/expand' });
    expect(request.request.body).toEqual({
      query: 'Anna',
      entity_ids: [],
      hops: 2,
      relations: [],
      limit: EXPAND_LIMIT,
      as_of: '2022-01-01',
    });
    expect(service.loading()).toBe(true);
    request.flush(SUBGRAPH);
    await done;

    expect(service.loaded()).toBe(true);
    expect(service.seeds().map((e) => e.name)).toEqual(['Anna Kowalska']);
    expect(service.entities().map((e) => e.id)).toEqual([1, 2]);
    expect(service.facts()).toEqual([
      expect.objectContaining({
        relation: 'pracuje dla',
        validity: 'od 2021-03-01',
        evidence: [expect.objectContaining({ chunkId: 100 })],
      }),
    ]);
    expect(service.classLabel(`${O}Person`)).toBe('Osoba');
    expect(service.classLabel(`${O}Product`)).toBe('Product');
  });

  it('finds paths as of the date of the current neighbourhood', async () => {
    const { service, http } = await setup();
    const expanded = service.expand({ query: '', entityIds: [1], hops: 1, asOf: '2020-05-05' });
    http.expectOne('/api/graph/expand').flush(SUBGRAPH);
    await expanded;

    const done = service.findPaths({ fromId: 1, toId: 2, maxHops: 3 });
    const request = http.expectOne((r) => r.url === '/api/graph/paths');
    expect(request.request.params.toString()).toBe('from=1&to=2&max_hops=3&as_of=2020-05-05');
    request.flush([SUBGRAPH]);
    await done;

    expect(service.paths()?.map((path) => path.map((fact) => fact.id))).toEqual([[10]]);
    expect(service.pathsLoading()).toBe(false);
  });

  it('reports errors of expand and paths', async () => {
    const { service, http } = await setup();
    const expanded = service.expand({ query: 'x', entityIds: [], hops: 2, asOf: null });
    http
      .expectOne('/api/graph/expand')
      .flush(
        { detail: 'x' },
        { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '3' } },
      );
    await expanded;
    expect(service.error()?.message).toContain('za 3 s');
    expect(service.loaded()).toBe(false);

    const paths = service.findPaths({ fromId: 1, toId: 2, maxHops: 2 });
    const request = http.expectOne((r) => r.url === '/api/graph/paths');
    expect(request.request.params.has('as_of')).toBe(false);
    request.flush(null, { status: 500, statusText: 'Error' });
    await paths;
    expect(service.pathsError()?.status).toBe(500);
    expect(service.paths()).toBeNull();
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KbCuration } from './kb-curation';

const O = 'https://example.com/ontology#';
const FACT = {
  id: 1,
  chunk_id: 100,
  item: 'relation',
  reason: 'domain Product is not allowed for worksFor',
  status: 'open',
  entities: [['Czujnik X200', `${O}Product`]],
  relations: [['Czujnik X200', `${O}worksFor`, 'Acme Polska']],
};
const CANDIDATE = {
  id: 5,
  entity: { id: 2, name: 'Acme Polska', class_iri: `${O}Organization`, concept_iri: null },
  target: {
    id: 3,
    name: 'ACME Polska Sp. z o.o.',
    class_iri: `${O}Organization`,
    concept_iri: null,
  },
  score: 0.93,
  reason: 'similar names',
  status: 'open',
};

const FACTS_URL = '/api/curation/rejected-facts';
const CANDIDATES_URL = '/api/curation/merge-candidates';

async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

async function setup(): Promise<{ service: KbCuration; http: HttpTestingController }> {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const service = TestBed.inject(KbCuration);
  const http = TestBed.inject(HttpTestingController);
  TestBed.tick();
  const facts = http.expectOne((r) => r.url === FACTS_URL);
  expect(facts.request.params.get('status')).toBe('open');
  facts.flush([FACT]);
  http.expectOne((r) => r.url === CANDIDATES_URL).flush([CANDIDATE]);
  await settle();
  return { service, http };
}

describe('KbCuration', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('loads the open queue with readable entities and relations', async () => {
    const { service } = await setup();
    expect(service.facts()).toEqual([
      {
        id: 1,
        chunkId: 100,
        item: 'relation',
        reason: 'domain Product is not allowed for worksFor',
        entities: ['Czujnik X200 (Product)'],
        relations: ['Czujnik X200 – worksFor – Acme Polska'],
      },
    ]);
    expect(service.candidates()[0]).toEqual({
      id: 5,
      entity: { id: 2, name: 'Acme Polska', className: 'Organization' },
      target: { id: 3, name: 'ACME Polska Sp. z o.o.', className: 'Organization' },
      score: 0.93,
      reason: 'similar names',
    });
    expect(service.factsError()).toBeNull();
  });

  it('returns the 409 reason of a rejected accept and keeps the list', async () => {
    const { service, http } = await setup();
    const result = service.decide('accept', 1);
    http
      .expectOne({ method: 'POST', url: `${FACTS_URL}/1/accept` })
      .flush(
        { status: 409, title: 'Conflict', detail: 'worksFor: domain Product not allowed' },
        { status: 409, statusText: 'Conflict' },
      );

    const outcome = await result;
    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? '' : outcome.error.message).toContain('worksFor: domain Product');
    TestBed.tick();
    http.expectNone((r) => r.url === FACTS_URL);
  });

  it.each([
    ['dismiss', `${FACTS_URL}/1/dismiss`, FACTS_URL, 'Fakt odrzucony.'],
    ['merge', `${CANDIDATES_URL}/5/merge`, CANDIDATES_URL, 'Encje scalone.'],
    ['reject', `${CANDIDATES_URL}/5/reject`, CANDIDATES_URL, 'Kandydat do scalenia odrzucony.'],
  ] as const)('%s succeeds and reloads its list', async (decision, url, list, message) => {
    const { service, http } = await setup();
    const result = service.decide(decision, decision === 'dismiss' ? 1 : 5);
    http.expectOne({ method: 'POST', url }).flush(null, { status: 204, statusText: 'No Content' });

    expect(await result).toEqual({ ok: true, message });
    TestBed.tick();
    http.expectOne((r) => r.url === list).flush([]);
    await settle();
  });

  it('reports a queue that cannot be loaded (e.g. missing kb.curate scope)', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(KbCuration);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http
      .expectOne((r) => r.url === FACTS_URL)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    http
      .expectOne((r) => r.url === CANDIDATES_URL)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    await settle();

    expect(service.factsError()?.status).toBe(403);
    expect(service.candidatesError()?.message).toContain('Brak uprawnień');
    expect(service.facts()).toEqual([]);
  });
});

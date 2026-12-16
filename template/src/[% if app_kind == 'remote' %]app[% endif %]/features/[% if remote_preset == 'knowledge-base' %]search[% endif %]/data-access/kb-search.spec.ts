import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { KB_API_BASE } from '../../../core/kb-api/kb-api';
import { KbSearch, SEARCH_K } from './kb-search';

const HIT = {
  chunk_id: 1,
  document_uri: 'file:///docs/acme.md',
  title: 'Acme Polska',
  heading: 'Zatrudnienie',
  content: 'Anna Kowalska pracuje dla Acme Polska.',
  score: 0.03,
  channels: ['fts'],
};

function setup(): { service: KbSearch; http: HttpTestingController } {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: KB_API_BASE, useValue: '/api/kb' },
    ],
  });
  return { service: TestBed.inject(KbSearch), http: TestBed.inject(HttpTestingController) };
}

describe('KbSearch', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('searches and asks in parallel under the configured base path', async () => {
    const { service, http } = setup();
    const done = service.ask('  Gdzie pracuje Anna?  ', 'local');

    const search = http.expectOne({ method: 'POST', url: '/api/kb/search' });
    expect(search.request.body).toEqual({ query: 'Gdzie pracuje Anna?', k: SEARCH_K });
    const answer = http.expectOne({ method: 'POST', url: '/api/kb/answer' });
    expect(answer.request.body).toEqual({ question: 'Gdzie pracuje Anna?', mode: 'local' });
    expect(service.searching()).toBe(true);
    expect(service.answering()).toBe(true);

    search.flush([HIT]);
    answer.flush({ answer: 'W Acme Polska [1].', grounded: true, citations: [HIT] });

    expect(await done).toBe(true);
    expect(service.query()).toBe('Gdzie pracuje Anna?');
    expect(service.hits().map((hit) => hit.chunkId)).toEqual([1]);
    expect(service.answer()).toEqual({
      text: 'W Acme Polska [1].',
      grounded: true,
      citations: [expect.objectContaining({ chunkId: 1, title: 'Acme Polska' })],
    });
    expect(service.searching()).toBe(false);
    expect(service.answering()).toBe(false);
  });

  it('reports errors of each call separately', async () => {
    const { service, http } = setup();
    const done = service.ask('Anna', 'auto');
    http
      .expectOne('/api/kb/search')
      .flush(
        { status: 429, detail: 'slow down' },
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '5' } },
      );
    http.expectOne('/api/kb/answer').flush(null, { status: 503, statusText: 'Unavailable' });
    await done;

    expect(service.hits()).toEqual([]);
    expect(service.searchError()?.message).toContain('za 5 s');
    expect(service.answerError()?.status).toBe(503);
    expect(service.answer()).toBeNull();
  });

  it('keeps only the latest query results', async () => {
    const { service, http } = setup();
    const first = service.ask('pierwsze', 'auto');
    const oldSearch = http.expectOne('/api/kb/search');
    const oldAnswer = http.expectOne('/api/kb/answer');
    const second = service.ask('drugie', 'auto');
    const latestSearch = http.expectOne('/api/kb/search');
    const latestAnswer = http.expectOne('/api/kb/answer');

    latestSearch.flush([{ ...HIT, chunk_id: 2 }]);
    latestAnswer.flush({ answer: 'nowa', grounded: true, citations: [] });
    await second;
    oldSearch.flush([HIT]);
    oldAnswer.flush(null, { status: 500, statusText: 'Error' });
    await first;

    expect(service.hits().map((hit) => hit.chunkId)).toEqual([2]);
    expect(service.answer()?.text).toBe('nowa');
    expect(service.answerError()).toBeNull();
  });

  it('does not send a blank query', async () => {
    const { service } = setup();
    expect(await service.ask('   ', 'auto')).toBe(false);
    expect(service.query()).toBe('');
  });
});

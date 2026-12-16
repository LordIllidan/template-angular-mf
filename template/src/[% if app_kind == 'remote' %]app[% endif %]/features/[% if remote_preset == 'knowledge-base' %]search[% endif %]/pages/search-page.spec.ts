import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { SearchPage } from './search-page';

const hit = (chunkId: number, title: string) => ({
  chunk_id: chunkId,
  document_uri: `file:///docs/${String(chunkId)}.md`,
  title,
  heading: 'Zatrudnienie',
  content: 'Anna Kowalska pracuje dla Acme Polska.',
  score: 0.03,
  channels: ['fts'],
});

function render(): {
  fixture: ComponentFixture<SearchPage>;
  http: HttpTestingController;
  el: HTMLElement;
} {
  TestBed.configureTestingModule({
    imports: [SearchPage],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(SearchPage);
  return {
    fixture,
    http: TestBed.inject(HttpTestingController),
    el: fixture.nativeElement as HTMLElement,
  };
}

async function search(fixture: ComponentFixture<SearchPage>, text: string): Promise<void> {
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const input = el.querySelector<HTMLInputElement>('[data-testid="query"]');
  if (input === null) {
    throw new Error('query input not rendered');
  }
  input.value = text;
  input.dispatchEvent(new Event('input'));
  el.querySelector<HTMLButtonElement>('[data-testid="search"]')?.click();
}

describe('SearchPage', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('shows the answer, the hits and moves focus from a citation to its hit', async () => {
    const { fixture, http, el } = render();
    expect(await a11yViolations(fixture)).toEqual([]);
    await search(fixture, 'Gdzie pracuje Anna?');

    const ask = http.expectOne('/api/answer');
    expect(ask.request.body).toEqual({ question: 'Gdzie pracuje Anna?', mode: 'auto' });
    TestBed.tick();
    expect(el.querySelector('[data-testid="busy"]')).not.toBeNull();
    http.expectOne('/api/search').flush([hit(1, 'Umowa'), hit(2, 'Aneks')]);
    ask.flush({ answer: 'W Acme Polska.', grounded: true, citations: [hit(2, 'Aneks')] });
    await vi.waitFor(() => {
      TestBed.tick();
      expect(el.querySelector('[data-testid="citation-2"]')).not.toBeNull();
    });

    expect(el.querySelector('[data-testid="answer-text"]')?.textContent).toContain('Acme');
    expect(el.querySelectorAll('[data-testid="hit"]')).toHaveLength(2);
    expect(el.querySelector('[data-testid="hit"] mark')?.textContent).toBe('Anna');

    el.querySelector<HTMLButtonElement>('[data-testid="citation-2"]')?.click();
    await fixture.whenStable();
    const target = el.querySelector('#hit-2');
    expect(target?.classList.contains('selected')).toBe(true);
    expect(el.ownerDocument.activeElement).toBe(target);
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('shows API errors as alerts', async () => {
    const { fixture, http, el } = render();
    await search(fixture, 'Anna');
    http
      .expectOne('/api/search')
      .flush(null, { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '7' } });
    http.expectOne('/api/answer').flush(null, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="search-error"]')?.textContent).toContain('za 7 s');
    expect(el.querySelector('[data-testid="answer-error"]')?.getAttribute('role')).toBe('alert');
    expect(el.querySelector('[data-testid="answer-error"]')?.textContent).toContain(
      'Brak uprawnień',
    );
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

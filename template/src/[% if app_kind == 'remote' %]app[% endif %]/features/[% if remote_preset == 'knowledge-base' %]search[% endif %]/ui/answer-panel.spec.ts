import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import type { Answer } from '../model/search';
import { AnswerPanel } from './answer-panel';

const citation = (chunkId: number, title: string) => ({
  chunkId,
  documentUri: `file:///docs/${String(chunkId)}.md`,
  title,
  heading: 'Zatrudnienie',
  content: `Treść fragmentu ${String(chunkId)}.`,
  score: 0.1,
  channels: ['fts'],
});

function render(answer: Answer, hitIds: number[] = []) {
  const fixture = TestBed.createComponent(AnswerPanel);
  fixture.componentRef.setInput('answer', answer);
  fixture.componentRef.setInput('hitIds', hitIds);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('AnswerPanel', () => {
  it('links citations to hits in the list and quotes the others', async () => {
    const { fixture, el } = render(
      {
        text: 'Anna pracuje dla Acme Polska [1].',
        grounded: true,
        citations: [citation(1, 'Umowa'), citation(9, 'Aneks')],
      },
      [1, 2],
    );
    const shown: number[] = [];
    fixture.componentInstance.showHit.subscribe((id) => shown.push(id));
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="answer-text"]')?.textContent).toContain('Acme Polska');
    expect(el.querySelector('[data-testid="answer-grounding"]')?.textContent).toContain(
      'oparta na cytowanych źródłach',
    );
    el.querySelector<HTMLButtonElement>('[data-testid="citation-1"]')?.click();
    expect(shown).toEqual([1]);
    expect(el.querySelector('[data-testid="citation-9"]')).toBeNull();
    expect(el.querySelector('blockquote')?.textContent).toContain('Treść fragmentu 9.');
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('warns when the answer is not grounded', async () => {
    const { fixture, el } = render({ text: 'Nie wiem.', grounded: false, citations: [] });
    await fixture.whenStable();

    const grounding = el.querySelector('[data-testid="answer-grounding"]');
    expect(grounding?.textContent).toContain('nie potwierdza');
    expect(grounding?.classList.contains('ungrounded')).toBe(true);
    expect(el.querySelector('[data-testid="citations"]')).toBeNull();
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

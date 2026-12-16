import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import type { MergeCandidate } from '../model/curation';
import { MergeCandidateList } from './merge-candidate-list';

const CANDIDATE: MergeCandidate = {
  id: 5,
  entity: { id: 2, name: 'Acme Polska', className: 'Organization' },
  target: { id: 3, name: 'ACME Polska Sp. z o.o.', className: 'Organization' },
  score: 0.934,
  reason: 'similar names',
};

function render(candidates: readonly MergeCandidate[], errors = new Map<number, string>()) {
  const fixture = TestBed.createComponent(MergeCandidateList);
  fixture.componentRef.setInput('candidates', candidates);
  fixture.componentRef.setInput('errors', errors);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('MergeCandidateList', () => {
  it('shows both entities with the score and emits decisions', async () => {
    const { fixture, el } = render([CANDIDATE], new Map([[5, 'Nie znaleziono']]));
    const decisions: string[] = [];
    fixture.componentInstance.merge.subscribe((id) => decisions.push(`merge ${String(id)}`));
    fixture.componentInstance.reject.subscribe((id) => decisions.push(`reject ${String(id)}`));
    await fixture.whenStable();

    const title = el.querySelector('h3')?.textContent.replace(/\s+/g, ' ').trim();
    expect(title).toBe('Acme Polska (Organization) → ACME Polska Sp. z o.o. (Organization)');
    expect(el.textContent).toContain('Podobieństwo 93%');
    expect(el.querySelector('[data-testid="candidate-error"]')?.textContent).toBe('Nie znaleziono');
    el.querySelector<HTMLButtonElement>('[data-testid="merge"]')?.click();
    el.querySelector<HTMLButtonElement>('[data-testid="reject-merge"]')?.click();
    expect(decisions).toEqual(['merge 5', 'reject 5']);
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('says when there are no candidates', async () => {
    const { fixture, el } = render([]);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="no-merge-candidates"]')).not.toBeNull();
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

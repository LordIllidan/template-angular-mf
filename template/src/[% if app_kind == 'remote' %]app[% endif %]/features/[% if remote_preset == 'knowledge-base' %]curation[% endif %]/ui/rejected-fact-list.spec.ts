import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import type { RejectedFact } from '../model/curation';
import { RejectedFactList } from './rejected-fact-list';

const FACT: RejectedFact = {
  id: 1,
  chunkId: 100,
  item: 'relation',
  reason: 'domain Product is not allowed',
  entities: ['Czujnik X200 (Product)'],
  relations: ['Czujnik X200 – worksFor – Acme Polska'],
};

function render(facts: readonly RejectedFact[], errors = new Map<number, string>()) {
  const fixture = TestBed.createComponent(RejectedFactList);
  fixture.componentRef.setInput('facts', facts);
  fixture.componentRef.setInput('errors', errors);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('RejectedFactList', () => {
  it('shows the fact with its reason and the decision error; emits decisions', async () => {
    const { fixture, el } = render([FACT], new Map([[1, 'Operacja odrzucona: still invalid']]));
    const decisions: string[] = [];
    fixture.componentInstance.accept.subscribe((id) => decisions.push(`accept ${String(id)}`));
    fixture.componentInstance.dismiss.subscribe((id) => decisions.push(`dismiss ${String(id)}`));
    await fixture.whenStable();

    expect(el.querySelector('h3')?.textContent).toBe('Czujnik X200 – worksFor – Acme Polska');
    expect(el.textContent).toContain('Powód odrzucenia: domain Product is not allowed');
    expect(el.querySelector('[data-testid="fact-error"]')?.textContent).toContain('still invalid');
    el.querySelector<HTMLButtonElement>('[data-testid="accept-fact"]')?.click();
    el.querySelector<HTMLButtonElement>('[data-testid="dismiss-fact"]')?.click();
    expect(decisions).toEqual(['accept 1', 'dismiss 1']);
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('disables decisions while one is in flight', async () => {
    const { fixture, el } = render([FACT]);
    fixture.componentRef.setInput('busy', 1);
    await fixture.whenStable();
    expect(el.querySelector<HTMLButtonElement>('[data-testid="accept-fact"]')?.disabled).toBe(true);
    expect(el.querySelector('[data-testid="rejected-fact"]')?.getAttribute('aria-busy')).toBe(
      'true',
    );
  });

  it('says when the queue is empty', async () => {
    const { fixture, el } = render([]);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="no-rejected-facts"]')).not.toBeNull();
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

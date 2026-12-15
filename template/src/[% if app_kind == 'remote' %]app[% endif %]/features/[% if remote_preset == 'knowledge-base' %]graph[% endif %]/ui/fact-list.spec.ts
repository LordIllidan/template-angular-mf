import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import type { Entity, Fact } from '../model/graph';
import { FactList } from './fact-list';

const anna = { id: 1, name: 'Anna Kowalska', classIri: 'https://x/o#Person' };
const acme = { id: 2, name: 'Acme Polska', classIri: 'https://x/o#Organization' };
const FACT: Fact = {
  id: 10,
  subject: anna,
  relation: 'pracuje dla',
  object: acme,
  validity: 'od 2021-03-01',
  evidence: [{ chunkId: 100, title: 'Umowa', heading: 'Strony', content: 'Anna pracuje w Acme.' }],
};

function render(facts: readonly Fact[]) {
  const fixture = TestBed.createComponent(FactList);
  fixture.componentRef.setInput('facts', facts);
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('FactList', () => {
  it('reads each fact as a sentence with validity and evidence; entities can be explored', async () => {
    const { fixture, el } = render([FACT]);
    const explored: Entity[] = [];
    fixture.componentInstance.explore.subscribe((entity) => explored.push(entity));
    await fixture.whenStable();

    const fact = el.querySelector('[data-testid="fact"]');
    expect(fact?.querySelector('.triple')?.textContent.replace(/\s+/g, ' ').trim()).toBe(
      'Anna Kowalska pracuje dla Acme Polska',
    );
    expect(fact?.querySelector('[data-testid="validity"]')?.textContent).toContain('od 2021-03-01');
    expect(fact?.querySelector('[data-testid="evidence"]')?.textContent).toContain('Umowa: Strony');
    el.querySelectorAll<HTMLButtonElement>('button')[1]?.click();
    expect(explored).toEqual([acme]);
    expect(await a11yViolations(fixture)).toEqual([]);
  });

  it('says when there are no facts', async () => {
    const { fixture, el } = render([]);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="no-facts"]')).not.toBeNull();
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

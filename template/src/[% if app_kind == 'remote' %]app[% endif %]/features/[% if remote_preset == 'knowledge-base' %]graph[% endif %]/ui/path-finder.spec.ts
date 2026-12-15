import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { a11yViolations } from '../../../../testing/a11y';
import type { PathQuery } from '../model/graph';
import { PathFinder } from './path-finder';

const ENTITIES = [
  { id: 1, name: 'Anna Kowalska', classIri: 'https://x/o#Person' },
  { id: 2, name: 'Acme Polska', classIri: 'https://x/o#Organization' },
];

describe('PathFinder', () => {
  it('emits the chosen ends and hop limit; the same entity twice is not allowed', async () => {
    const fixture = TestBed.createComponent(PathFinder);
    fixture.componentRef.setInput('entities', ENTITIES);
    fixture.componentRef.setInput('classLabel', (iri: string) =>
      iri.endsWith('Person') ? 'Osoba' : 'Organizacja',
    );
    const found: PathQuery[] = [];
    fixture.componentInstance.find.subscribe((query) => found.push(query));
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const [from, to, hops] = await loader.getAllHarnesses(MatSelectHarness);
    const button = await loader.getHarness(MatButtonHarness.with({ text: 'Znajdź ścieżki' }));

    await from?.clickOptions({ text: 'Anna Kowalska (Osoba)' });
    await to?.clickOptions({ text: 'Anna Kowalska (Osoba)' });
    expect(await button.isDisabled()).toBe(true);

    await to?.clickOptions({ text: 'Acme Polska (Organizacja)' });
    await hops?.clickOptions({ text: '2' });
    await button.click();

    expect(found).toEqual([{ fromId: 1, toId: 2, maxHops: 2 }]);
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

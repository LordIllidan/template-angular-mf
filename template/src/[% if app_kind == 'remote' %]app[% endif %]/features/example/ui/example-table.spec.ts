import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { ExampleTable } from './example-table';

describe('ExampleTable', () => {
  it('renders one row per item', async () => {
    TestBed.configureTestingModule({ imports: [ExampleTable] });
    const fixture = TestBed.createComponent(ExampleTable);
    fixture.componentRef.setInput('items', [
      { id: '1', name: 'Pierwszy', status: 'new' },
      { id: '2', name: 'Drugi', status: 'done' },
    ]);
    await fixture.whenStable();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('tr[mat-row]');
    expect(rows).toHaveLength(2);
    expect(rows[1]?.textContent).toContain('Drugi');
    expect(rows[1]?.textContent).toContain('Zrobione');
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../../testing/a11y';
import { GraphQueryForm } from './graph-query-form';

describe('GraphQueryForm', () => {
  it('binds the query and date both ways and emits on submit', async () => {
    const fixture = TestBed.createComponent(GraphQueryForm);
    const form = fixture.componentInstance;
    form.query.set('Acme');
    let submitted = 0;
    form.requested.subscribe(() => submitted++);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector<HTMLInputElement>('[data-testid="entity-query"]')?.value).toBe('Acme');
    const date = el.querySelector<HTMLInputElement>('[data-testid="as-of"]');
    if (date === null) {
      throw new Error('date input not rendered');
    }
    date.value = '2022-01-31';
    date.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('[data-testid="expand"]')?.click();
    await fixture.whenStable();

    expect(form.asOf()).toBe('2022-01-31');
    expect(form.hops()).toBe(2);
    expect(submitted).toBe(1);
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

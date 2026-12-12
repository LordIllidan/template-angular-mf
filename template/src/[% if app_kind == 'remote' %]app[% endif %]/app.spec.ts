import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { a11yViolations } from '../testing/a11y';
import { App } from './app';

describe('App (standalone harness)', () => {
  it('marks the standalone mode', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="standalone-badge"]')).not.toBeNull();
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

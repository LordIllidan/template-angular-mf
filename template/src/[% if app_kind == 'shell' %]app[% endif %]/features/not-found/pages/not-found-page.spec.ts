import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { a11yViolations } from '../../../../testing/a11y';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  it('links back to the start page', async () => {
    TestBed.configureTestingModule({ imports: [NotFoundPage], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NotFoundPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Nie znaleziono');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

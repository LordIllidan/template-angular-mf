import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { a11yViolations } from '../../../testing/a11y';
import { SectionLayout } from './section-layout';

@Component({ template: '<h1>Pierwsza</h1>' })
class FirstPage {}

@Component({ template: '<h1>Druga</h1>' })
class SecondPage {}

describe('SectionLayout', () => {
  it('renders a tab per section and marks the active one', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'pierwsza', component: FirstPage },
          { path: 'druga', component: SecondPage },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(SectionLayout);
    fixture.componentRef.setInput('sections', [
      { path: 'pierwsza', label: 'Pierwsza', testId: 'nav-first' },
      { path: 'druga', label: 'Druga', testId: 'nav-second' },
    ]);
    await TestBed.inject(Router).navigateByUrl('/druga');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    const tabs = [...el.querySelectorAll('a')];
    expect(tabs.map((a) => a.textContent.trim())).toEqual(['Pierwsza', 'Druga']);
    expect(el.querySelector('[data-testid="nav-second"]')?.getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

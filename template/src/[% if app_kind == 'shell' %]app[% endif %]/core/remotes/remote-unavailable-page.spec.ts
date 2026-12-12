import { TestBed } from '@angular/core/testing';
import { a11yViolations } from '../../../testing/a11y';
import { RemoteUnavailablePage } from './remote-unavailable-page';

describe('RemoteUnavailablePage', () => {
  it('names the unavailable remote and offers a reload', async () => {
    TestBed.configureTestingModule({ imports: [RemoteUnavailablePage] });
    const fixture = TestBed.createComponent(RemoteUnavailablePage);
    fixture.componentRef.setInput('remote', {
      name: 'a',
      remoteEntry: 'http://x/remoteEntry.json',
      routePath: 'a',
      label: 'Moduł A',
    });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Moduł A');
    expect(el.querySelector('button')?.textContent).toContain('Odśwież');
    expect(await a11yViolations(fixture)).toEqual([]);
  });
});

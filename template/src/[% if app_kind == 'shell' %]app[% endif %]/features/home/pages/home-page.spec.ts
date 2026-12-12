import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { REMOTES } from '../../../core/remotes/shell-context';
import { a11yViolations } from '../../../../testing/a11y';
import { HomePage } from './home-page';

const REMOTE_A = { name: 'a', remoteEntry: 'x', routePath: 'a', label: 'Moduł A' };

async function render(remotes: unknown[]): Promise<ComponentFixture<HomePage>> {
  TestBed.configureTestingModule({
    imports: [HomePage],
    providers: [provideRouter([]), { provide: REMOTES, useValue: remotes }],
  });
  const fixture = TestBed.createComponent(HomePage);
  await fixture.whenStable();
  return fixture;
}

const elementOf = (fixture: ComponentFixture<HomePage>) => fixture.nativeElement as HTMLElement;

describe('HomePage', () => {
  it('shows a tile per remote', async () => {
    const el = elementOf(await render([REMOTE_A]));
    expect(el.querySelector('a.tile')?.textContent).toContain('Moduł A');
  });

  it('explains what to do when no remotes are registered', async () => {
    const el = elementOf(await render([]));
    expect(el.querySelector('[data-testid="no-remotes"]')).not.toBeNull();
  });

  it.each([
    ['with remotes', [REMOTE_A]],
    ['empty', []],
  ])('has no accessibility violations (%s)', async (_state, remotes) => {
    expect(await a11yViolations(await render(remotes))).toEqual([]);
  });
});

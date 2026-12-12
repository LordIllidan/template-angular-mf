import type { Routes } from '@angular/router';
import { loadRemoteRoutes, remoteRoutes, REMOTE_ROUTES_EXPOSE } from './remote-routes';
import { RemoteUnavailablePage } from './remote-unavailable-page';
import type { RemoteDefinition } from './remotes-config';

const REMOTE: RemoteDefinition = {
  name: 'orders',
  remoteEntry: 'http://x/remoteEntry.json',
  routePath: 'orders',
  label: 'Orders',
};

describe('loadRemoteRoutes', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('returns the routes exported by the remote', async () => {
    const routes: Routes = [{ path: '' }];
    const load = vi.fn().mockResolvedValue({ routes });
    await expect(loadRemoteRoutes(REMOTE, load)).resolves.toBe(routes);
    expect(load).toHaveBeenCalledWith('orders', REMOTE_ROUTES_EXPOSE);
  });

  it('falls back when the remote cannot be loaded', async () => {
    const result = await loadRemoteRoutes(REMOTE, () => Promise.reject(new Error('offline')));
    expect(result[0]?.component).toBe(RemoteUnavailablePage);
    expect(result[0]?.data).toEqual({ remote: REMOTE });
  });

  it('falls back when the remote violates the contract', async () => {
    const result = await loadRemoteRoutes(REMOTE, () => Promise.resolve({ default: [] }));
    expect(result[0]?.component).toBe(RemoteUnavailablePage);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('violates the contract'));
  });
});

describe('remoteRoutes', () => {
  it('mounts each remote under its routePath', () => {
    const routes = remoteRoutes([REMOTE], () => Promise.resolve({ routes: [] }));
    expect(routes.map((r) => r.path)).toEqual(['orders']);
    expect(routes[0]?.title).toBe('Orders');
  });
});

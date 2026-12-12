import {
  applyOverrides,
  isAllowedOverrideUrl,
  loadRemotesConfig,
  OVERRIDES_STORAGE_KEY,
  parseOverrideParam,
  parseRemotes,
  toFederationManifest,
  type LoadRemotesConfigDeps,
  type RemoteDefinition,
} from './remotes-config';

const ORDERS: RemoteDefinition = {
  name: 'orders',
  remoteEntry: 'https://dev.example.com/orders/remoteEntry.json',
  routePath: 'orders',
  label: 'Orders',
};

function memoryStorage(initial: Record<string, string> = {}): LoadRemotesConfigDeps['storage'] & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- test double
      delete data[key];
    },
  };
}

function deps(overrides: Partial<LoadRemotesConfigDeps> = {}): LoadRemotesConfigDeps {
  return {
    fetchFn: () =>
      Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve([ORDERS]) }),
    search: '',
    storage: memoryStorage(),
    ...overrides,
  };
}

describe('parseRemotes', () => {
  it('accepts a valid list and strips leading slashes from routePath', () => {
    expect(parseRemotes([{ ...ORDERS, routePath: '/orders', icon: 'list' }])).toEqual([
      { ...ORDERS, icon: 'list' },
    ]);
  });

  it('rejects non-array payloads', () => {
    expect(() => parseRemotes({})).toThrow(/JSON array/);
  });

  it('rejects entries with missing fields', () => {
    expect(() => parseRemotes([{ name: 'x' }])).toThrow(/remoteEntry must be a non-empty string/);
  });

  it('rejects duplicate names', () => {
    expect(() => parseRemotes([ORDERS, ORDERS])).toThrow(/duplicate remote name "orders"/);
  });
});

describe('parseOverrideParam', () => {
  it('returns null without the parameter', () => {
    expect(parseOverrideParam('?x=1')).toBeNull();
  });

  it('parses name@url pairs and skips malformed ones', () => {
    expect(
      parseOverrideParam('?remotes=orders@http://localhost:4201/remoteEntry.json,broken,@x'),
    ).toEqual({ orders: 'http://localhost:4201/remoteEntry.json' });
  });

  it('recognises reset', () => {
    expect(parseOverrideParam('?remotes=reset')).toBe('reset');
  });
});

describe('applyOverrides / toFederationManifest', () => {
  it('replaces only known remotes', () => {
    const result = applyOverrides([ORDERS], { orders: 'http://localhost:1/re.json', other: 'x' });
    expect(toFederationManifest(result)).toEqual({ orders: 'http://localhost:1/re.json' });
  });
});

describe('isAllowedOverrideUrl', () => {
  it.each([
    ['http://localhost:4201/remoteEntry.json', true],
    ['https://127.0.0.1:9/remoteEntry.json', true],
    ['http://[::1]:4201/remoteEntry.json', true],
    ['https://evil.example.com/remoteEntry.json', false],
    ['http://localhost.evil.com/remoteEntry.json', false],
    ['javascript:alert(1)', false],
    ['not a url', false],
  ])('%s -> %s', (url, expected) => {
    expect(isAllowedOverrideUrl(url)).toBe(expected);
  });
});

describe('loadRemotesConfig', () => {
  it('fails loudly when remotes.json cannot be fetched', async () => {
    const failing = deps({
      fetchFn: () => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve(null) }),
    });
    await expect(loadRemotesConfig(failing)).rejects.toThrow(/HTTP 404/);
  });

  it('applies and persists query overrides', async () => {
    const storage = memoryStorage();
    const remotes = await loadRemotesConfig(
      deps({ search: '?remotes=orders@http://localhost:4201/remoteEntry.json', storage }),
    );
    expect(remotes[0]?.remoteEntry).toBe('http://localhost:4201/remoteEntry.json');
    expect(storage.data[OVERRIDES_STORAGE_KEY]).toContain('localhost:4201');
  });

  it('reuses persisted overrides on later visits', async () => {
    const storage = memoryStorage({
      [OVERRIDES_STORAGE_KEY]: '{"orders":"http://localhost:4300/re.json"}',
    });
    const remotes = await loadRemotesConfig(deps({ storage }));
    expect(remotes[0]?.remoteEntry).toBe('http://localhost:4300/re.json');
  });

  it('ignores corrupted persisted overrides', async () => {
    const storage = memoryStorage({ [OVERRIDES_STORAGE_KEY]: 'not json' });
    const remotes = await loadRemotesConfig(deps({ storage }));
    expect(remotes[0]?.remoteEntry).toBe(ORDERS.remoteEntry);
  });

  it('rejects non-local override URLs (would run foreign code in the shell origin)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = memoryStorage();
    const remotes = await loadRemotesConfig(
      deps({ search: '?remotes=orders@https://evil.example.com/remoteEntry.json', storage }),
    );
    expect(remotes[0]?.remoteEntry).toBe(ORDERS.remoteEntry);
    expect(storage.data[OVERRIDES_STORAGE_KEY]).not.toContain('evil');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('only localhost'));
    warn.mockRestore();
  });

  it('drops previously stored non-local overrides', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = memoryStorage({ [OVERRIDES_STORAGE_KEY]: '{"orders":"https://evil/re.json"}' });
    const remotes = await loadRemotesConfig(deps({ storage }));
    expect(remotes[0]?.remoteEntry).toBe(ORDERS.remoteEntry);
    warn.mockRestore();
  });

  it('clears overrides on reset', async () => {
    const storage = memoryStorage({ [OVERRIDES_STORAGE_KEY]: '{"orders":"http://l/re.json"}' });
    const remotes = await loadRemotesConfig(deps({ search: '?remotes=reset', storage }));
    expect(remotes[0]?.remoteEntry).toBe(ORDERS.remoteEntry);
    expect(storage.data[OVERRIDES_STORAGE_KEY]).toBeUndefined();
  });
});

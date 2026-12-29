import { beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'wetube:channel-backups';
// A minimal localStorage and window for the Node test environment.
const store = new Map<string, string>();
vi.stubGlobal('window', {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  },
});

beforeEach(() => {
  store.clear();
  vi.resetModules();
});

describe('channel backups', () => {
  it('remembers the last backup of each channel', async () => {
    const { getChannelBackups, recordChannelBackup } = await import('../channel-backups');
    recordChannelBackup('one.bso', 1_000_000);
    recordChannelBackup('two.bso', 2_000_000);
    recordChannelBackup('one.bso', 3_000_999);
    expect(getChannelBackups()).toEqual({ 'one.bso': 3000, 'two.bso': 2000 });
  });

  it.each(['not json', 'null', '"text"', '{"one.bso":"yesterday"}', '{"one.bso":-1e309}'])('claims no backup when storage holds %s', async (value) => {
    store.set(KEY, value);
    const { getChannelBackups } = await import('../channel-backups');
    expect(getChannelBackups()['one.bso']).toBeUndefined();
  });
});

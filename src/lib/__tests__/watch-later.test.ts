import { beforeEach, describe, expect, it, vi } from 'vitest';

// A minimal localStorage and window for the Node test environment.
const store = new Map<string, string>();
vi.stubGlobal('window', {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  },
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
});

describe('watch later', () => {
  beforeEach(() => {
    store.clear();
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('saves newest first, removes on a second toggle and keeps the same array between changes', async () => {
    const { getWatchLater, toggleWatchLater } = await import('../watch-later');
    toggleWatchLater({ cid: 'QmA', channelAddress: 'alice.bso' }, 1);
    toggleWatchLater({ cid: 'QmB', channelAddress: 'bob.bso' }, 2);
    expect(getWatchLater().map((video) => video.cid)).toEqual(['QmB', 'QmA']);
    expect(getWatchLater()).toBe(getWatchLater());
    toggleWatchLater({ cid: 'QmA', channelAddress: 'alice.bso' }, 3);
    expect(getWatchLater()).toEqual([{ cid: 'QmB', channelAddress: 'bob.bso', savedAt: 2 }]);
    expect(JSON.parse(store.get('wetube:watch-later') ?? '[]')).toHaveLength(1);
  });

  it('ignores malformed stored data', async () => {
    store.set('wetube:watch-later', JSON.stringify([{ cid: 'QmA' }, 'junk', { cid: 'QmB', channelAddress: 'x', savedAt: 1 }]));
    const { getWatchLater } = await import('../watch-later');
    expect(getWatchLater()).toEqual([{ cid: 'QmB', channelAddress: 'x', savedAt: 1 }]);
  });

  it('shares a storage listener, updating every card after another tab saves or clears the list', async () => {
    const { subscribeWatchLater, isSaved } = await import('../watch-later');
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = subscribeWatchLater(first);
    const stopSecond = subscribeWatchLater(second);
    expect(window.addEventListener).toHaveBeenCalledTimes(1);
    const onStorage = vi.mocked(window.addEventListener).mock.calls[0][1] as (event: Partial<StorageEvent>) => void;
    expect(isSaved('QmA')).toBe(false);
    store.set('wetube:watch-later', JSON.stringify([{ cid: 'QmA', channelAddress: 'alice.bso', savedAt: 1 }]));
    onStorage({ key: 'wetube:watch-later' });
    expect(first).toHaveBeenCalledOnce();
    expect(isSaved('QmA')).toBe(true);
    stopFirst();
    expect(window.removeEventListener).not.toHaveBeenCalled();
    store.clear();
    onStorage({ key: null });
    expect(isSaved('QmA')).toBe(false);
    expect(second).toHaveBeenCalledTimes(2);
    stopSecond();
    expect(window.removeEventListener).toHaveBeenCalledWith('storage', onStorage);
  });

  it('reads changes made in another tab while no cards were mounted', async () => {
    const { subscribeWatchLater, isSaved } = await import('../watch-later');
    const stop = subscribeWatchLater(vi.fn());
    expect(isSaved('QmA')).toBe(false);
    stop();
    store.set('wetube:watch-later', JSON.stringify([{ cid: 'QmA', channelAddress: 'alice.bso', savedAt: 1 }]));
    expect(isSaved('QmA')).toBe(true);
  });

  it('keeps what another tab saved before anything here was listening', async () => {
    const { getWatchLater, subscribeWatchLater, toggleWatchLater } = await import('../watch-later');
    const saveElsewhere = (cid: string) => {
      const saved = JSON.parse(store.get('wetube:watch-later') ?? '[]') as object[];
      store.set('wetube:watch-later', JSON.stringify([{ cid, channelAddress: 'bob.bso', savedAt: 1 }, ...saved]));
    };
    toggleWatchLater({ cid: 'QmA', channelAddress: 'alice.bso' }, 1);
    saveElsewhere('QmB');
    toggleWatchLater({ cid: 'QmC', channelAddress: 'alice.bso' }, 2);
    expect(getWatchLater().map(({ cid }) => cid)).toEqual(['QmC', 'QmB', 'QmA']);
    saveElsewhere('QmD');
    subscribeWatchLater(vi.fn());
    expect(getWatchLater()[0].cid).toBe('QmD');
  });

  it('retains a local save across navigation when persistence is unavailable', async () => {
    const { subscribeWatchLater, toggleWatchLater, isSaved } = await import('../watch-later');
    const stop = subscribeWatchLater(vi.fn());
    const setItem = vi.spyOn(window.localStorage, 'setItem').mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    toggleWatchLater({ cid: 'QmA', channelAddress: 'alice.bso' });
    stop();
    expect(isSaved('QmA')).toBe(true);
    setItem.mockRestore();
  });

  it('notifies subscribers on change', async () => {
    const { subscribeWatchLater, toggleWatchLater } = await import('../watch-later');
    const listener = vi.fn();
    const unsubscribe = subscribeWatchLater(listener);
    toggleWatchLater({ cid: 'QmA', channelAddress: 'alice.bso' });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    toggleWatchLater({ cid: 'QmA', channelAddress: 'alice.bso' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

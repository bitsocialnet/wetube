import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
vi.stubGlobal('window', {
  localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value) },
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
});

describe('watch history', () => {
  beforeEach(() => {
    storage.clear();
    vi.resetModules();
  });

  it('moves a video watched again to the top and keeps where it stopped', async () => {
    const { getHistory, getResumePosition, getWatchedVideo, recordPosition, recordWatch } = await import('../watch-history');
    recordWatch({ cid: 'QmA', channelAddress: 'alice.bso' }, 1);
    recordPosition('QmA', 61.7, 600);
    recordWatch({ cid: 'QmB', channelAddress: 'bob.bso' }, 2);
    recordWatch({ cid: 'QmA', channelAddress: 'alice.bso' }, 3);
    expect(getHistory().map((entry) => entry.cid)).toEqual(['QmA', 'QmB']);
    expect(getResumePosition(getWatchedVideo('QmA'))).toBe(61);
  });

  it('starts over a video barely started or almost finished', async () => {
    const { getResumePosition, getWatchedFraction } = await import('../watch-history');
    expect(getResumePosition(undefined)).toBe(0);
    expect(getResumePosition({ position: 4, duration: 600 })).toBe(0);
    expect(getResumePosition({ position: 590, duration: 600 })).toBe(0);
    expect(getWatchedFraction({ position: 590, duration: 600 })).toBe(1);
    expect(getWatchedFraction({ position: 300, duration: 600 })).toBe(0.5);
  });

  it('records nothing once the viewer turns history off, and ignores a length the player does not know', async () => {
    const { setPreferences } = await import('../preferences');
    const { getHistory, recordPosition, recordWatch } = await import('../watch-history');
    recordWatch({ cid: 'QmA', channelAddress: 'alice.bso' }, 1);
    recordPosition('QmA', 30, Number.NaN);
    setPreferences({ keepHistory: false });
    recordWatch({ cid: 'QmB', channelAddress: 'bob.bso' }, 2);
    recordPosition('QmA', 30, 600);
    expect(getHistory()).toEqual([{ cid: 'QmA', channelAddress: 'alice.bso', watchedAt: 1 }]);
  });
});

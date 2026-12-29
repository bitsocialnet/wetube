import { describe, expect, it, vi } from 'vitest';
import type { SourceHealth } from '../../lib/source-health';
import type { VideoSource } from '../../lib/video-sources';
import { createSourceHealthStore } from '../source-health-store';

const sources = (...names: string[]): VideoSource[] => names.map((name) => ({ url: name, kind: 'file', playUrl: name, label: name }));

const visit = {};

// A check that waits until the test answers it.
const manualChecks = () => {
  const open = new Map<string, (health: SourceHealth) => void>();
  const check = vi.fn(({ playUrl }: VideoSource) => new Promise<SourceHealth>((resolve) => open.set(playUrl, resolve)));
  const answer = async (name: string, health: SourceHealth = 'works') => {
    open.get(name)?.(health);
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { check, answer, asked: () => check.mock.calls.map(([{ playUrl }]) => playUrl) };
};

describe('source health', () => {
  it('checks four sources at once and each only one time', async () => {
    const { check, answer, asked } = manualChecks();
    const { getState } = createSourceHealthStore(check);
    getState().check(sources('a', 'b', 'c', 'd', 'e', 'a'), visit);
    getState().check(sources('a', 'b', 'c', 'd', 'e', 'a'), visit);
    expect(asked()).toEqual(['a', 'b', 'c', 'd']);
    await answer('a', 'gone');
    expect(asked()).toEqual(['a', 'b', 'c', 'd', 'e']);
    for (const name of ['b', 'c', 'd', 'e']) await answer(name);
    getState().check(sources('a', 'e'), visit);
    expect(check).toHaveBeenCalledTimes(5);
    expect(getState().answers).toEqual({ a: 'gone', b: 'works', c: 'works', d: 'works', e: 'works' });
  });

  it.each<SourceHealth>(['no-answer', 'unknown'])('asks a host again on the next visit after %s, and keeps the old result until then', async (health) => {
    const { check, answer, asked } = manualChecks();
    const { getState } = createSourceHealthStore(check);
    getState().check(sources('a', 'b', 'a'), visit);
    await answer('a', health);
    await answer('b');
    getState().check(sources('a', 'b'), visit);
    expect(asked()).toEqual(['a', 'b']);
    getState().check(sources('a', 'b'), {});
    expect(asked()).toEqual(['a', 'b', 'a']);
    expect(getState().answers).toEqual({ a: health, b: 'works' });
    await answer('a');
    expect(getState().answers).toEqual({ a: 'works', b: 'works' });
  });

  it('drops the sources still waiting once nobody looks, and picks up again', async () => {
    const { check, answer, asked } = manualChecks();
    const { getState } = createSourceHealthStore(check);
    getState().check(sources('a', 'b', 'c', 'd', 'e'), visit);
    getState().check([], visit);
    for (const name of ['a', 'b', 'c', 'd']) await answer(name);
    expect(asked()).toEqual(['a', 'b', 'c', 'd']);
    getState().check(sources('a', 'e'), visit);
    expect(asked()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isAtEnd, restorePlayback, watchPlaybackProgress } from '../file-playback';

class MediaClock extends EventTarget {
  currentTime = 4;
  paused = false;
  ended = false;
}

describe('stall detection during native playback', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('falls back after the clock stops, even when the browser reports that it is playing again', () => {
    const media = new MediaClock();
    const fail = vi.fn();
    const stop = watchPlaybackProgress(media, fail);
    vi.advanceTimersByTime(4_000);
    media.currentTime = 8;
    media.dispatchEvent(new Event('timeupdate'));
    vi.advanceTimersByTime(5_000);
    media.dispatchEvent(new Event('waiting'));
    media.dispatchEvent(new Event('playing'));
    media.dispatchEvent(new Event('timeupdate'));
    expect(fail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3_000);
    expect(fail).toHaveBeenCalledOnce();
    stop();
  });

  it('keeps short buffering, deliberate pauses and normal completion on the same source', () => {
    const media = new MediaClock();
    const fail = vi.fn();
    const stop = watchPlaybackProgress(media, fail);
    vi.advanceTimersByTime(6_000);
    media.currentTime += 0.5;
    media.dispatchEvent(new Event('timeupdate'));
    vi.advanceTimersByTime(6_000);
    media.paused = true;
    media.dispatchEvent(new Event('pause'));
    vi.advanceTimersByTime(20_000);
    media.paused = false;
    media.dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(3_000);
    media.ended = true;
    media.dispatchEvent(new Event('ended'));
    vi.advanceTimersByTime(20_000);
    expect(fail).not.toHaveBeenCalled();
    stop();
  });

  it('does not start an idle player, and releases its timer and listeners on source change', () => {
    const media = new MediaClock();
    media.paused = true;
    const fail = vi.fn();
    const stop = watchPlaybackProgress(media, fail);
    vi.advanceTimersByTime(20_000);
    media.paused = false;
    media.dispatchEvent(new Event('play'));
    stop();
    media.dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(20_000);
    expect(fail).not.toHaveBeenCalled();
  });
});

describe('resuming an interrupted video', () => {
  it('seeks before requesting playback, and keeps a paused video paused', () => {
    const media = {
      currentTime: 0,
      duration: 120,
      play: vi.fn(async () => {
        expect(media.currentTime).toBe(42);
      }),
    };
    expect(restorePlayback(media, { time: 42, playing: true }, true)).toBe('seeking');
    expect(media.play).toHaveBeenCalledOnce();
    media.currentTime = 0;
    expect(restorePlayback(media, { time: 18, playing: false }, true)).toBe('seeking');
    expect(media.currentTime).toBe(18);
    expect(media.play).toHaveBeenCalledOnce();
  });

  it('continues to another mirror when the first one ends before the checkpoint', () => {
    const point = { time: 37, playing: true };
    const short = { currentTime: 0, duration: 22, play: vi.fn(async () => {}) };
    expect(restorePlayback(short, point, true)).toBe('too-short');
    expect(short.currentTime).toBe(0);
    expect(short.play).not.toHaveBeenCalled();
    const next = { currentTime: 0, duration: 60, play: vi.fn(async () => {}) };
    expect(restorePlayback(next, point, false)).toBe('seeking');
    expect(next.currentTime).toBe(37);
    expect(next.play).toHaveBeenCalledOnce();
    restorePlayback(short, point, false);
    expect(short.currentTime).toBe(22);
    expect(short.play).not.toHaveBeenCalled();
  });
});

describe('the end of a video', () => {
  it('is reached when the player stops within a second of the length it announced', () => {
    expect(isAtEnd(120, 120)).toBe(true);
    expect(isAtEnd(119.6, 120.1)).toBe(true);
    expect(isAtEnd(90, 120)).toBe(false);
  });

  it('is never reached before the length is known, or in a live stream', () => {
    expect(isAtEnd(0, 0)).toBe(false);
    expect(isAtEnd(5, Number.NaN)).toBe(false);
    expect(isAtEnd(5, Infinity)).toBe(false);
  });
});

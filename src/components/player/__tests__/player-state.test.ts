import { describe, expect, it } from 'vitest';
import { parseVideoSource, type VideoSource } from '../../../lib/video-sources';
import { getPlayingSource, getSourceStatus, initialPlayerState, playerReducer } from '../player-state';

const sources = [
  'https://www.youtube.com/watch?v=SintelBlock',
  'https://video.blender.org/w/2PcJe5aZqozRvH7MJ8BTmC',
  'https://archive.org/download/Sintel/sintel.mp4',
].map((url) => parseVideoSource(url) as VideoSource);

describe('playing the available sources', () => {
  const initial = { ...initialPlayerState, selectedUrl: sources[0].playUrl };

  it('falls forward after a playback failure and keeps the working mirror when earlier sources are reordered', () => {
    const failed = playerReducer(initial, { type: 'fail', playUrl: sources[0].playUrl });
    expect(getPlayingSource(failed, sources)).toBe(sources[1]);
    const playing = playerReducer(failed, { type: 'playing', playUrl: sources[1].playUrl });
    expect(getPlayingSource(playing, [sources[2], sources[1], sources[0]])).toBe(sources[1]);
  });

  it('plays a remaining healthy source if an edit removes the active mirror, including the last one in the list', () => {
    const failed = playerReducer(initial, { type: 'fail', playUrl: sources[0].playUrl });
    const playing = playerReducer(failed, { type: 'select', playUrl: sources[2].playUrl });
    expect(getPlayingSource(playing, sources.slice(0, 2))).toBe(sources[1]);
    expect(getPlayingSource(playing, [])).toBeUndefined();
  });

  it('finds a mirror added after every previous source failed and lets the viewer retry a failed one', () => {
    const failed = playerReducer(initial, { type: 'fail', playUrl: sources[0].playUrl });
    expect(getSourceStatus(failed, sources[0])).toBe('offline');
    expect(getPlayingSource(failed, sources.slice(0, 1))).toBe(sources[0]);
    expect(getPlayingSource(failed, sources)).toBe(sources[1]);
    const retry = playerReducer(failed, { type: 'select', playUrl: sources[0].playUrl });
    expect(getPlayingSource(retry, sources)).toBe(sources[0]);
    expect(getSourceStatus(retry, sources[0])).toBe('playing');
  });

  it('a late failure updates the status without switching away from the playing source', () => {
    const available = playerReducer(initial, { type: 'available', playUrl: sources[1].playUrl });
    expect(sources.map((source) => getSourceStatus(available, source))).toEqual(['playing', 'online', 'unchecked']);
    expect(playerReducer(available, { type: 'available', playUrl: sources[1].playUrl })).toBe(available);
    const failed = playerReducer(available, { type: 'fail', playUrl: sources[1].playUrl });
    expect(getPlayingSource(failed, sources)).toBe(sources[0]);
    expect(failed.availableUrls).toEqual([]);
    expect(playerReducer(failed, { type: 'fail', playUrl: sources[1].playUrl })).toBe(failed);
    expect(playerReducer(failed, { type: 'available', playUrl: sources[1].playUrl })).toBe(failed);
  });
});

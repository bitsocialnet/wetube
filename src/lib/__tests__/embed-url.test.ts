import { describe, expect, it } from 'vitest';
import { getEmbedUrl, reportsToPage } from '../embed-url';
import { parseVideoSource, type VideoSource } from '../video-sources';

const source = (url: string) => parseVideoSource(url) as VideoSource;
const at = (url: string, start: number, autoplay = true) => new URL(getEmbedUrl(source(url), { autoplay, start, origin: 'https://wetube.localhost' }));

describe('getEmbedUrl', () => {
  it('starts a YouTube embed at the second another source stopped, and lets it report back', () => {
    const url = at('https://youtu.be/dQw4w9WgXcQ', 42.9);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ autoplay: '1', start: '42', enablejsapi: '1', origin: 'https://wetube.localhost' });
  });

  it('uses each host’s own way to give the start time, and leaves it out at the beginning', () => {
    expect(at('https://vimeo.com/1084537', 90).hash).toBe('#t=90s');
    expect(at('https://video.blender.org/w/2PcJe5aZqozRvH7MJ8BTmC', 90).searchParams.get('start')).toBe('90s');
    expect(at('https://vimeo.com/1084537', 0, false).href).toBe('https://player.vimeo.com/video/1084537?dnt=1');
  });

  it('does not expect Invidious to speak YouTube’s protocol', () => {
    expect(reportsToPage(source('https://yewtu.be/watch?v=dQw4w9WgXcQ'))).toBe(false);
    expect(at('https://yewtu.be/watch?v=dQw4w9WgXcQ', 5).searchParams.has('enablejsapi')).toBe(false);
  });
});

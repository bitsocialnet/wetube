import type { VideoSource } from './video-sources';
import { withYouTubeJsApi } from './youtube-embed';

/** Invidious instances share YouTube's kind but not its JavaScript API. */
export const reportsToPage = (source: VideoSource) => source.kind === 'youtube' && new URL(source.playUrl).hostname.endsWith('youtube-nocookie.com');

/** An embed's address, starting by itself and at a given second where its host supports that. */
export const getEmbedUrl = (source: VideoSource, { autoplay, start, origin }: { autoplay: boolean; start: number; origin: string }) => {
  const url = new URL(source.playUrl);
  const seconds = Math.floor(start);
  if (autoplay && source.kind !== 'bitchute') url.searchParams.set('autoplay', source.kind === 'odysee' ? 'true' : '1');
  if (source.kind === 'youtube') {
    url.searchParams.set('playsinline', '1');
    url.searchParams.set('rel', '0');
  }
  if (seconds > 0) {
    if (source.kind === 'youtube') url.searchParams.set('start', String(seconds));
    if (source.kind === 'peertube') url.searchParams.set('start', `${seconds}s`);
    if (source.kind === 'odysee') url.searchParams.set('t', String(seconds));
    if (source.kind === 'vimeo') url.hash = `t=${seconds}s`;
  }
  return reportsToPage(source) ? withYouTubeJsApi(url.href, origin) : url.href;
};

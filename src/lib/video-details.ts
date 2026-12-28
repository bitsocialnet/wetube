import type { VideoSource } from './video-sources';

/** The title a video has where it is hosted, when that site lets the browser ask; undefined otherwise. */
export const fetchVideoTitle = async (source: VideoSource): Promise<string | undefined> => {
  if (!source.availabilityUrl) return undefined;
  try {
    const response = await fetch(source.availabilityUrl, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6_000) });
    if (!response.ok) return undefined;
    // oEmbed says "title", PeerTube's API "name".
    const { title, name } = (await response.json()) as { title?: unknown; name?: unknown };
    const found = title ?? name;
    return typeof found === 'string' && found.trim() ? found.trim().slice(0, 300) : undefined;
  } catch {
    return undefined;
  }
};

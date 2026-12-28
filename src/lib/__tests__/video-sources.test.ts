import { describe, expect, it } from 'vitest';
import { getPosterUrl, getPreviewSource, getVideo, getVideoSources, isPlayableVideoPost, parseVideoSource, splitVideoContent, type VideoSource } from '../video-sources';

describe('parseVideoSource', () => {
  it('embeds YouTube watch, short, shorts and live links through youtube-nocookie', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?t=10',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
    ]) {
      expect(parseVideoSource(url)).toMatchObject({
        kind: 'youtube',
        playUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
        thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      });
    }
  });

  it('keeps an Invidious mirror on its own instance', () => {
    expect(parseVideoSource('https://yewtu.be/watch?v=dQw4w9WgXcQ')).toMatchObject({ kind: 'youtube', playUrl: 'https://yewtu.be/embed/dQw4w9WgXcQ', label: 'yewtu.be' });
  });

  it('rejects YouTube channel, playlist and malformed links', () => {
    expect(parseVideoSource('https://www.youtube.com/@somechannel')).toBeUndefined();
    expect(parseVideoSource('https://www.youtube.com/playlist?list=PL123')).toBeUndefined();
    expect(parseVideoSource('https://www.youtube.com/watch?v=short')).toBeUndefined();
  });

  it('embeds Vimeo, keeping the privacy hash of unlisted videos', () => {
    expect(parseVideoSource('https://vimeo.com/76979871')?.playUrl).toBe('https://player.vimeo.com/video/76979871?dnt=1');
    expect(parseVideoSource('https://vimeo.com/76979871/abc123')?.playUrl).toBe('https://player.vimeo.com/video/76979871?dnt=1&h=abc123');
  });

  it('embeds PeerTube from any host by its URL shapes, with an API availability check', () => {
    expect(parseVideoSource('https://video.blender.org/w/2PcJe5aZqozRvH7MJ8BTmC')).toMatchObject({
      kind: 'peertube',
      label: 'video.blender.org',
      playUrl: 'https://video.blender.org/videos/embed/2PcJe5aZqozRvH7MJ8BTmC',
      availabilityUrl: 'https://video.blender.org/api/v1/videos/2PcJe5aZqozRvH7MJ8BTmC',
    });
    expect(parseVideoSource('https://tube.example/videos/watch/9c9de5e8-0a1e-484a-b099-e80766180a6d')?.playUrl).toBe(
      'https://tube.example/videos/embed/9c9de5e8-0a1e-484a-b099-e80766180a6d',
    );
    expect(parseVideoSource('https://example.org/w/too-short')).toBeUndefined();
  });

  it('checks YouTube and Vimeo availability through their oEmbed endpoints, but not Invidious', () => {
    expect(parseVideoSource('https://youtu.be/dQw4w9WgXcQ')?.availabilityUrl).toBe(
      'https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ',
    );
    expect(parseVideoSource('https://vimeo.com/1084537')?.availabilityUrl).toBe('https://vimeo.com/api/oembed.json?url=https%3A%2F%2Fvimeo.com%2F1084537');
    expect(parseVideoSource('https://yewtu.be/watch?v=dQw4w9WgXcQ')?.availabilityUrl).toBeUndefined();
  });

  it('embeds Odysee, Bitchute and Streamable', () => {
    expect(parseVideoSource('https://odysee.com/@chan:1/my-video:2')?.playUrl).toBe('https://odysee.com/$/embed/@chan:1/my-video:2');
    expect(parseVideoSource('https://www.bitchute.com/video/AbC123/')?.playUrl).toBe('https://www.bitchute.com/embed/AbC123/');
    expect(parseVideoSource('https://streamable.com/xyz12')?.playUrl).toBe('https://streamable.com/e/xyz12');
    expect(parseVideoSource('https://odysee.com/$/discover')).toBeUndefined();
  });

  it('plays direct video files and ipfs:// links in a video element', () => {
    expect(parseVideoSource('https://files.example.org/clip.WEBM')).toMatchObject({
      kind: 'file',
      playUrl: 'https://files.example.org/clip.WEBM',
      label: 'files.example.org',
    });
    expect(parseVideoSource('ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/video.mp4')).toMatchObject({
      kind: 'file',
      label: 'IPFS',
      playUrl: 'https://ipfs.filebase.io/ipfs/bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/video.mp4',
      alternativeUrls: [expect.stringContaining('https://eu.orbitor.dev/ipfs/bafy'), expect.stringContaining('https://gateway.pinata.cloud/ipfs/bafy')],
    });
    expect(parseVideoSource('https://cdn.example.org/stream', { linkHtmlTagName: 'video' })?.kind).toBe('file');
  });

  it('ignores pages it cannot play', () => {
    expect(parseVideoSource('https://v.redd.it/abc123')).toBeUndefined();
    expect(parseVideoSource('https://example.org/article')).toBeUndefined();
    expect(parseVideoSource('javascript:alert(1)')).toBeUndefined();
    // A path that climbs out of the CID would open another page of the gateway.
    expect(parseVideoSource('ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/../../evil.mp4')).toBeUndefined();
    expect(parseVideoSource('not a url')).toBeUndefined();
  });
});

describe('splitVideoContent', () => {
  it('separates the description from the mirror list', () => {
    const content = 'How the source list works.\n\nMirrors:\n- https://vimeo.com/76979871\n* <https://yewtu.be/watch?v=dQw4w9WgXcQ>.\n\nThanks for watching.';
    expect(splitVideoContent(content)).toEqual({
      description: 'How the source list works.\n\n\nThanks for watching.',
      mirrorUrls: ['https://vimeo.com/76979871', 'https://yewtu.be/watch?v=dQw4w9WgXcQ'],
    });
  });

  it('accepts a markdown heading and stops at the first line without a URL', () => {
    expect(splitVideoContent('## Mirrors\n\nhttps://a.example/v.mp4\nnot a link\nhttps://b.example/v.mp4').mirrorUrls).toEqual(['https://a.example/v.mp4']);
  });

  it('leaves links it cannot play in the description, under their heading', () => {
    const own = 'About.\n\nMirrors:\nhttps://rumble.example/v123-foo.html';
    expect(splitVideoContent(own)).toEqual({ description: own, mirrorUrls: [] });
    expect(splitVideoContent(`${own}\nhttps://odysee.com/@me/foo\n\nThanks`)).toEqual({ description: `${own}\n\nThanks`, mirrorUrls: ['https://odysee.com/@me/foo'] });
  });

  it('keeps content without a mirror heading as the description', () => {
    expect(splitVideoContent('  Just a description https://youtu.be/dQw4w9WgXcQ  ')).toEqual({
      description: 'Just a description https://youtu.be/dQw4w9WgXcQ',
      mirrorUrls: [],
    });
  });
});

describe('getVideoSources and getVideo', () => {
  const post = {
    title: '  Redundant embeds  ',
    link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    content: 'Description\n\nMirrors:\nhttps://youtu.be/dQw4w9WgXcQ\nhttps://vimeo.com/76979871\nhttps://example.org/not-a-video',
  };

  it('puts the post link first and drops duplicate and unplayable mirrors', () => {
    expect(getVideoSources(post).map((source) => source.label)).toEqual(['youtube.com', 'vimeo.com']);
  });

  it('plays a gateway link from the other gateways too when the same file is an ipfs:// mirror', () => {
    const mirror = 'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/film.webm';
    const ipfs = parseVideoSource(mirror) as VideoSource;
    expect(ipfs.alternativeUrls?.length).toBeGreaterThan(0);
    for (const content of [`Mirrors:\n${mirror}`, `Mirrors:\n${mirror}\n${ipfs.playUrl}`]) {
      const sources = getVideoSources({ link: ipfs.playUrl, content });
      expect(sources).toHaveLength(1);
      expect(sources[0]).toMatchObject({ url: ipfs.playUrl, playUrl: ipfs.playUrl, alternativeUrls: ipfs.alternativeUrls });
    }
  });

  it('builds the video with a trimmed title and thumbnail candidates from its sources, then the community', () => {
    expect(getVideo({ ...post, thumbnailUrl: 'https://cdn.example/thumb.jpg' })).toMatchObject({
      title: 'Redundant embeds',
      description: 'Description\n\nMirrors:\nhttps://example.org/not-a-video',
      thumbnailUrls: ['https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', 'https://cdn.example/thumb.jpg'],
    });
  });

  it("takes a file's poster from anywhere but YouTube", () => {
    const videoWith = (thumbnailUrl?: string) => getVideo({ ...post, thumbnailUrl })!;
    expect(getPosterUrl(videoWith('https://cdn.example/thumb.jpg'))).toBe('https://cdn.example/thumb.jpg');
    expect(getPosterUrl(videoWith())).toBeUndefined();
  });

  it('falls back to the first description line for the title', () => {
    expect(getVideo({ content: '\nFirst line\nSecond line', link: 'https://streamable.com/xyz12' })?.title).toBe('First line');
  });

  it('treats removed, deleted and source-less posts as not playable', () => {
    expect(isPlayableVideoPost(post)).toBe(true);
    expect(isPlayableVideoPost({ ...post, removed: true })).toBe(false);
    expect(isPlayableVideoPost({ ...post, deleted: true })).toBe(false);
    expect(isPlayableVideoPost({ title: 'Text post', content: 'No video here' })).toBe(false);
  });
});

describe('getPreviewSource', () => {
  const sources = (...urls: string[]) => ({ sources: urls.map((url) => parseVideoSource(url) as VideoSource) });

  it('prefers a direct file, skipping IPFS', () => {
    expect(
      getPreviewSource(
        sources(
          'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi',
          'https://archive.org/download/x/clip.mp4',
        ),
      ),
    ).toEqual({
      kind: 'video',
      url: 'https://archive.org/download/x/clip.mp4',
    });
  });

  it('falls back to a muted YouTube embed, then Vimeo in background mode', () => {
    const youtube = getPreviewSource(sources('https://video.blender.org/w/2PcJe5aZqozRvH7MJ8BTmC', 'https://youtu.be/dQw4w9WgXcQ'));
    expect(youtube).toMatchObject({ kind: 'iframe', player: 'youtube', referrerPolicy: 'origin' });
    expect(youtube?.kind === 'iframe' && new URL(youtube.url).searchParams.get('mute')).toBe('1');
    expect(getPreviewSource(sources('https://vimeo.com/1084537'))).toEqual({
      kind: 'iframe',
      player: 'vimeo',
      url: 'https://player.vimeo.com/video/1084537?dnt=1&background=1',
      referrerPolicy: 'no-referrer',
    });
  });

  it('has no preview for PeerTube-only or Odysee-only videos', () => {
    expect(getPreviewSource(sources('https://video.blender.org/w/2PcJe5aZqozRvH7MJ8BTmC'))).toBeUndefined();
    expect(getPreviewSource(sources('https://odysee.com/@chan:1/my-video:2'))).toBeUndefined();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createMirrorEditConfirmation, createPublishConfirmation, prepareVideoMirrorEdit, prepareVideoPost } from '../publish-video';
import { getVideoSources, splitVideoContent } from '../video-sources';

const draft = { title: '  A quiet film  ', url: ' https://media.example/film.webm ', mirrors: [] as string[] };

describe('prepareVideoPost', () => {
  it('writes an ordinary title and link when no mirrors are supplied', () => {
    expect(prepareVideoPost(draft)).toEqual({ title: 'A quiet film', link: 'https://media.example/film.webm' });
  });

  it('round trips playable mirrors in order and omits duplicates and blank lines', () => {
    const mirrors = ['https://cdn.example/film(1).mp4?signature=a!', 'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/film.webm'];
    const post = prepareVideoPost({ ...draft, mirrors: ['', draft.url, ...mirrors, mirrors[0]] });
    expect(post).toEqual({ title: 'A quiet film', link: draft.url.trim(), content: ['Mirrors:', ...mirrors].join('\n') });
    if (typeof post !== 'string') expect(getVideoSources(post).map(({ url }) => url)).toEqual([draft.url.trim(), ...mirrors]);
  });

  it('keeps the portable IPFS mirror when both inputs resolve to the same gateway', () => {
    const path = 'bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/film.webm';
    const mirror = `ipfs://${path}`;
    const primary = `https://ipfs.io/ipfs/${path}`;
    expect(prepareVideoPost({ ...draft, url: primary, mirrors: [mirror, mirror] })).toEqual({
      title: 'A quiet film',
      link: primary,
      content: `Mirrors:
${mirror}`,
    });
  });

  it.each([
    [{ title: ' ' }, 'invalid_video_title'],
    [{ url: 'http://localhost/film.webm' }, 'invalid_video_url'],
    [{ url: 'ipfs://bafy/film.webm' }, 'invalid_video_url'],
    [{ url: 'https://example.org/article' }, 'invalid_video_url'],
    [{ url: 'https://user:secret@cdn.example/film.mp4' }, 'invalid_video_url'],
    [{ mirrors: ['https://example.org/article'] }, 'invalid_video_mirror'],
    [{ mirrors: ['https://cdn.example/one.mp4\nhttps://cdn.example/two.webm'] }, 'invalid_video_mirror'],
  ] as const)('rejects an invalid draft before publication', (invalid, expected) => {
    expect(prepareVideoPost({ ...draft, ...invalid })).toBe(expected);
  });
});

describe('editing video mirrors', () => {
  const first = 'https://mirror.example/film(1).mp4?sig=x!';
  const second = 'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/film.webm';
  const link = 'https://media.example/primary.webm';

  it('adds the first mirror to a video published without content', () => {
    expect(prepareVideoMirrorEdit({ title: 'Film', link }, [first], '')).toEqual({ content: `Mirrors:\n${first}` });
  });

  it('reorders mirrors in-place and preserves surrounding prose, line endings and author edits', () => {
    const section = ['## Sources', `- ${first}`, second].join('\r\n');
    const content = `  From the archives.  \r\n\r\n${section}\r\n\r\nCredits: K.  `;
    const edit = { nsfw: false, flairs: [{ text: 'Documentary' }], deleted: false };
    const post = { title: 'Film', link, content, cid: 'original-cid', nsfw: true, spoiler: true, edit };
    const prepared = prepareVideoMirrorEdit(post, [second, first, link, second], content);
    expect(prepared).toEqual({ ...edit, content: content.replace(section, ['## Sources', second, first].join('\r\n')) });
    if (typeof prepared !== 'string') expect(getVideoSources({ ...post, ...prepared }).map(({ url }) => url)).toEqual([link, second, first]);
  });

  it('clears the last mirror using an edit pkc-js will apply, leaving the primary playable', () => {
    const content = `Mirrors:\n${first}`;
    const cleared = prepareVideoMirrorEdit({ link, content }, [], content);
    expect(cleared).toEqual({ content: 'Mirrors:' });
    if (typeof cleared !== 'string') {
      expect(splitVideoContent(cleared.content)).toEqual({ description: '', mirrorUrls: [] });
      expect(getVideoSources({ link, ...cleared }).map(({ url }) => url)).toEqual([link]);
    }
  });

  it('keeps a description when removing a present list and when adding it back', () => {
    const content = `Description\n\nMirrors:\n${first}\n\nCredits`;
    const cleared = prepareVideoMirrorEdit({ link, content }, [], content);
    expect(cleared).toEqual({ content: 'Description\n\n\nCredits' });
    if (typeof cleared !== 'string') {
      const added = prepareVideoMirrorEdit(cleared, [second], cleared.content);
      expect(added).toEqual({ content: `${cleared.content}\n\nMirrors:\n${second}` });
    }
  });

  it('rejects a stale form or an invalid mirror before signing', () => {
    expect(prepareVideoMirrorEdit({ content: 'Edited elsewhere.' }, [first], 'Earlier description.')).toBe('video_mirrors_changed');
    expect(prepareVideoMirrorEdit({ link }, ['https://user:secret@cdn.example/film.mp4'], '')).toBe('invalid_video_mirror');
  });

  it('waits for positive edit verification and accepts the signed edit without a new post CID', async () => {
    const attempt = createMirrorEditConfirmation('original-cid');
    const confirmed = vi.fn();
    const result = attempt.publish(async () => {}).then(confirmed);
    attempt.callbacks.onError!(new Error(), undefined, { final: false });
    await Promise.resolve();
    expect(confirmed).not.toHaveBeenCalled();
    const edit = { commentCid: 'original-cid', content: `Mirrors:\n${second}`, timestamp: 123, signature: { signature: 'signed-edit' } };
    await attempt.callbacks.onChallengeVerification!({ challengeSuccess: true }, edit);
    await result;
    expect(confirmed).toHaveBeenCalledWith({ content: edit.content, timestamp: edit.timestamp, signature: 'signed-edit' });
  });

  it.each([
    [false, 'original-cid'],
    [true, 'another-cid'],
  ] as const)('rejects a failed or mismatched acknowledgement', async (challengeSuccess, commentCid) => {
    const attempt = createMirrorEditConfirmation('original-cid');
    const result = attempt.publish(async () => {});
    await attempt.callbacks.onChallengeVerification!({ challengeSuccess }, { commentCid, content: 'Mirrors:', timestamp: 123 });
    await expect(result).rejects.toThrow('video_edit_failed');
  });
});

describe('publish confirmation', () => {
  it('waits for verification after the publish starts and tolerates recoverable transport errors', async () => {
    const attempt = createPublishConfirmation();
    const start = vi.fn().mockResolvedValue(undefined);
    const confirmed = vi.fn();
    const result = attempt.publish(start).then(confirmed);
    attempt.callbacks.onError!(new Error(), undefined, { final: false });
    await Promise.resolve();
    expect(start).toHaveBeenCalledOnce();
    expect(confirmed).not.toHaveBeenCalled();
    await attempt.callbacks.onChallengeVerification!({ challengeSuccess: true, commentUpdate: { cid: 'QmPost' } });
    await result;
    expect(confirmed).toHaveBeenCalledWith('QmPost');
  });

  it.each([{ challengeSuccess: true }, { challengeSuccess: false, commentUpdate: { cid: 'QmPost' } }])('requires both success and a CID', async (verification) => {
    const attempt = createPublishConfirmation();
    const result = attempt.publish(async () => {});
    await attempt.callbacks.onChallengeVerification!(verification);
    await expect(result).rejects.toThrow('video_publish_failed');
  });

  it('handles a final transport error and abandons an unexpected owner challenge', async () => {
    const failed = createPublishConfirmation();
    const result = failed.publish(async () => {});
    failed.callbacks.onError!(new Error('internal details'), undefined, { final: true });
    await expect(result).rejects.toThrow('video_publish_failed');
    const challenged = createPublishConfirmation();
    const pending = challenged.publish(async () => {});
    const abandon = vi.fn().mockResolvedValue(undefined);
    await challenged.callbacks.onChallenge!({}, undefined, abandon);
    expect(abandon).toHaveBeenCalledOnce();
    await expect(pending).rejects.toThrow('video_publish_challenge');
  });
});

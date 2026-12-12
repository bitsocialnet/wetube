import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLocalMirrorPinConfig, getLocalVideoPinConfig, pinLocalVideo, pinLocalVideoMirror } from '../local-video-pin';

const directory = 'bafybei' + 'a'.repeat(52);
const fileCid = 'bafkrei' + 'c'.repeat(52);
const apiUrl = 'http://127.0.0.1:5001/api/v0';
const gateway = 'https://video.example';
const recording = () => new File(['video bytes'], 'private #1 (edited).WEBM', { type: 'video/webm' });
const added = (name: string, hash: string) => JSON.stringify({ Name: name, Hash: hash });
const addReply = [added('video.webm', fileCid), added('', directory)].join('\n');
const pinReply = JSON.stringify({ Keys: { [directory]: { Type: 'recursive' } } });

beforeEach(() => {
  vi.stubGlobal('window', { location: { hostname: 'localhost' } });
  vi.stubEnv('VITE_LOCAL_KUBO_RPC_URL', apiUrl);
  vi.stubEnv('VITE_IPFS_PUBLISH_GATEWAY', gateway);
  vi.stubEnv('VITE_IPFS_VIDEO_GATEWAY', undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('local video pin configuration', () => {
  it('uses the publish gateway independently of the viewer gateway', () => {
    vi.stubEnv('VITE_IPFS_VIDEO_GATEWAY', 'http://localhost:8080');
    expect(getLocalVideoPinConfig()).toEqual({ apiUrl, gatewayOrigin: gateway });
    vi.stubEnv('VITE_IPFS_PUBLISH_GATEWAY', undefined);
    expect(getLocalVideoPinConfig()).toBeUndefined();
    vi.stubEnv('VITE_IPFS_VIDEO_GATEWAY', 'https://read.example');
    expect(getLocalVideoPinConfig()?.gatewayOrigin).toBe('https://read.example');
    vi.stubEnv('VITE_IPFS_VIDEO_GATEWAY', undefined);
    expect(getLocalVideoPinConfig()?.gatewayOrigin).toBe('https://ipfs.io');
  });

  it('does not enable pinning on a remote origin or without a local API', () => {
    vi.stubGlobal('window', { location: { hostname: 'remote.example' } });
    expect(getLocalVideoPinConfig()).toBeUndefined();
    expect(getLocalMirrorPinConfig()).toBeUndefined();
    vi.stubGlobal('window', { location: { hostname: 'localhost' } });
    vi.stubEnv('VITE_LOCAL_KUBO_RPC_URL', undefined);
    expect(getLocalVideoPinConfig()).toBeUndefined();
    expect(getLocalMirrorPinConfig()).toBeUndefined();
  });

  it.each(['bad', 'http://localhost:8080', 'https://user:pass@example.com', 'https://example.com/api/v0', 'https://example.com/?token=secret'])(
    'disables a malformed or unsuitable publication gateway %s',
    (value) => {
      vi.stubEnv('VITE_IPFS_PUBLISH_GATEWAY', value);
      expect(getLocalVideoPinConfig()).toBeUndefined();
    },
  );
});

describe('pinning a local video', () => {
  it('uploads the selected bytes under a stable name and returns the HTTPS and portable locations only after confirming the recursive pin', async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(addReply)).mockResolvedValueOnce(new Response(pinReply));
    vi.stubGlobal('fetch', send);
    const signal = new AbortController().signal;
    await expect(pinLocalVideo(recording(), signal)).resolves.toEqual({ url: `${gateway}/ipfs/${directory}/video.webm`, mirror: `ipfs://${directory}/video.webm` });
    const [input, init] = send.mock.calls[0];
    const addUrl = new URL(input as string);
    expect(addUrl.origin + addUrl.pathname).toBe(apiUrl + '/add');
    expect(Object.fromEntries(addUrl.searchParams)).toMatchObject({
      pin: 'true',
      'cid-version': '1',
      'cid-base': 'base32',
      'wrap-with-directory': 'true',
      progress: 'false',
    });
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', credentials: 'omit', signal });
    const data = (init!.body as FormData).get('file') as File;
    expect(data.name).toBe('video.webm');
    expect(await data.text()).toBe('video bytes');
    expect(send.mock.calls[1][0]).toBe(`${apiUrl}/pin/ls?arg=${directory}&type=recursive&stream=false&cid-base=base32`);
  });

  it('adds an IPFS mirror with only a loopback gateway, after confirming the directory pin', async () => {
    vi.stubEnv('VITE_IPFS_PUBLISH_GATEWAY', undefined);
    vi.stubEnv('VITE_IPFS_VIDEO_GATEWAY', 'http://localhost:8080');
    expect(getLocalVideoPinConfig()).toBeUndefined();
    expect(getLocalMirrorPinConfig()).toBe(apiUrl);
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(addReply)).mockResolvedValueOnce(new Response(pinReply));
    vi.stubGlobal('fetch', send);
    await expect(pinLocalVideoMirror(recording())).resolves.toBe(`ipfs://${directory}/video.webm`);
    expect(send.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual(['/api/v0/add', '/api/v0/pin/ls']);
  });

  it('rejects a remote API for mirror uploads before sending the file', async () => {
    vi.stubEnv('VITE_LOCAL_KUBO_RPC_URL', 'https://remote.example/api/v0');
    const send = vi.fn();
    vi.stubGlobal('fetch', send);
    await expect(pinLocalVideoMirror(recording())).rejects.toThrow('video_pin_failed');
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects an unsupported or empty file before contacting Kubo', async () => {
    const send = vi.fn();
    vi.stubGlobal('fetch', send);
    for (const file of [new File(['content'], 'not-video.txt'), new File([], 'empty.mp4')]) {
      await expect(pinLocalVideo(file)).rejects.toThrow('invalid_video_file');
    }
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    [added('video.webm', fileCid)],
    [added('other.webm', fileCid) + '\n' + added('', directory)],
    [added('video.webm', fileCid) + '\n' + added('', 'invalid/../../cid')],
    [addReply + '\n' + JSON.stringify({ Message: 'pin failed', Code: 1 })],
    ['x'.repeat(20_000)],
  ])('rejects malformed, truncated or failed add streams', async (body) => {
    const send = vi.fn().mockResolvedValueOnce(new Response(body));
    vi.stubGlobal('fetch', send);
    await expect(pinLocalVideo(recording())).rejects.toThrow('video_pin_failed');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('never returns URLs for a directory that Kubo has not pinned recursively', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(addReply))
      .mockResolvedValueOnce(new Response(JSON.stringify({ Keys: { [directory]: { Type: 'indirect' } } })));
    vi.stubGlobal('fetch', send);
    await expect(pinLocalVideo(recording())).rejects.toThrow('video_pin_failed');
  });

  it('propagates cancellation without publishing a partial result', async () => {
    const controller = new AbortController();
    const send = vi.fn().mockImplementation(() => {
      controller.abort();
      return Promise.reject(controller.signal.reason);
    });
    vi.stubGlobal('fetch', send);
    await expect(pinLocalVideo(recording(), controller.signal)).rejects.toBe(controller.signal.reason);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

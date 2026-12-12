import { getLocalKuboUrl } from './pkc-options';
import { getIpfsVideoGateway, getVideoFileExtension } from './video-sources';

export const getLocalMirrorPinConfig = () =>
  typeof window === 'undefined' ? undefined : getLocalKuboUrl(import.meta.env.VITE_LOCAL_KUBO_RPC_URL, window.location.hostname);

export const getLocalVideoPinConfig = () => {
  const apiUrl = getLocalMirrorPinConfig();
  if (!apiUrl) return undefined;

  const value = import.meta.env.VITE_IPFS_PUBLISH_GATEWAY ?? import.meta.env.VITE_IPFS_VIDEO_GATEWAY ?? getIpfsVideoGateway();
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash) {
      return { apiUrl, gatewayOrigin: url.origin };
    }
  } catch {
    // A configured but invalid gateway cannot produce a publishable link.
  }
  return undefined;
};

const pinFailed = () => new Error('video_pin_failed');
const MAX_REPLY_BYTES = 16 * 1024;

// A single wrapped file with progress disabled emits just two short records.
// Limit the node's reply independently of the file size.
const readReply = async (response: Response) => {
  if (!response.ok || !response.body) throw pinFailed();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_REPLY_BYTES) {
        await reader.cancel();
        throw pinFailed();
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
};

// Kubo's add command returns base32 CIDv1 with the requested SHA-256 digest.
const CID_V1_SHA256 = /^b[a-z2-7]{58}$/;

const pinVideoFile = async (apiUrl: string, file: File, signal?: AbortSignal): Promise<string> => {
  const extension = getVideoFileExtension(file.name);
  if (!extension || !file.size) throw new Error('invalid_video_file');

  // The fixed basename keeps paths, personal filenames and URL escaping out of the published post.
  const filename = `video${extension}`;
  const body = new FormData();
  body.append('file', file, filename);
  const request: RequestInit = { method: 'POST', signal, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' };
  try {
    const add = await fetch(`${apiUrl}/add?pin=true&wrap-with-directory=true&cid-version=1&cid-base=base32&hash=sha2-256&progress=false&stream-channels=true`, {
      ...request,
      body,
    });
    const lines = (await readReply(add)).trim().split(/\r?\n/);
    if (lines.length !== 2) throw pinFailed();
    const [entry, directory] = lines.map((line) => JSON.parse(line));
    if (entry?.Name !== filename || typeof entry.Hash !== 'string' || !CID_V1_SHA256.test(entry.Hash)) throw pinFailed();
    if (directory?.Name !== '' || typeof directory.Hash !== 'string' || !CID_V1_SHA256.test(directory.Hash) || directory.Hash === entry.Hash) throw pinFailed();

    // Streamed commands can send HTTP 200 before a later pin failure. Confirm the recursive
    // directory pin, which keeps both the filename and its file blocks alive across garbage collection.
    const cid: string = directory.Hash;
    const pins = await fetch(`${apiUrl}/pin/ls?arg=${cid}&type=recursive&stream=false&cid-base=base32`, request);
    const result = JSON.parse(await readReply(pins));
    if (result?.Keys?.[cid]?.Type !== 'recursive') throw pinFailed();
    return `${cid}/${filename}`;
  } catch {
    signal?.throwIfAborted();
    throw pinFailed();
  }
};

export const pinLocalVideoMirror = async (file: File, signal?: AbortSignal): Promise<string> => {
  const apiUrl = getLocalMirrorPinConfig();
  if (!apiUrl) throw pinFailed();
  const path = await pinVideoFile(apiUrl, file, signal);
  return `ipfs://${path}`;
};

export const pinLocalVideo = async (file: File, signal?: AbortSignal): Promise<{ url: string; mirror: string }> => {
  const config = getLocalVideoPinConfig();
  if (!config) throw pinFailed();
  const path = await pinVideoFile(config.apiUrl, file, signal);
  return { url: `${config.gatewayOrigin}/ipfs/${path}`, mirror: `ipfs://${path}` };
};

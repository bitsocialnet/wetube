// ipfs:// sources play through public HTTP gateways until WeTube can fetch them peer to peer (roadmap.md).
// Public gateways refuse video at will: on 2026-12-28 ipfs.io, dweb.link and w3s.link answered 429 to every
// request, and these three served the demo's films. The player tries them in this order.
const PUBLIC_IPFS_GATEWAYS = ['https://ipfs.filebase.io', 'https://eu.orbitor.dev', 'https://gateway.pinata.cloud'];

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** A gateway's origin, or undefined when the text is not one: https anywhere, http only on this device. */
export const parseIpfsGateway = (value: string): string | undefined => {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return undefined;
  }
  const allowed = url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname));
  return allowed && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password ? url.origin : undefined;
};

/** The gateways to try in order, the viewer's own first. */
export const getIpfsGateways = (preferred = ''): string[] => {
  const own = parseIpfsGateway(preferred);
  return own ? [own, ...PUBLIC_IPFS_GATEWAYS.filter((gateway) => gateway !== own)] : PUBLIC_IPFS_GATEWAYS;
};

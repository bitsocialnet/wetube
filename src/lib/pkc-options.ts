// Pure peer-to-peer browser mode, the same defaults 5chan ships: libp2p runs in the page and HTTP
// routers only point it at peers. No gateway or RPC sits between the viewer and a channel.
const HTTP_ROUTER_URLS = ['https://peers.pleb.bot', 'https://routing.lol', 'https://routerofbitsocial.xyz', 'https://bsotracker.online'];

export const getPeerToPeerOptions = () => ({
  libp2pJsClientsOptions: [{ key: 'libp2pjs' }],
  ipfsGatewayUrls: undefined,
  kuboRpcClientsOptions: undefined,
  pubsubHttpClientsOptions: undefined,
  pubsubKuboRpcClientsOptions: undefined,
  httpRoutersOptions: [...HTTP_ROUTER_URLS],
});

/** Everything goes through the viewer's own Bitsocial node, which can also host channels. */
export const getOwnNodeOptions = (url: string) => ({
  ...getPeerToPeerOptions(),
  libp2pJsClientsOptions: undefined,
  httpRoutersOptions: undefined,
  pkcRpcClientsOptions: [url],
});

/** A node's address as typed, or undefined when it is not one: wss anywhere, ws for this device and the home network. */
export const parseNodeUrl = (value: string): string | undefined => {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return undefined;
  }
  if (url.username || url.password || url.hash) return undefined;
  const isLocal = /^(?:localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/i.test(url.hostname);
  return url.protocol === 'wss:' || (url.protocol === 'ws:' && isLocal) ? url.href : undefined;
};

export const configurePkcOptions = () => {
  window.defaultPkcOptions = { ...window.defaultPkcOptions, ...getPeerToPeerOptions() };
};

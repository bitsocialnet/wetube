// In the default browser mode, HTTP routers help the page's libp2p node find peers.
const HTTP_ROUTER_URLS = [
  'https://peers.pleb.bot',
  'https://routing.lol',
  'https://peers.forumindex.com',
  'https://peers.plebpubsub.xyz',
  'https://routerofbitsocial.xyz',
  'https://bsotracker.online',
];

/** The Kubo RPC API controls a node. Only allow an explicitly configured local app to use its local node. */
export const getLocalKuboUrl = (value: string | undefined, appHostname: string): string | undefined => {
  const loopback = (hostname: string) => ['127.0.0.1', '[::1]', 'localhost'].includes(hostname);
  if (!value || !loopback(appHostname)) return undefined;
  try {
    const url = new URL(value);
    if (!loopback(url.hostname) || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return undefined;
    if (!['/', '/api/v0', '/api/v0/'].includes(url.pathname)) return undefined;
    return `${url.origin}/api/v0`;
  } catch {
    return undefined;
  }
};

export const configurePkcOptions = () => {
  const kubo = getLocalKuboUrl(import.meta.env.VITE_LOCAL_KUBO_RPC_URL, window.location.hostname);
  window.defaultPkcOptions = {
    ...window.defaultPkcOptions,
    libp2pJsClientsOptions: kubo ? undefined : [{ key: 'libp2pjs' }],
    ipfsGatewayUrls: kubo ? [] : undefined,
    kuboRpcClientsOptions: kubo ? [kubo] : undefined,
    pubsubHttpClientsOptions: undefined,
    pubsubKuboRpcClientsOptions: kubo ? [kubo] : undefined,
    httpRoutersOptions: kubo ? [] : [...HTTP_ROUTER_URLS],
  };
};

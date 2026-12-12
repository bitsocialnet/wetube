/** Optional hosting endpoint. Browsing continues to use the viewer's peer-to-peer client. */
export const getForgeRpcUrl = (): string | undefined => {
  const value = import.meta.env.VITE_FORGE_RPC_URL?.trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'wss:' && !(url.protocol === 'ws:' && loopback)) return undefined;
    if (url.username || url.password || url.search || url.hash) return undefined;
    return url.href.replace(/\/+$/, '');
  } catch {
    return undefined;
  }
};

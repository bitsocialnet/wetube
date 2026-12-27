import accountsStore from '@bitsocial/bitsocial-react-hooks/dist/stores/accounts/accounts-store.js';
import { getChannelAddressFromHandle } from './channels';

// Borrow only the transport. The reporter creates a fresh signer and must not stop the shared client.
export async function connectReporter() {
  const { activeAccountId, accounts } = accountsStore.getState();
  const pkc = activeAccountId && accounts[activeAccountId]?.pkc;
  if (!pkc) throw new Error('Client unavailable');
  return { pkc, release: () => undefined };
}

export function pageKind(): string {
  const [, page, section] = location.hash.slice(1).split(/[?#]/, 1)[0].split('/');
  if (!page) return 'Home';
  if (page === 'feed') return 'Feed';
  if (page === 'settings') return 'Settings';
  if (getChannelAddressFromHandle(page)) {
    if (section === 'v') return 'Video';
    if (section === 'post') return 'Post';
    return 'Channel';
  }
  return 'Other';
}

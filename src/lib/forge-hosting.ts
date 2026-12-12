import PKC, { createAnchorIpnsRecord } from '@pkcprotocol/pkc-js';
import { exportAccount, setAccount } from '@bitsocial/bitsocial-react-hooks';
import accountsStore from '@bitsocial/bitsocial-react-hooks/dist/stores/accounts/index.js';
import { getForgeRpcUrl } from './forge-config';

type ForgePkc = Awaited<ReturnType<typeof PKC>>;
type ForgeCommunity = Awaited<ReturnType<ForgePkc['createCommunity']>>;
type ForgeLocalCommunity = Extract<ForgeCommunity, { publishAnchorRecord: unknown }>;
const isHostedCommunity = (community: ForgeCommunity | undefined): community is ForgeLocalCommunity =>
  Boolean(community && 'publishAnchorRecord' in community && typeof community.publishAnchorRecord === 'function');
type HostedChannel = {
  forgeRpcUrl: string;
  title: string;
  anchorPrivateKey: string;
  createdAt: number;
  status: 'pending' | 'ready';
};
type ForgeHosting = { authKeys: Record<string, string>; channels: Record<string, HostedChannel> };
const TIMEOUT_MS = 20_000;
const SPAM_BLOCKER = '@bitsocial/spam-blocker-challenge';

const readHosting = (account: object | undefined): ForgeHosting => {
  const hosting = account && 'forgeHosting' in account ? (account.forgeHosting as Partial<ForgeHosting> | undefined) : undefined;
  return { ...hosting, authKeys: hosting?.authKeys ?? {}, channels: hosting?.channels ?? {} };
};

/** Account exports include the anchor keys; UI callers receive public channel details only. */
export const readHostedChannels = (account: object | undefined): { address: string; title: string }[] =>
  Object.entries(readHosting(account).channels)
    .filter(([, channel]) => channel.status === 'ready')
    .map(([address, { title }]) => ({ address, title }));

const failure = (message = 'The channel host could not complete this request. Please try again.') => new Error(message);

// RPC errors can contain credentials and private settings. Never expose their text or causes to the UI.
const safeRpcError = (error: unknown) => {
  const data = error && typeof error === 'object' && 'data' in error ? error.data : undefined;
  const reason = data && typeof data === 'object' && 'reason' in data ? data.reason : undefined;
  return typeof reason === 'string' && reason.startsWith('Community limit reached')
    ? failure('Community limit reached. Manage your hosting plan to add another channel.')
    : failure();
};

const bounded = async <T>(operation: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => (timer = setTimeout(() => reject(failure('The channel host did not answer. Please try again.')), TIMEOUT_MS))),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

const getAccount = (accountId: string) => {
  const account = accountsStore.getState().accounts?.[accountId];
  if (!account?.signer?.privateKey || !account.signer.address) throw failure('Select an account with a signing key before creating a channel.');
  return account;
};

// Another tab's store may still hold an older account. Read the durable copy through the public API;
// refuse to overwrite its ownership keys instead of importing or hydrating account internals here.
const assertCurrentHosting = async (accountId: string) => {
  const exported: unknown = JSON.parse(await exportAccount(getAccount(accountId).name));
  const persisted = exported && typeof exported === 'object' && 'account' in exported ? exported.account : undefined;
  const account = getAccount(accountId);
  if (
    !persisted ||
    typeof persisted !== 'object' ||
    !('id' in persisted) ||
    persisted.id !== accountId ||
    JSON.stringify(readHosting(persisted)) !== JSON.stringify(readHosting(account))
  ) {
    throw failure('Reload WeTube before creating a channel.');
  }
  return account;
};

// All adapter writes run in one queue. Read again after every network await, retaining newer account fields.
let accountWrites = Promise.resolve();
const updateHosting = (accountId: string, update: (hosting: ForgeHosting) => ForgeHosting) => {
  const write = accountWrites
    .catch(() => {})
    .then(async () => {
      const account = await assertCurrentHosting(accountId);
      await setAccount({ ...account, forgeHosting: update(readHosting(account)) });
    });
  accountWrites = write;
  return write;
};

const bytesToBase64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
const PKCS8_ED25519_PREFIX = [0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20];

const post = async (url: string, body?: unknown) => {
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    if (json && typeof json === 'object' && 'code' in json && json.code === 'antispam_failed') throw failure('Hosting authentication requires an anti-spam check.');
    throw failure('Could not authenticate with the channel host. Please try again.');
  }
  return json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
};

/** Only a public key and a service-bound signature leave this device. */
export const requestForgeCredential = async (forgeRpcUrl: string, privateKey: string): Promise<string> => {
  const origin = new URL(forgeRpcUrl.replace(/^ws(s?):/i, 'http$1:')).origin;
  const { challenge } = await post(`${origin}/auth/key-challenge`);
  if (typeof challenge !== 'string' || !challenge) throw failure('The channel host sent an invalid authentication challenge.');
  const seed = Uint8Array.from(atob(privateKey), (char) => char.charCodeAt(0));
  if (seed.length !== 32) throw failure('This account does not have a supported signing key.');
  const key = await crypto.subtle.importKey('pkcs8', new Uint8Array([...PKCS8_ED25519_PREFIX, ...seed]), { name: 'Ed25519' }, true, ['sign']);
  const { x } = await crypto.subtle.exportKey('jwk', key);
  if (!x) throw failure();
  const publicKey = x.replace(/-/g, '+').replace(/_/g, '/');
  const message = `forge-rpc-credential-v1\nservice: ${origin}\nchallenge: ${challenge}`;
  const signature = bytesToBase64(new Uint8Array(await crypto.subtle.sign('Ed25519', key, new TextEncoder().encode(message))));
  const { authKey } = await post(`${origin}/auth/key-credential`, {
    publicKey: publicKey + '='.repeat((4 - (publicKey.length % 4)) % 4),
    challenge,
    signature,
    label: 'WeTube',
  });
  if (typeof authKey !== 'string' || !authKey) throw failure();
  return authKey;
};

const connect = async (forgeRpcUrl: string, authKey: string) => {
  const pkc = await PKC({ pkcRpcClientsOptions: [`${forgeRpcUrl}/${encodeURIComponent(authKey)}`] });
  // pkc-js errors may carry the authenticated URL. Consume events without logging private data.
  pkc.on('error', () => {});
  try {
    const client = Object.values(pkc.clients.pkcRpcClients)[0];
    if (!client) throw failure();
    if (!client.settings) {
      let cleanup = () => {};
      try {
        await bounded(
          new Promise<void>((resolve, reject) => {
            const onSettings = () => resolve();
            const onError = () => reject(failure());
            cleanup = () => {
              client.removeListener('settingschange', onSettings);
              pkc.removeListener('error', onError);
            };
            client.once('settingschange', onSettings);
            pkc.once('error', onError);
          }),
        );
      } finally {
        cleanup();
      }
    }
    return pkc;
  } catch (error) {
    await pkc.destroy().catch(() => {});
    throw error;
  }
};

const connectAccount = async (forgeRpcUrl: string, accountId: string) => {
  const account = getAccount(accountId);
  const savedAuthKey = readHosting(account).authKeys[forgeRpcUrl];
  if (savedAuthKey) {
    try {
      return await connect(forgeRpcUrl, savedAuthKey);
    } catch {
      /* Refresh a revoked credential once. */
    }
  }
  const authKey = await requestForgeCredential(forgeRpcUrl, getAccount(accountId).signer.privateKey);
  await updateHosting(accountId, (hosting) => ({ ...hosting, authKeys: { ...hosting.authKeys, [forgeRpcUrl]: authKey } }));
  return connect(forgeRpcUrl, authKey);
};

export const getChannelCreateOptions = (title: string, ownerAddress: string) => ({
  title,
  roles: { [ownerAddress]: { role: 'owner' } },
  features: { requirePostLink: true },
  settings: {
    fetchThumbnailUrls: false,
    challenges: [
      {
        name: 'fail',
        options: { error: 'Only the channel owner can post videos here. Anyone can comment and vote.' },
        publicOptions: ['error'],
        exclude: [{ roles: ['owner'] }, { publicationType: { reply: true, vote: true, commentEdit: true, commentModeration: true, communityEdit: true } }],
      },
      // Forge injects its fixed Spam Blocker options; owner-supplied options are rejected.
      { name: SPAM_BLOCKER, exclude: [{ roles: ['owner'] }, { publicationType: { commentModeration: true, communityEdit: true } }] },
    ],
  },
});

const noAnchorRecord = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;
  const data = 'data' in error && error.data && typeof error.data === 'object' ? error.data : undefined;
  return (
    ('code' in error && error.code === 'ERR_UNABLE_TO_DETERMINE_ANCHOR_SEQUENCE') ||
    (data && 'nodeError' in data && data.nodeError === 'ERR_UNABLE_TO_DETERMINE_ANCHOR_SEQUENCE') ||
    ('message' in error && error.message === 'No anchor record has been published for this community; sign sequence 0')
  );
};

const provision = async (forgeRpcUrl: string, accountId: string, title: string) => {
  let pkc: ForgePkc | undefined;
  try {
    await assertCurrentHosting(accountId);
    pkc = await connectAccount(forgeRpcUrl, accountId);
    const ownerAddress: string = getAccount(accountId).signer.address;
    const pending = Object.entries(readHosting(getAccount(accountId)).channels).find(
      ([, channel]) => channel.forgeRpcUrl === forgeRpcUrl && channel.title === title && channel.status === 'pending',
    );
    const anchorSigner = pending ? { address: pending[0], privateKey: pending[1].anchorPrivateKey } : await pkc.createSigner();
    // Persist ownership before createCommunity can send the anchor to the host.
    if (!pending)
      await updateHosting(accountId, (hosting) => ({
        ...hosting,
        channels: {
          ...hosting.channels,
          [anchorSigner.address]: { forgeRpcUrl, title, anchorPrivateKey: anchorSigner.privateKey, createdAt: Date.now(), status: 'pending' },
        },
      }));

    let community: ForgeCommunity | undefined = pending ? await bounded(pkc.createCommunity({ address: anchorSigner.address })) : undefined;
    let created = false;
    if (!isHostedCommunity(community)) {
      community = await bounded(pkc.createCommunity({ ...getChannelCreateOptions(title, ownerAddress), anchor: { publicKey: anchorSigner.address } }));
      created = true;
    }
    if (!isHostedCommunity(community) || community.address !== anchorSigner.address || !community.signer?.address) throw failure();
    if (community.anchorRecordSequence === undefined) {
      let sequence: string | number = 0;
      let persisted = false;
      if (!created) {
        try {
          const prepared = await bounded(community.prepareAnchorPublish());
          persisted = prepared.hasPersistedAnchorRecord;
          sequence = prepared.nextSequence;
        } catch (error) {
          if (!noAnchorRecord(error)) throw error;
        }
      }
      if (!persisted) await bounded(community.publishAnchorRecord(await createAnchorIpnsRecord({ anchorSigner, minterIpnsName: community.signer.address, sequence })));
    }
    // Keep pending on any failure, including a lost RPC response or failed local save, so retries resume it.
    await bounded(community.start());
    await updateHosting(accountId, (hosting) => ({
      ...hosting,
      channels: { ...hosting.channels, [anchorSigner.address]: { ...hosting.channels[anchorSigner.address], status: 'ready' } },
    }));
    return anchorSigner.address;
  } catch (error) {
    // Only our own fixed messages are safe; raw library/server errors may include signing material.
    if (
      error instanceof Error &&
      [
        'Hosting authentication requires an anti-spam check.',
        'Could not authenticate with the channel host. Please try again.',
        'Select an account with a signing key before creating a channel.',
        'The channel host did not answer. Please try again.',
        'This account does not have a supported signing key.',
        'Reload WeTube before creating a channel.',
      ].includes(error.message)
    )
      throw error;
    throw safeRpcError(error);
  } finally {
    await pkc?.destroy().catch(() => {});
  }
};

const inflight = new Map<string, Promise<string>>();
/** Creates only on explicit submission. An unfinished request with the same account, host and title is resumed. */
export const createHostedChannel = ({ title, accountId }: { title: string; accountId: string }): Promise<string> => {
  const forgeRpcUrl = getForgeRpcUrl();
  const normalizedTitle = title.trim();
  if (!forgeRpcUrl) return Promise.reject(failure('Channel hosting is unavailable.'));
  if (!normalizedTitle) return Promise.reject(failure('Enter a channel name.'));
  const key = JSON.stringify([forgeRpcUrl, accountId, normalizedTitle]);
  const existing = inflight.get(key);
  if (existing) return existing;
  // Web Locks are scoped to this origin and cover the complete read/create/save sequence across tabs.
  // Fail closed without them: a tab-local queue cannot protect another tab's channel ownership keys.
  if (!globalThis.navigator?.locks) return Promise.reject(failure('Channel hosting is unavailable in this browser.'));
  const operation = navigator.locks
    .request(`wetube:forge-hosting:${accountId}`, () => provision(forgeRpcUrl, accountId, normalizedTitle))
    .finally(() => inflight.delete(key));
  inflight.set(key, operation);
  return operation;
};

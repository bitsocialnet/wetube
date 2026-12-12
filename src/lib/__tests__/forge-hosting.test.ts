import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHostedChannel, getChannelCreateOptions, readHostedChannels, requestForgeCredential } from '../forge-hosting';

const mocks = vi.hoisted(() => ({
  pkc: vi.fn(),
  anchorRecord: vi.fn(async () => new Uint8Array([7, 7, 7])),
  setAccount: vi.fn(),
  exportAccount: vi.fn(),
  lockRequest: vi.fn(),
  getState: vi.fn(),
  getForgeRpcUrl: vi.fn((): string | undefined => 'wss://host.example'),
}));
vi.mock('@pkcprotocol/pkc-js', () => ({ default: mocks.pkc, createAnchorIpnsRecord: mocks.anchorRecord }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => ({ setAccount: mocks.setAccount, exportAccount: mocks.exportAccount }));
vi.mock('@bitsocial/bitsocial-react-hooks/dist/stores/accounts/index.js', () => ({ default: { getState: mocks.getState } }));
vi.mock('../forge-config', () => ({ getForgeRpcUrl: mocks.getForgeRpcUrl }));

const accountKey = async () => {
  const { privateKey, publicKey } = (await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify'])) as CryptoKeyPair;
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', privateKey));
  return { privateKey: Buffer.from(der.slice(-32)).toString('base64'), publicKey };
};
const jsonResponse = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

type StoredChannel = { title: string; forgeRpcUrl: string; anchorPrivateKey: string; createdAt: number; status: string };
type TestAccount = {
  id: string;
  author: { address: string; displayName: string };
  signer: { address: string; privateKey: string };
  forgeHosting: { authKeys: Record<string, string>; channels: Record<string, StoredChannel> };
  [key: string]: unknown;
};
let accounts: Record<string, TestAccount>;
let persistedAccounts: Record<string, TestAccount>;
let pkc: ReturnType<typeof makePkc>;
let communities: Map<string, ReturnType<typeof makeCommunity>>;

const makeCommunity = (address: string) => {
  const community = {
    address,
    signer: { address: 'minter-public-key' },
    anchorRecordSequence: undefined as string | undefined,
    publishAnchorRecord: vi.fn(async (_bytes: Uint8Array) => {
      community.anchorRecordSequence = '0';
    }),
    prepareAnchorPublish: vi.fn(async () => ({ nextSequence: '5', hasPersistedAnchorRecord: community.anchorRecordSequence !== undefined })),
    start: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
  };
  return community;
};
const makePkc = () =>
  Object.assign(new EventEmitter(), {
    clients: { pkcRpcClients: { host: Object.assign(new EventEmitter(), { settings: { challenges: {} } as object | undefined }) } },
    destroy: vi.fn(async () => {}),
    createSigner: vi.fn(async () => ({ address: 'anchor-public-key', privateKey: 'anchor-private-key' })),
    createCommunity: vi.fn(
      async (options: { address?: string; anchor?: { publicKey: string }; [key: string]: unknown }): Promise<ReturnType<typeof makeCommunity> | { address: string }> => {
        if (options.address) return communities.get(options.address) ?? { address: options.address };
        const address = String(options.anchor?.publicKey);
        // The owning key must be persisted before any host-side creation occurs.
        expect(accounts.alice.forgeHosting.channels[address]?.anchorPrivateKey).toBe('anchor-private-key');
        const community = makeCommunity(address);
        communities.set(address, community);
        return community;
      },
    ),
  });

describe('Forge channel hosting', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    mocks.getForgeRpcUrl.mockReturnValue('wss://host.example');
    const key = await accountKey();
    accounts = {
      alice: {
        id: 'alice',
        name: 'Alice',
        author: { address: 'owner-address', displayName: 'Alice' },
        signer: { address: 'owner-address', privateKey: key.privateKey },
        forgeHosting: { authKeys: { 'wss://host.example': 'fk_saved' }, channels: {} },
      },
    };
    persistedAccounts = accounts;
    mocks.getState.mockImplementation(() => ({ accounts }));
    mocks.setAccount.mockImplementation(async (account: TestAccount) => {
      accounts = { ...accounts, [account.id]: account };
      persistedAccounts = { ...persistedAccounts, [account.id]: account };
    });
    mocks.exportAccount.mockImplementation(async () => JSON.stringify({ account: persistedAccounts.alice }));
    mocks.lockRequest.mockImplementation(async (_name: string, run: () => Promise<string>) => run());
    vi.stubGlobal('navigator', { locks: { request: mocks.lockRequest } });
    communities = new Map();
    pkc = makePkc();
    mocks.pkc.mockResolvedValue(pkc);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => (url.endsWith('/auth/key-challenge') ? jsonResponse(200, { challenge: 'kc.proof' }) : jsonResponse(201, { authKey: 'fk_fresh' }))),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('does nothing when no host, title or signing account is available', async () => {
    mocks.getForgeRpcUrl.mockReturnValue(undefined);
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('unavailable');
    mocks.getForgeRpcUrl.mockReturnValue('wss://host.example');
    await expect(createHostedChannel({ title: ' ', accountId: 'alice' })).rejects.toThrow('Enter a channel name');
    await expect(createHostedChannel({ title: 'Videos', accountId: 'missing' })).rejects.toThrow('Select an account');
    expect(mocks.pkc).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('signs the service-bound authentication challenge without sending private material', async () => {
    const { privateKey, publicKey } = await accountKey();
    await expect(requestForgeCredential('wss://host.example/rpc', privateKey)).resolves.toBe('fk_fresh');
    expect(fetch).toHaveBeenNthCalledWith(1, 'https://host.example/auth/key-challenge', expect.objectContaining({ method: 'POST' }));
    const calls = vi.mocked(fetch).mock.calls;
    const body = JSON.parse(String(calls[1][1]?.body));
    expect(body.label).toBe('WeTube');
    expect(Buffer.from(await crypto.subtle.exportKey('raw', publicKey)).toString('base64')).toBe(body.publicKey);
    expect(
      await crypto.subtle.verify(
        'Ed25519',
        publicKey,
        Buffer.from(body.signature, 'base64'),
        new TextEncoder().encode('forge-rpc-credential-v1\nservice: https://host.example\nchallenge: kc.proof'),
      ),
    ).toBe(true);
    expect(JSON.stringify(calls)).not.toContain(privateKey);
  });

  it('creates and starts the channel with local ownership and WeTube permissions', async () => {
    await expect(createHostedChannel({ title: ' Videos ', accountId: 'alice' })).resolves.toBe('anchor-public-key');
    expect(mocks.pkc).toHaveBeenCalledWith({ pkcRpcClientsOptions: ['wss://host.example/fk_saved'] });
    expect(pkc.createCommunity).toHaveBeenCalledWith({ ...getChannelCreateOptions('Videos', 'owner-address'), anchor: { publicKey: 'anchor-public-key' } });
    const options = pkc.createCommunity.mock.calls[0][0];
    expect(JSON.stringify(options)).not.toContain('anchor-private-key');
    expect(mocks.anchorRecord).toHaveBeenCalledWith({
      anchorSigner: { address: 'anchor-public-key', privateKey: 'anchor-private-key' },
      minterIpnsName: 'minter-public-key',
      sequence: 0,
    });
    const community = communities.get('anchor-public-key')!;
    expect(community.publishAnchorRecord).toHaveBeenCalledWith(new Uint8Array([7, 7, 7]));
    expect(community.start).toHaveBeenCalledOnce();
    expect(pkc.destroy).toHaveBeenCalledOnce();
    expect(readHostedChannels(accounts.alice)).toEqual([{ address: 'anchor-public-key', title: 'Videos' }]);
    expect(accounts.alice.forgeHosting.channels['anchor-public-key'].anchorPrivateKey).toBe('anchor-private-key');
  });

  it('restricts top-level posts to the owner while replies and votes remain spam checked', () => {
    const { features, roles, settings } = getChannelCreateOptions('Videos', 'owner-address');
    expect(features.requirePostLink).toBe(true);
    expect(roles).toEqual({ 'owner-address': { role: 'owner' } });
    expect(settings.fetchThumbnailUrls).toBe(false);
    expect(settings.challenges[0]).toMatchObject({
      name: 'fail',
      exclude: [{ roles: ['owner'] }, { publicationType: { reply: true, vote: true, commentEdit: true, commentModeration: true, communityEdit: true } }],
    });
    expect(settings.challenges[1]).toEqual({
      name: '@bitsocial/spam-blocker-challenge',
      exclude: [{ roles: ['owner'] }, { publicationType: { commentModeration: true, communityEdit: true } }],
    });
  });

  it('preserves account edits made while the network request is pending', async () => {
    const create = pkc.createCommunity.getMockImplementation()!;
    pkc.createCommunity.mockImplementation(async (options) => {
      accounts.alice = { ...accounts.alice, author: { ...accounts.alice.author, displayName: 'Updated Alice' }, newerField: 'keep me' };
      return create(options);
    });
    await createHostedChannel({ title: 'Videos', accountId: 'alice' });
    expect(accounts.alice.author.displayName).toBe('Updated Alice');
    expect(accounts.alice.newerField).toBe('keep me');
  });

  it('does not send the anchor to the host when its backup cannot be saved', async () => {
    mocks.setAccount.mockRejectedValueOnce(new Error('private database details'));
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('could not complete');
    expect(pkc.createCommunity).not.toHaveBeenCalled();
    expect(pkc.destroy).toHaveBeenCalledOnce();
  });

  it('shares concurrent submissions and resumes a failed start at the same address', async () => {
    const create = pkc.createCommunity.getMockImplementation()!;
    pkc.createCommunity.mockImplementation(async (options) => {
      const community = await create(options);
      if ('start' in community && !options.address) community.start.mockRejectedValueOnce({ message: 'rpc error with fk_saved' });
      return community;
    });
    const first = createHostedChannel({ title: 'Videos', accountId: 'alice' });
    const second = createHostedChannel({ title: ' Videos ', accountId: 'alice' });
    expect(second).toBe(first);
    await expect(first).rejects.toThrow('could not complete');
    expect(readHostedChannels(accounts.alice)).toEqual([]);
    expect(accounts.alice.forgeHosting.channels['anchor-public-key'].status).toBe('pending');
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).resolves.toBe('anchor-public-key');
    expect(pkc.createSigner).toHaveBeenCalledOnce();
    expect(pkc.createCommunity).toHaveBeenLastCalledWith({ address: 'anchor-public-key' });
    expect(communities.get('anchor-public-key')!.publishAnchorRecord).toHaveBeenCalledOnce();
  });

  it('recovers a created channel even when its creation response was lost', async () => {
    const create = pkc.createCommunity.getMockImplementation()!;
    pkc.createCommunity.mockImplementationOnce(async (options) => {
      await create(options);
      throw new Error('lost response');
    });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('could not complete');
    const community = communities.get('anchor-public-key')!;
    community.prepareAnchorPublish.mockRejectedValueOnce({ data: { nodeError: 'ERR_UNABLE_TO_DETERMINE_ANCHOR_SEQUENCE' } });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).resolves.toBe('anchor-public-key');
    expect(pkc.createSigner).toHaveBeenCalledOnce();
    expect(pkc.createCommunity.mock.calls.filter(([options]) => options.anchor)).toHaveLength(1);
    expect(community.publishAnchorRecord).toHaveBeenCalledOnce();
  });

  it('recovers an accepted anchor publication whose reply was lost', async () => {
    const create = pkc.createCommunity.getMockImplementation()!;
    pkc.createCommunity.mockImplementationOnce(async (options) => {
      const community = await create(options);
      if ('publishAnchorRecord' in community)
        community.publishAnchorRecord.mockImplementationOnce(async () => {
          throw new Error('lost reply');
        });
      return community;
    });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('could not complete');
    const community = communities.get('anchor-public-key')!;
    community.prepareAnchorPublish.mockResolvedValueOnce({ nextSequence: '5', hasPersistedAnchorRecord: true });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).resolves.toBe('anchor-public-key');
    expect(community.publishAnchorRecord).toHaveBeenCalledOnce();
    expect(community.delete).not.toHaveBeenCalled();
  });

  it('reuses the pending key after the host refused creation, preserving the quota error safely', async () => {
    pkc.createCommunity.mockRejectedValueOnce({
      message: 'Permission denied at wss://host.example/fk_saved',
      data: { reason: 'Community limit reached (maxCommunities=1) fk_saved' },
    });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow(
      /^Community limit reached\. Manage your hosting plan to add another channel\.$/,
    );
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).resolves.toBe('anchor-public-key');
    expect(pkc.createSigner).toHaveBeenCalledOnce();
  });

  it('refreshes a revoked credential and retains concurrent account edits', async () => {
    mocks.pkc.mockRejectedValueOnce(new Error('revoked fk_saved'));
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).resolves.toBe('anchor-public-key');
    expect(accounts.alice.forgeHosting.authKeys['wss://host.example']).toBe('fk_fresh');
    expect(mocks.pkc).toHaveBeenLastCalledWith({ pkcRpcClientsOptions: ['wss://host.example/fk_fresh'] });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('reports an authentication gate without exposing the host response', async () => {
    accounts.alice.forgeHosting.authKeys = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/auth/key-challenge')
          ? jsonResponse(200, { challenge: 'kc.proof' })
          : jsonResponse(403, { code: 'antispam_failed', error: 'secret server details' }),
      ),
    );
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('Hosting authentication requires an anti-spam check.');
    expect(pkc.createSigner).not.toHaveBeenCalled();
  });

  it('never exposes raw RPC errors in user-facing failures', async () => {
    pkc.createCommunity.mockRejectedValueOnce(new Error(`privateKey=${accounts.alice.signer.privateKey} wss://host.example/fk_saved`));
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow(/^The channel host could not complete this request\. Please try again\.$/);
  });

  it('shows only completed channels and returns no key material', () => {
    expect(readHostedChannels(undefined)).toEqual([]);
    expect(readHostedChannels({})).toEqual([]);
    expect(
      readHostedChannels({
        forgeHosting: { channels: { a: { title: 'Videos', status: 'ready', anchorPrivateKey: 'secret' }, b: { title: 'Unfinished', status: 'pending' } } },
      }),
    ).toEqual([{ address: 'a', title: 'Videos' }]);
  });

  it('locks creation per account before reading durable ownership metadata', async () => {
    await createHostedChannel({ title: 'Videos', accountId: 'alice' });
    expect(mocks.lockRequest).toHaveBeenCalledWith('wetube:forge-hosting:alice', expect.any(Function));
    expect(mocks.exportAccount).toHaveBeenCalledWith('Alice');
    expect(mocks.lockRequest.mock.invocationCallOrder[0]).toBeLessThan(mocks.exportAccount.mock.invocationCallOrder[0]);
  });

  it('rejects a stale second tab after the first tab saved another ownership key', async () => {
    mocks.lockRequest.mockImplementationOnce(async (_name: string, run: () => Promise<string>) => {
      persistedAccounts = {
        ...persistedAccounts,
        alice: {
          ...persistedAccounts.alice,
          forgeHosting: {
            ...persistedAccounts.alice.forgeHosting,
            channels: { other: { title: 'Other tab', forgeRpcUrl: 'wss://host.example', anchorPrivateKey: 'other-anchor-secret', createdAt: 1, status: 'ready' } },
          },
        },
      };
      return run();
    });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('Reload WeTube before creating a channel.');
    expect(mocks.pkc).not.toHaveBeenCalled();
    expect(mocks.setAccount).not.toHaveBeenCalled();
    expect(persistedAccounts.alice.forgeHosting.channels.other.anchorPrivateKey).toBe('other-anchor-secret');
  });

  it('checks durable metadata again before saving a newly generated ownership key', async () => {
    pkc.createSigner.mockImplementationOnce(async () => {
      persistedAccounts = {
        ...persistedAccounts,
        alice: {
          ...persistedAccounts.alice,
          forgeHosting: {
            ...persistedAccounts.alice.forgeHosting,
            channels: { other: { title: 'Other tab', forgeRpcUrl: 'wss://host.example', anchorPrivateKey: 'other-anchor-secret', createdAt: 1, status: 'ready' } },
          },
        },
      };
      return { address: 'anchor-public-key', privateKey: 'anchor-private-key' };
    });
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('Reload WeTube before creating a channel.');
    expect(pkc.createCommunity).not.toHaveBeenCalled();
    expect(mocks.setAccount).not.toHaveBeenCalled();
    expect(persistedAccounts.alice.forgeHosting.channels.other.anchorPrivateKey).toBe('other-anchor-secret');
  });

  it('fails closed when the browser cannot lock creation across tabs', async () => {
    vi.stubGlobal('navigator', {});
    await expect(createHostedChannel({ title: 'Videos', accountId: 'alice' })).rejects.toThrow('Channel hosting is unavailable in this browser.');
    expect(mocks.pkc).not.toHaveBeenCalled();
    expect(mocks.setAccount).not.toHaveBeenCalled();
  });
});

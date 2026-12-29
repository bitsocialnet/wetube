import type { Account } from '@bitsocial/bitsocial-react-hooks';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAccessByAddress, setAccess } from '../account-access';
import { AccountKeyChanged, AccountNotSaved, confirmSignUp, continueWithoutEmail, logIn, logOut, pickGuest, restoreAccount, signUp } from '../account-session';

const service = { host: 'rpc.example', api: 'https://rpc.example/v1' };
const { forge, hooks } = vi.hoisted(() => ({
  forge: { discoverAccountService: vi.fn(), logOutOnForge: vi.fn(), signUpOnForge: vi.fn(), verifyForgeAccount: vi.fn(), logInOnForge: vi.fn() },
  hooks: { createAccount: vi.fn(), getEthWalletFromPkcPrivateKey: vi.fn(), importAccount: vi.fn(), setAccount: vi.fn(), setActiveAccount: vi.fn() },
}));
vi.mock('@bitsocial/account-client', async (original) => ({
  ...(await original<object>()),
  discoverAccountService: forge.discoverAccountService,
  logOutOnForge: forge.logOutOnForge,
}));
vi.mock('../account-service', () => ({ signUpOnForge: forge.signUpOnForge, verifyForgeAccount: forge.verifyForgeAccount, logInOnForge: forge.logInOnForge }));
vi.mock('@bitsocial/bitsocial-react-hooks', () => hooks);

const failure = (code: string) => Object.assign(new Error(code), { code });
const account = (address: string, name = address) =>
  ({
    id: address,
    name,
    version: 8,
    signer: { address, privateKey: `key of ${address}` },
    author: { address },
    // A signer's address stands for its key in these tests.
    pkc: { createSigner: async ({ privateKey }: { privateKey: string }) => ({ address: `address of ${privateKey}`, privateKey }) },
  }) as unknown as Account;
const viewer = account('viewer');
const form = { email: ' Viewer@Example.com ', password: 'correct horse battery', host: 'rpc.example' };
const start = () => ({ ...form, solve: vi.fn(async () => 'solved'), signal: new AbortController().signal, onSending: vi.fn() });

beforeEach(() => {
  vi.resetAllMocks();
  for (const address of Object.keys(getAccessByAddress())) setAccess(address, undefined);
  forge.discoverAccountService.mockResolvedValue(service);
  forge.logOutOnForge.mockResolvedValue(undefined);
  // As the hooks do, which put the whole account in the message.
  hooks.importAccount.mockImplementation(async (json: string) => {
    const { account } = JSON.parse(json);
    if (!account?.id || !account.name) throw new Error(`failed ${json}`);
    return account;
  });
});

describe('signUp', () => {
  it('registers the key this browser already uses', async () => {
    forge.signUpOnForge.mockResolvedValue({ authKey: 'token' });
    await signUp(viewer, start());
    expect(forge.signUpOnForge).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'viewer@example.com', accountPrivateKey: 'key of viewer', turnstileToken: undefined }),
    );
    expect(getAccessByAddress()).toEqual({ viewer: { service, email: 'viewer@example.com', token: 'token' } });
  });

  it('sends the answer to the check the service asks for', async () => {
    forge.discoverAccountService.mockResolvedValue({ ...service, antispam: { type: 'turnstile', sitekey: 'site' } });
    forge.signUpOnForge.mockResolvedValue({ authKey: 'token' });
    const request = start();
    await signUp(viewer, request);
    expect(request.solve).toHaveBeenCalledWith('site');
    expect(forge.signUpOnForge).toHaveBeenCalledWith(expect.objectContaining({ turnstileToken: 'solved' }));
  });

  it('sends nothing once it was called off during the check', async () => {
    const controller = new AbortController();
    forge.discoverAccountService.mockResolvedValue({ ...service, antispam: { type: 'turnstile', sitekey: 'site' } });
    const request = { ...start(), signal: controller.signal, solve: async () => (controller.abort(), 'solved') };
    await expect(signUp(viewer, request)).rejects.toThrow();
    expect(request.onSending).not.toHaveBeenCalled();
    expect(forge.signUpOnForge).not.toHaveBeenCalled();
  });

  it('waits for the emailed code with the same key, then logs in', async () => {
    forge.signUpOnForge.mockRejectedValue(failure('email_unverified'));
    await expect(signUp(viewer, start())).rejects.toMatchObject({ code: 'email_unverified' });
    expect(getAccessByAddress().viewer).toMatchObject({ email: 'viewer@example.com', pending: true });
    forge.verifyForgeAccount.mockResolvedValue({ authKey: 'token' });
    await confirmSignUp(viewer, { password: form.password, code: '123456' });
    expect(forge.verifyForgeAccount).toHaveBeenCalledWith(expect.objectContaining({ email: 'viewer@example.com', code: '123456', accountPrivateKey: 'key of viewer' }));
    expect(getAccessByAddress().viewer).toEqual({ service, email: 'viewer@example.com', token: 'token' });
  });

  it('takes over an email from a sign-up that another key never finished', async () => {
    setAccess('abandoned', { service, email: 'viewer@example.com', pending: true, local: true });
    forge.signUpOnForge.mockResolvedValue({ authKey: 'token' });
    await signUp(viewer, start());
    expect(getAccessByAddress()).toEqual({ abandoned: { local: true }, viewer: { service, email: 'viewer@example.com', token: 'token' } });
  });

  it('refuses a second key for an email this browser already has an account for', async () => {
    setAccess('earlier', { service, email: 'viewer@example.com' });
    await expect(signUp(viewer, start())).rejects.toMatchObject({ code: 'email_taken' });
    expect(forge.signUpOnForge).not.toHaveBeenCalled();
  });
});

describe('logIn', () => {
  beforeEach(() => forge.logInOnForge.mockResolvedValue({ authKey: 'token', privateKey: 'restored' }));

  it('switches to the account the email opens', async () => {
    await logIn(viewer, form);
    expect(hooks.setActiveAccount).toHaveBeenCalledWith('Account address of restored');
    expect(getAccessByAddress()).toEqual({ 'address of restored': { service, email: 'viewer@example.com', token: 'token' } });
  });

  it('changes nothing until the viewer accepts a different key for an email it knows', async () => {
    setAccess('earlier', { service, email: 'viewer@example.com' });
    const refused = await logIn(viewer, form).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(AccountKeyChanged);
    expect(refused).toMatchObject({ earlierAddress: 'earlier', address: 'address of restored' });
    expect(hooks.importAccount).not.toHaveBeenCalled();
    expect(forge.logOutOnForge).toHaveBeenCalledWith(service, 'token');
    await logIn(viewer, { ...form, acceptedAddress: 'address of restored' });
    expect(Object.keys(getAccessByAddress())).toEqual(['address of restored']);
  });

  it('ends the sessions it replaces, and no other', async () => {
    const email = 'viewer@example.com';
    setAccess('address of restored', { service, email, token: 'replaced' });
    setAccess('earlier', { service, email, token: 'earlier' });
    setAccess('someone else', { service, email: 'other@example.com', token: 'kept' });
    await logIn(viewer, { ...form, acceptedAddress: 'address of restored' });
    expect(forge.logOutOnForge.mock.calls).toEqual([
      [service, 'replaced'],
      [service, 'earlier'],
    ]);
    expect(getAccessByAddress()).toEqual({
      'address of restored': { service, email, token: 'token' },
      'someone else': { service, email: 'other@example.com', token: 'kept' },
    });
  });

  it('ends the session when the account cannot be saved', async () => {
    hooks.importAccount.mockRejectedValue(new Error('failed with the key: restored'));
    const refused = await logIn(viewer, form).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(AccountNotSaved);
    expect(String(refused)).not.toContain('restored');
    expect(forge.logOutOnForge).toHaveBeenCalledWith(service, 'token');
    expect(getAccessByAddress()).toEqual({});
  });
});

describe('logOut', () => {
  it('browses on with an unused account and remembers the email, not the session', async () => {
    setAccess('viewer', { service, email: 'viewer@example.com', token: 'token' });
    await logOut(viewer, [viewer]);
    expect(hooks.createAccount).toHaveBeenCalledWith('Guest');
    expect(hooks.setActiveAccount).toHaveBeenCalledWith('Guest');
    expect(getAccessByAddress()).toEqual({ viewer: { service, email: 'viewer@example.com' } });
    expect(forge.logOutOnForge).toHaveBeenCalledWith(service, 'token');
  });

  it('ends the session when no other account can be stored', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    hooks.createAccount.mockRejectedValue(new Error('storage unavailable'));
    setAccess('viewer', { service, email: 'viewer@example.com', token: 'token' });
    await logOut(viewer, [viewer]);
    expect(getAccessByAddress()).toEqual({ viewer: { service, email: 'viewer@example.com' } });
    expect(forge.logOutOnForge).toHaveBeenCalledWith(service, 'token');
  });

  it('reuses a guest nobody signed up with', () => {
    const accounts = [viewer, account('a', 'Guest'), account('b', 'Guest 2')];
    expect(pickGuest(accounts, {})).toEqual({ name: 'Guest', exists: true });
    expect(pickGuest(accounts, { a: {} })).toEqual({ name: 'Guest 2', exists: true });
    expect(pickGuest(accounts, { a: {}, b: {} })).toEqual({ name: 'Guest 3', exists: false });
  });
});

it('lets an account stay in this browser under a name', async () => {
  await continueWithoutEmail(viewer, ' Ada ');
  expect(hooks.setAccount).toHaveBeenCalledWith(expect.objectContaining({ author: { address: 'viewer', displayName: 'Ada' } }));
  expect(getAccessByAddress()).toEqual({ viewer: { local: true } });
});

it('gives up a sign-up that still waits for its code when its owner continues without email', async () => {
  forge.signUpOnForge.mockRejectedValue(failure('email_unverified'));
  await expect(signUp(viewer, start())).rejects.toThrow('email_unverified');
  await continueWithoutEmail(viewer, 'Ada');
  expect(getAccessByAddress()).toEqual({ viewer: { local: true } });
});

describe('restoreAccount', () => {
  it('takes the plain key another Bitsocial app exported', async () => {
    const key = 'A'.repeat(43);
    await restoreAccount(viewer, [viewer], `${key}\n`);
    expect(hooks.setActiveAccount).toHaveBeenCalledWith(`Account address of ${key}=`);
    expect(getAccessByAddress()).toEqual({ [`address of ${key}=`]: { local: true } });
  });

  it('takes a backup from WeTube and keeps a login the account has here', async () => {
    setAccess('other', { service, email: 'viewer@example.com', token: 'token' });
    await restoreAccount(viewer, [viewer], JSON.stringify({ account: account('other') }));
    expect(hooks.setActiveAccount).toHaveBeenCalledWith('other');
    expect(getAccessByAddress().other.token).toBe('token');
  });

  it('refuses any other file', async () => {
    await expect(restoreAccount(viewer, [viewer], 'not a key')).rejects.toMatchObject({ code: 'invalid_key' });
  });
});

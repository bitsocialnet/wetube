import { discoverAccountService, getForgeAccountErrorCode, logOutOnForge, normalizeBareKey, normalizeEmail, type AccountService } from '@bitsocial/account-client';
import { createAccount, getEthWalletFromPkcPrivateKey, importAccount, setAccount, setActiveAccount, type Account } from '@bitsocial/bitsocial-react-hooks';
import { findAddressForEmail, getAccessByAddress, setAccess } from './account-access';
import { logInOnForge, signUpOnForge, verifyForgeAccount } from './account-service';
import { downloadText } from './download';

/** The email opens another key than the one this browser used it with, so its owner decides before anything changes. */
export class AccountKeyChanged extends Error {
  constructor(
    readonly earlierAddress: string,
    readonly address: string,
  ) {
    super('This email is linked to a different key.');
  }
}

/**
 * This browser could not store the account. It carries no cause: the hooks' message can hold the private key, which
 * has no place in a console.
 */
export class AccountNotSaved extends Error {}

const withCode = (code: string) => Object.assign(new Error(code), { code });
const revoke = (service: AccountService, token: string) => logOutOnForge(service, token).catch(() => {});

/** The address of an account's key. Its author address can be a name. */
export const getKeyAddress = (account: Account): string => account.signer?.address ?? account.author?.address ?? '';

/**
 * Remembers a login. Any other key this browser noted for the email no longer belongs to it. Sessions this replaces
 * end at the service too, because nothing here could end them later.
 */
const saveLogin = (address: string, login: { service: AccountService; email: string; token: string }) => {
  for (const [other, { service, email, token, local }] of Object.entries(getAccessByAddress())) {
    if (other !== address && (service?.host !== login.service.host || email !== login.email)) continue;
    if (service && token && token !== login.token) void revoke(service, token);
    if (other !== address) setAccess(other, local && { local });
  }
  setAccess(address, login);
};

interface Credentials {
  email: string;
  password: string;
  host: string;
}

/**
 * Creates an account for the key this browser already uses, so earlier comments stay with it. Rejects with
 * `email_unverified` when the service emailed a code: confirmSignUp() finishes with the same email and password.
 */
export const signUp = async (
  account: Account,
  {
    email: input,
    password,
    host,
    solve,
    signal,
    onSending,
  }: Credentials & {
    /** Answers the service's check against bots and returns its token. */
    solve: (sitekey: string) => Promise<string>;
    /** Calls the sign-up off, until onSending says that it is on its way. */
    signal: AbortSignal;
    onSending: () => void;
  },
) => {
  const address = getKeyAddress(account);
  const email = normalizeEmail(input);
  const service = await discoverAccountService(host, signal);
  const known = findAddressForEmail(getAccessByAddress(), service.host, email);
  // This browser holds the key of that email's account, so a second one would only hide it.
  if (known && known !== address) throw withCode('email_taken');
  if (service.antispam && service.antispam.type !== 'turnstile') throw withCode('unsupported_antispam');
  const turnstileToken = service.antispam ? await solve(service.antispam.sitekey) : undefined;
  signal.throwIfAborted();
  onSending();
  try {
    const { authKey } = await signUpOnForge({ service, email, password, accountPrivateKey: account.signer.privateKey, turnstileToken });
    saveLogin(address, { service, email, token: authKey });
  } catch (error) {
    if (getForgeAccountErrorCode(error) === 'email_unverified') setAccess(address, { ...getAccessByAddress()[address], service, email, token: undefined, pending: true });
    throw error;
  }
};

export const confirmSignUp = async (account: Account, { password, code }: { password: string; code: string }) => {
  const address = getKeyAddress(account);
  const { service, email, pending } = getAccessByAddress()[address] ?? {};
  if (!service || !email || !pending) throw withCode('request_failed');
  const { authKey } = await verifyForgeAccount({ service, email, password, code, accountPrivateKey: account.signer.privateKey });
  saveLogin(address, { service, email, token: authKey });
};

// The hooks return the account that already has the key, if there is one.
const openKey = async (active: Account, privateKey: string, beforeSwitch?: (address: string) => void) => {
  const signer = await active.pkc.createSigner({ privateKey, type: 'ed25519' });
  beforeSwitch?.(signer.address);
  const eth = await getEthWalletFromPkcPrivateKey(privateKey);
  const restored = await importAccount(
    JSON.stringify({
      account: {
        // Required, and replaced by the hooks.
        id: crypto.randomUUID(),
        name: `Account ${signer.shortAddress ?? signer.address}`,
        version: active.version,
        // Whether a restored key served as a wallet before the hooks derived wallets from it is unknown.
        ethWalletDerivation: 'hkdf-v1',
        signerSeedExposed: true,
        createdAt: Math.floor(Date.now() / 1000),
        signer,
        author: { address: signer.address, ...(eth && { wallets: { eth } }) },
      },
    }),
  );
  await setActiveAccount(restored.name);
  return signer.address as string;
};

/** Opens an account on this browser. The one in use stays in the list in the settings. */
export const logIn = async (
  active: Account,
  { email: input, password, host, mfaCode, acceptedAddress }: Credentials & { mfaCode?: string; acceptedAddress?: string },
) => {
  const email = normalizeEmail(input);
  const service = await discoverAccountService(host);
  const { authKey, privateKey } = await logInOnForge({ service, email, password, ...(mfaCode && { mfaCode }) });
  try {
    const earlier = findAddressForEmail(getAccessByAddress(), service.host, email);
    const address = await openKey(active, privateKey, (opened) => {
      if (earlier && earlier !== opened && acceptedAddress !== opened) throw new AccountKeyChanged(earlier, opened);
    });
    saveLogin(address, { service, email, token: authKey });
  } catch (error) {
    await revoke(service, authKey);
    throw error instanceof AccountKeyChanged ? error : new AccountNotSaved();
  }
};

/** Lets an account comment and vote without an email. It stays in this browser. */
export const continueWithoutEmail = async (account: Account, displayName: string) => {
  await setDisplayName(account, displayName);
  const address = getKeyAddress(account);
  // This gives up a sign-up that still waits for its code. No account exists for it yet.
  if (getAccessByAddress()[address]?.pending) setAccess(address, undefined);
  keepInBrowser(address);
};

export const keepInBrowser = (address: string) => {
  const access = getAccessByAddress()[address];
  if (!access?.token) setAccess(address, { ...access, local: true });
};

export const setDisplayName = (account: Account, displayName: string) =>
  setAccount({ ...account, author: { ...account.author, displayName: displayName.trim() || undefined } });

const GUEST_NAME = /^Guest(?: \d+)?$/;
/** The unused account to browse with after logging out, or the name for a new one. */
export const pickGuest = (accounts: Account[], used: Record<string, unknown>) => {
  const guests = accounts.filter(({ name }) => GUEST_NAME.test(name ?? ''));
  const unused = guests.find((account) => !used[getKeyAddress(account)]);
  if (unused) return { name: unused.name as string, exists: true };
  const names = new Set(guests.map(({ name }) => name));
  let number = 1;
  while (names.has(number === 1 ? 'Guest' : `Guest ${number}`)) number++;
  return { name: number === 1 ? 'Guest' : `Guest ${number}`, exists: false };
};

/** Ends the session here and at the service. The account stays in this browser's list and asks to log in again. */
export const logOut = async (account: Account, accounts: Account[]) => {
  const address = getKeyAddress(account);
  const { service, email, token } = getAccessByAddress()[address] ?? {};
  if (!service || !token) return;
  // The session ends even if this browser cannot store another account to browse with.
  try {
    const guest = pickGuest(accounts, getAccessByAddress());
    if (!guest.exists) await createAccount(guest.name);
    await setActiveAccount(guest.name);
  } catch {
    console.warn('Could not switch to an unused account');
  }
  setAccess(address, { service, email });
  await revoke(service, token);
};

/** Downloads the private key as the plain text every Bitsocial app can import. */
export const downloadAccountKey = (account: Account) =>
  downloadText(`bitsocial-${getKeyAddress(account).slice(0, 12)}.txt`, normalizeBareKey(account.signer.privateKey).replace(/=+$/, ''), 'text/plain');

/** Restores an account from a file: a backup from WeTube, or a key from any Bitsocial app. */
export const restoreAccount = async (active: Account, accounts: Account[], file: string) => {
  const text = file.trim();
  if (!text.startsWith('{')) {
    keepInBrowser(await openKey(active, normalizeBareKey(text)));
    return;
  }
  const known = new Set(accounts.map(({ id }) => id));
  const imported = (await importAccount(text)) as Account | undefined;
  const restored = imported ?? accounts.find(({ id }) => !known.has(id));
  if (!restored?.name) return;
  await setActiveAccount(restored.name);
  keepInBrowser(getKeyAddress(restored));
};

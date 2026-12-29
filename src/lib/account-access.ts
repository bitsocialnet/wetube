import type { AccountService } from '@bitsocial/account-client';
import { createLocalStore } from './local-store';

/**
 * How the viewer may use an account of this browser. The key itself stays with the hooks' account, and the
 * password is never stored. Kept apart from that account so that a backup file never carries a login.
 */
export interface AccountAccess {
  /** The account service and the email it knows this key by. They stay after logging out. */
  service?: AccountService;
  email?: string;
  /** The session. With it, the account is logged in. */
  token?: string;
  /** Signed up, but the code from the email has not been entered, so the account does not exist yet. */
  pending?: true;
  /** Its owner chose to use it in this browser only, or brought its key. */
  local?: true;
}

/** By the account's key address, which stays the same when its author address becomes a name. */
export type AccessByAddress = Record<string, AccountAccess>;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 512;

const parseService = (value: unknown): AccountService | undefined => {
  if (!isObject(value) || !isText(value.host) || !isText(value.api)) return undefined;
  const { host, api, node, settings } = value;
  return { host, api, ...(isText(node) && { node }), ...(isText(settings) && { settings }) };
};

const parseAccess = (value: unknown): AccountAccess | undefined => {
  if (!isObject(value)) return undefined;
  const service = parseService(value.service);
  const known = service && isText(value.email) ? { service, email: value.email } : undefined;
  const access: AccountAccess = {
    ...known,
    ...(known && isText(value.token) && { token: value.token }),
    ...(known && !isText(value.token) && value.pending === true && { pending: true as const }),
    ...(value.local === true && { local: true as const }),
  };
  return Object.keys(access).length > 0 ? access : undefined;
};

export const parseAccessByAddress = (stored: unknown): AccessByAddress =>
  isObject(stored)
    ? Object.fromEntries(
        Object.entries(stored).flatMap(([address, value]): [string, AccountAccess][] => {
          const access = parseAccess(value);
          return access ? [[address, access]] : [];
        }),
      )
    : {};

const store = createLocalStore('wetube:accounts', parseAccessByAddress);

export const getAccessByAddress = store.get;
export const subscribeAccess = store.subscribe;
export const setAccess = (address: string, access: AccountAccess | undefined) => {
  const { [address]: _previous, ...others } = store.get();
  store.set(access ? { ...others, [address]: access } : others);
};

/** The key this browser used an email with at a service. A sign-up without its code proves nothing about the email. */
export const findAddressForEmail = (accounts: AccessByAddress, host: string, email: string) =>
  Object.keys(accounts).find((address) => accounts[address].service?.host === host && accounts[address].email === email && !accounts[address].pending);

/** Whether an account can comment and vote, or its owner has to sign up, log in or choose this browser first. */
export const mayPublish = (access: AccountAccess | undefined, { hasService, hasOwnNode }: { hasService: boolean; hasOwnNode: boolean }) =>
  !hasService || hasOwnNode || Boolean(access?.token || access?.local);

/** What to ask someone who cannot publish yet: an account that was logged out logs in again. */
export const getStartMode = (access: AccountAccess | undefined): 'signup' | 'login' => (access?.email && !access.pending && !access.token ? 'login' : 'signup');

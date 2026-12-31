import { accountClient } from '@bitsocial/account-client';
import i18next, { type TFunction } from 'i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import en from '../../../public/translations/en/default.json';
import { getErrorText } from '../account-errors';
import { getNodeErrorText } from '../node-errors';

let t: TFunction;
beforeAll(async () => {
  t = await i18next.createInstance().init({ lng: 'en', resources: { en: { translation: en } } });
});
afterEach(() => vi.unstubAllGlobals());

const noon = Date.UTC(2027, 0, 15, 12) / 1000;
// Noon in UTC is the next day already in some places.
const day = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' }).format(noon * 1000);
// One second more than a date can hold.
const never = 8_640_000_000_001;
const api = 'https://accounts.example/v1';

/** What signing up fails with when the service answers like this, through the real client. */
const refuse = async (status: number, body: object) => {
  vi.stubGlobal('fetch', async (url: string) =>
    url === `${api}/challenge` ? Response.json({ challenge: 'one', expiresAt: Date.now() + 60_000 }) : Response.json(body, { status }),
  );
  const { signUpOnForge } = accountClient('wetube', async () => ({ publicKey: 'A'.repeat(43) + '=', signature: 'A'.repeat(86) + '==' }));
  return signUpOnForge({
    service: { host: 'accounts.example', api },
    email: 'viewer@example.com',
    password: 'correct horse battery',
    accountPrivateKey: 'A'.repeat(43),
  }).then(
    () => undefined,
    (error: unknown) => error,
  );
};

describe('a sign-up the service refuses', () => {
  it.each([
    [
      403,
      { error: 'connection_restricted', message: 'private', connectionType: 'vpn' },
      'New accounts cannot be created over a VPN, proxy, iCloud Private Relay or datacenter connection. Turn it off and try again; after that you can log in from any connection.',
    ],
    [503, { error: 'connection_check_unavailable', message: 'private' }, 'The connection check is not available right now. Try again in a few minutes.'],
    [
      429,
      { error: 'address_limit', message: 'private', retryAt: noon },
      `This connection has reached its limit of new accounts. Log in to an account you have, or try again after ${day}.`,
    ],
    [
      429,
      { error: 'address_limit', message: 'private', retryAt: never },
      'This connection has reached its limit of new accounts. Log in to an account you have, or try again later.',
    ],
    [429, { error: 'address_limit', message: 'private' }, 'This connection has reached its limit of new accounts. Log in to an account you have, or try again later.'],
    [500, { error: 'something_new', message: 'private' }, "The account service can't be reached right now. Try again later."],
  ])('says why: %i %o', async (status, body, text) => {
    expect(getErrorText(t, await refuse(status, body), 'en')).toBe(text);
  });
});

describe('a channel the node refuses', () => {
  // The hooks pass on what pkc-js makes of a JSON-RPC error.
  const refusal = (data: object) => Object.assign(new Error('Conflict'), { code: -32004, data });

  it('says when the node has room for free channels again', () => {
    const text = getNodeErrorText(t, refusal({ reason: 'private', limit: 'newFreeCommunitiesPerDay', retryAt: noon }), 'en');
    expect(text).toBe(
      `This node has reached its daily limit of new free channels. Try again after ${new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(noon * 1000)}.`,
    );
  });

  it('leaves every other failure as it was', () => {
    expect(getNodeErrorText(t, refusal({ reason: 'private', limit: 'maxHostedCommunities' }), 'en')).toBe('Conflict');
    expect(getNodeErrorText(t, refusal({ reason: 'private', limit: 'newFreeCommunitiesPerDay', retryAt: never }), 'en')).toBe('Conflict');
    expect(getNodeErrorText(t, new Error(''), 'en')).toBe("Couldn't publish. Try again.");
  });
});

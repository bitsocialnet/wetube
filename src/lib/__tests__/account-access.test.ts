import { describe, expect, it } from 'vitest';
import { findAddressForEmail, getStartMode, mayPublish, parseAccessByAddress } from '../account-access';
import { getAccountServiceHost } from '../account-service';

const service = { host: 'rpc.example', api: 'https://rpc.example/bitsocial-account/v1' };
const email = 'viewer@example.com';
const visitor = { hasService: true, hasOwnNode: false };

describe('getAccountServiceHost', () => {
  it('is Forge RPC unless the build names another service or turns accounts off', () => {
    expect(getAccountServiceHost(undefined)).toBe('rpc.bitsocialforge.com');
    expect(getAccountServiceHost(' ')).toBe('rpc.bitsocialforge.com');
    expect(getAccountServiceHost('ws://127.0.0.1:9876')).toBe('127.0.0.1:9876');
    expect(getAccountServiceHost('accounts.example')).toBe('accounts.example');
    expect(getAccountServiceHost('off')).toBeUndefined();
    expect(getAccountServiceHost('https://')).toBeUndefined();
  });
});

describe('parseAccessByAddress', () => {
  it('keeps what it understands and drops the rest', () => {
    const stored = {
      loggedIn: { service: { ...service, antispam: { type: 'turnstile', sitekey: 'x' } }, email, token: 'secret', pending: true, unknown: 1 },
      waiting: { service, email, pending: true },
      loggedOut: { service, email },
      local: { local: true, token: 'without a service' },
      broken: { service: { host: 'rpc.example' }, email, token: 'secret' },
      empty: 'text',
    };
    expect(parseAccessByAddress(stored)).toEqual({
      loggedIn: { service, email, token: 'secret' },
      waiting: { service, email, pending: true },
      loggedOut: { service, email },
      local: { local: true },
    });
    for (const nothing of [null, [], 'text', 3]) expect(parseAccessByAddress(nothing)).toEqual({});
  });
});

describe('mayPublish', () => {
  it('asks a new visitor for an account, but nobody who has one, chose this browser or runs a node', () => {
    expect(mayPublish(undefined, visitor)).toBe(false);
    expect(mayPublish({ service, email }, visitor)).toBe(false);
    expect(mayPublish({ service, email, pending: true }, visitor)).toBe(false);
    expect(mayPublish({ service, email, token: 'secret' }, visitor)).toBe(true);
    expect(mayPublish({ local: true }, visitor)).toBe(true);
    expect(mayPublish(undefined, { ...visitor, hasOwnNode: true })).toBe(true);
  });

  it('asks nobody in a build without accounts', () => {
    expect(mayPublish(undefined, { ...visitor, hasService: false })).toBe(true);
  });
});

it('sends an account that was logged out to the log-in form, and everyone else to sign-up', () => {
  expect(getStartMode({ service, email })).toBe('login');
  expect(getStartMode({ service, email, pending: true })).toBe('signup');
  expect(getStartMode({ local: true })).toBe('signup');
  expect(getStartMode(undefined)).toBe('signup');
});

it('finds the key an email was used with, at the same service only', () => {
  const accounts = { key: { service, email } };
  expect(findAddressForEmail(accounts, 'rpc.example', email)).toBe('key');
  expect(findAddressForEmail(accounts, 'other.example', email)).toBeUndefined();
  expect(findAddressForEmail(accounts, 'rpc.example', 'someone@example.com')).toBeUndefined();
  expect(findAddressForEmail({ key: { service, email, pending: true } }, 'rpc.example', email)).toBeUndefined();
});

import { afterEach, expect, it, vi } from 'vitest';
import { connectReporter, pageKind } from '../report-client';

const getState = vi.hoisted(() => vi.fn());
vi.mock('@bitsocial/bitsocial-react-hooks/dist/stores/accounts/accounts-store.js', () => ({ default: { getState } }));

it('borrows only the current transport and leaves it running after reporting', async () => {
  const pkc = { destroy: vi.fn() };
  getState.mockReturnValue({ activeAccountId: 'current', accounts: { other: { pkc: {} }, current: { pkc, signer: { address: 'private' } } } });
  const client = await connectReporter();
  expect(client.pkc).toBe(pkc);
  expect(client).not.toHaveProperty('signer');
  client.release();
  expect(pkc.destroy).not.toHaveBeenCalled();
});

it('does not fall back to another account while the current account loads', async () => {
  getState.mockReturnValue({ activeAccountId: 'pending', accounts: { other: { pkc: {} } } });
  await expect(connectReporter()).rejects.toThrow();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  ['#/@private.bso/v/secret-cid?start=19', 'Video'],
  ['#/@private.bso/post/secret-cid', 'Post'],
  ['#/@private.bso/search?query=private', 'Channel'],
  ['#/feed/watch-later', 'Feed'],
  ['#/unknown-private-path', 'Other'],
])('includes only the page category for %s', (hash, kind) => {
  vi.stubGlobal('location', { hash });
  expect(pageKind()).toBe(kind);
});

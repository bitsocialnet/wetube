import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSourceAvailabilityStore } from '../source-availability-store';

afterEach(() => vi.unstubAllGlobals());

const HOST = 'https://host.example/video';
const stubHost = (...replies: (number | Error)[]) => {
  const host = vi.fn<(url: string) => Promise<Response>>();
  for (const reply of replies) {
    if (typeof reply === 'number') host.mockResolvedValueOnce(new Response(null, { status: reply }));
    else host.mockRejectedValueOnce(reply);
  }
  vi.stubGlobal('fetch', host);
  return host;
};

describe('source availability', () => {
  it.each([
    [200, 'available'],
    [404, 'unavailable'],
    [401, 'unavailable'],
    [429, undefined],
    [503, undefined],
    [new TypeError('Failed to fetch'), 'unreachable'],
  ])('reads %s as %s', async (reply, answer) => {
    stubHost(reply);
    const store = createSourceAvailabilityStore();
    await store.getState().ask(HOST);
    expect(store.getState().answers[HOST]).toBe(answer);
  });

  it('asks a host once, also while its answer is on the way', async () => {
    const host = stubHost(200);
    const { getState } = createSourceAvailabilityStore();
    await Promise.all([getState().ask(HOST), getState().ask(HOST)]);
    await getState().ask(HOST);
    expect(host).toHaveBeenCalledTimes(1);
  });

  it('asks again after no answer, and when the viewer tries the source again', async () => {
    const host = stubHost(new TypeError('Failed to fetch'), 404, 200);
    const { getState } = createSourceAvailabilityStore();
    await getState().ask(HOST);
    const second = getState().ask(HOST);
    expect(getState().answers[HOST]).toBeUndefined();
    await second;
    expect(getState().answers[HOST]).toBe('unavailable');
    getState().forget(HOST);
    await getState().ask(HOST);
    expect(getState().answers[HOST]).toBe('available');
    expect(host).toHaveBeenCalledTimes(3);
  });
});

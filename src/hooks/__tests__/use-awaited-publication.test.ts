import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Challenge, ChallengeVerification } from '@bitsocial/bitsocial-react-hooks';
import { useChallengesStore } from '../../stores/use-challenges-store';
import { PublicationAbandoned, useAwaitedPublication } from '../use-awaited-publication';

vi.mock('@bitsocial/bitsocial-react-hooks', () => ({}));

const getHook = () => {
  const rendered = vi.fn<(hook: ReturnType<typeof useAwaitedPublication>) => void>();
  const Form = () => {
    rendered(useAwaitedPublication());
    return null;
  };
  renderToStaticMarkup(createElement(Form));
  return rendered.mock.calls[0][0];
};
const refused = { challengeSuccess: false } as ChallengeVerification;
const accepted = { challengeSuccess: true } as ChallengeVerification;

describe('useAwaitedPublication', () => {
  it('keeps waiting while the hooks publish again after a refused answer', async () => {
    const { callbacks, wait } = getHook();
    const cid = wait(async () => {});
    await callbacks.onChallengeVerification(refused, undefined, { isRetrying: true });
    await callbacks.onChallengeVerification(accepted, { cid: 'video' }, { isRetrying: false });
    await expect(cid).resolves.toBe('video');
  });

  it("rejects with the channel's reason once it has refused for good", async () => {
    const { callbacks, wait } = getHook();
    const cid = wait(async () => {});
    await callbacks.onChallengeVerification({ ...refused, reason: 'Only the owner posts here' }, undefined, { isRetrying: false });
    await expect(cid).rejects.toThrow('Only the owner posts here');
  });

  it('tells a closed question apart from a refusal without a reason', async () => {
    const { callbacks, wait } = getHook();
    const add = vi.spyOn(useChallengesStore.getState(), 'add').mockReturnValue(undefined);
    const closed = wait(async () => {});
    await callbacks.onChallenge({} as Challenge);
    await Promise.all([expect(closed).rejects.toBeInstanceOf(PublicationAbandoned), add.mock.calls[0][0].abandon()]);
    const cid = wait(async () => {});
    await callbacks.onChallengeVerification(refused, undefined, { isRetrying: false });
    await expect(cid).rejects.not.toBeInstanceOf(PublicationAbandoned);
  });
});

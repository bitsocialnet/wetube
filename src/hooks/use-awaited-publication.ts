import { useCallback, useMemo, useRef } from 'react';
import type { Challenge, ChallengeVerification, PublishErrorInfo, PublishVerificationInfo } from '@bitsocial/bitsocial-react-hooks';
import { getRejectionReason } from '../lib/challenges';
import type { ChallengedPublication } from '../stores/use-challenges-store';
import { usePublicationCallbacks } from './use-publication-callbacks';

/** The viewer closed the channel's question, so nothing was published and nothing failed. */
export class PublicationAbandoned extends Error {}

/**
 * For a form that waits for the channel's answer. `callbacks` go into a publishing hook's options, and `wait`
 * runs the hook's function: it resolves once the channel accepts, with the new post's CID if there is one, and
 * rejects with the channel's reason, or with PublicationAbandoned.
 */
export const useAwaitedPublication = () => {
  const { onChallenge } = usePublicationCallbacks();
  const settle = useRef<{ resolve: (cid: string | undefined) => void; reject: (error: Error) => void } | undefined>(undefined);

  const callbacks = useMemo(
    () => ({
      onChallenge: (challenge: Challenge, publication?: ChallengedPublication, abandonPublish?: () => Promise<void>) =>
        onChallenge(challenge, publication, async () => {
          // The hooks report nothing more about a publication that was given up.
          settle.current?.reject(new PublicationAbandoned());
          await (abandonPublish ? abandonPublish() : publication?.stop?.());
        }),
      onChallengeVerification: async (verification: ChallengeVerification, publication?: { cid?: string }, info?: PublishVerificationInfo) => {
        if (verification.challengeSuccess) settle.current?.resolve(publication?.cid ?? verification.commentUpdate?.cid);
        // The hooks are publishing it again, so this is not the channel's last word.
        else if (!info?.isRetrying) settle.current?.reject(new Error(getRejectionReason(verification)));
      },
      onError: (error: Error, _publication?: unknown, info?: PublishErrorInfo) => {
        if (info?.final !== false) settle.current?.reject(error);
      },
    }),
    [onChallenge],
  );

  const wait = useCallback(
    (publish: () => Promise<void>) =>
      new Promise<string | undefined>((resolve, reject) => {
        settle.current = { resolve, reject };
        publish().catch(reject);
      }),
    [],
  );
  return { callbacks, wait };
};

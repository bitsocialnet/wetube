import { useMemo, type RefObject } from 'react';
import type { Challenge, ChallengeVerification, PublishErrorInfo, PublishVerificationInfo } from '@bitsocial/bitsocial-react-hooks';
import { toast } from '@ui-sdk/react/toast';
import { useTranslation } from 'react-i18next';
import { getRejectionReason } from '../lib/challenges';
import { useChallengesStore, type ChallengedPublication } from '../stores/use-challenges-store';

/**
 * The callbacks every publication shares: the channel's challenge opens in the challenge dialog, and a
 * refusal or a failure shows as a message. `abandon` is the publishing hook's own way to give up, for the
 * hooks that do not pass one with the challenge.
 */
export const usePublicationCallbacks = (abandon?: RefObject<(() => Promise<void>) | undefined>) => {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      onChallenge: async (challenge: Challenge, publication?: ChallengedPublication, abandonPublish?: () => Promise<void>) => {
        useChallengesStore.getState().add({
          challenge,
          publication,
          abandon: async () => {
            if (abandonPublish) await abandonPublish();
            else if (abandon?.current) await abandon.current();
            else await publication?.stop?.();
          },
        });
      },
      onChallengeVerification: async (verification: ChallengeVerification, _publication?: unknown, info?: PublishVerificationInfo) => {
        // A channel that refuses an answer without a reason gets the publication again, and asks once more.
        if (verification.challengeSuccess !== false || info?.isRetrying) return;
        const reason = getRejectionReason(verification);
        toast.error(reason ? t('channel_refused_reason', { reason }) : t('channel_refused'));
      },
      onError: (error: Error, _publication?: unknown, info?: PublishErrorInfo) => {
        console.warn('Publishing failed', error);
        if (info?.final !== false) toast.error(t('publish_failed'), { description: error.message });
      },
    }),
    [abandon, t],
  );
};

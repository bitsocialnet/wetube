import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { useChannel } from '../../hooks/use-channel';
import { useTheme } from '../../hooks/use-theme';
import { getChannelName } from '../../lib/channels';
import { parseChallenges, readFrameAnswer, type ChallengeStep } from '../../lib/challenges';
import { useChallengesStore, type PendingChallenge } from '../../stores/use-challenges-store';
import { AppDialog, ui } from '../ui';
import styles from './challenge-dialog.module.css';

interface StepProps<Kind extends ChallengeStep['kind']> {
  step: Extract<ChallengeStep, { kind: Kind }>;
  onAnswer: (answer: string) => void;
}

const FrameStep = ({ step, onAnswer }: StepProps<'frame'>) => {
  const { t } = useTranslation();
  const { resolved } = useTheme();
  const [opened, setOpened] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const answer = useEffectEvent(onAnswer);
  const [url] = useState(() => {
    const themed = new URL(step.url);
    themed.searchParams.set('theme', resolved);
    return themed.href;
  });

  useEffect(() => {
    if (!opened) return;
    const { origin } = new URL(url);
    const receive = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== frame.current?.contentWindow) return;
      const value = readFrameAnswer(event.data, step.session);
      if (value !== undefined) answer(value);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [opened, url, step.session]);

  if (!opened) {
    return (
      <>
        <p>{t('challenge_opens', { host: step.host })}</p>
        <div className={ui.actions}>
          <button type='button' className={ui.primary} onClick={() => setOpened(true)}>
            {t('continue')}
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      <iframe
        ref={frame}
        className={styles.frame}
        src={url}
        title={t('challenge_from_host', { host: step.host })}
        // Its own origin is what its messages are checked against; it is never WeTube's (lib/challenges.ts).
        sandbox='allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
        referrerPolicy='no-referrer'
      />
      {/* A page that does not report back, such as an old MintPass, is finished by hand. */}
      <div className={ui.actions}>
        <button type='button' className={ui.secondary} onClick={() => onAnswer('')}>
          {t('done')}
        </button>
      </div>
    </>
  );
};

// The dialog focuses the first question itself: autoFocus runs before the dialog is in place and scrolls the page
// behind it. Later questions replace the first one in the open dialog.
const QuestionStep = ({ step, isFirst, onAnswer }: StepProps<'text' | 'image'> & { isFirst: boolean }) => {
  const { t } = useTranslation();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onAnswer(String(new FormData(event.currentTarget).get('answer')));
      }}
    >
      <label className={ui.field}>
        {step.kind === 'text' ? <span dir='auto'>{step.question}</span> : <img className={styles.image} src={step.src} alt={t('challenge_image')} />}
        <input
          name='answer'
          className={ui.input}
          autoComplete='off'
          autoFocus={!isFirst}
          required
          maxLength={4096}
          aria-label={step.kind === 'image' ? t('answer') : undefined}
        />
      </label>
      <div className={ui.actions}>
        <button type='submit' className={ui.primary}>
          {t('continue')}
        </button>
      </div>
    </form>
  );
};

const Steps = ({ pending, steps }: { pending: PendingChallenge; steps: ChallengeStep[] }) => {
  const { t } = useTranslation();
  const remove = useChallengesStore((state) => state.remove);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const step = steps.find(({ index }) => !(index in answers));

  const onAnswer = (answer: string) => {
    if (!step) return;
    const next = { ...answers, [step.index]: answer };
    setAnswers(next);
    if (Object.keys(next).length < steps.length) return;
    remove(pending.id);
    // The exchange can end while the answers are on their way; its own callbacks report how.
    pending.publication?.publishChallengeAnswers?.({ challengeAnswers: next }).catch((error: unknown) => console.warn('Could not send challenge answers', error));
  };

  if (steps.length === 0 || steps.some(({ kind }) => kind === 'unsupported')) return <p>{t('challenge_unsupported')}</p>;
  if (!step) return null;
  if (step.kind === 'frame') return <FrameStep key={step.index} step={step} onAnswer={onAnswer} />;
  return step.kind === 'unsupported' ? null : <QuestionStep key={step.index} step={step} isFirst={step === steps[0]} onAnswer={onAnswer} />;
};

const Challenge = ({ pending }: { pending: PendingChallenge }) => {
  const { t } = useTranslation();
  const account = useAccount();
  const remove = useChallengesStore((state) => state.remove);
  const address = pending.publication?.communityAddress ?? '';
  const channel = useChannel(address || undefined, { onlyIfCached: true });
  const viewerAddress: string = account?.author?.address ?? '';
  const steps = useMemo(() => parseChallenges(pending.challenge.challenges, viewerAddress), [pending, viewerAddress]);
  return (
    <AppDialog
      open
      closeOnOutsidePress={false}
      initialFocus={steps[0]?.kind === 'text' || steps[0]?.kind === 'image' ? '[name="answer"]' : undefined}
      title={t('challenge_title', { channel: getChannelName(address, channel.title) })}
      onOpenChange={(open) => {
        if (open) return;
        remove(pending.id);
        void pending.abandon().catch((error: unknown) => console.warn('Could not cancel a publication', error));
      }}
    >
      <Steps pending={pending} steps={steps} />
    </AppDialog>
  );
};

/** Asks what the channel asks before it accepts something the viewer published. Rendered once, by the app. */
export const ChallengeDialog = () => {
  const pending = useChallengesStore((state) => state.pending[0]);
  return pending ? <Challenge key={pending.id} pending={pending} /> : null;
};

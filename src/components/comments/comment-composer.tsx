import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useAccount, usePublishComment, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAccountAccess } from '../../hooks/use-account-access';
import { usePublicationCallbacks } from '../../hooks/use-publication-callbacks';
import { ui } from '../ui';
import { CommentAvatar } from './comment-avatar';
import styles from './comments.module.css';

const MAX_LENGTH = 10_000;

interface CommentComposerProps {
  /** What the new comment answers: the video's post, or a comment. */
  parent: Comment;
  /** A reply's box opens focused, and closes when it is sent or cancelled. */
  onClose?: () => void;
}

/**
 * YouTube's comment box. The comment shows in the list as soon as it is sent, marked until the channel has
 * accepted it. Someone without an account is asked for one when they send, and their text stays.
 */
export const CommentComposer = ({ parent, onClose }: CommentComposerProps) => {
  const { t } = useTranslation();
  const account = useAccount();
  const { requireAccount } = useAccountAccess();
  const callbacks = usePublicationCallbacks();
  const [text, setText] = useState('');
  const [active, setActive] = useState(Boolean(onClose));
  const input = useRef<HTMLTextAreaElement>(null);
  const content = text.trim();
  const options = useMemo(
    () => ({ content, parentCid: parent.cid, postCid: parent.postCid ?? parent.cid, communityAddress: parent.communityAddress, ...callbacks }),
    [content, parent.cid, parent.postCid, parent.communityAddress, callbacks],
  );
  const { publishComment } = usePublishComment(options);
  const name: string = account?.author?.displayName ?? '';

  // The box grows with its text, up to the height CSS allows. scrollHeight leaves out the border.
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
  }, [text]);

  const close = () => {
    setText('');
    setActive(false);
    onClose?.();
  };
  const send = () => {
    if (!content || !requireAccount()) return;
    void publishComment();
    close();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) send();
    if (event.key === 'Escape' && !content) close();
  };

  return (
    <div className={styles.composer}>
      <CommentAvatar seed={account?.author?.address ?? ''} name={name || t('anonymous')} size={onClose ? 24 : 40} />
      <div className={styles.composerBody}>
        <textarea
          ref={input}
          className={styles.composerInput}
          rows={1}
          value={text}
          maxLength={MAX_LENGTH}
          placeholder={onClose ? t('add_reply') : t('add_comment')}
          aria-label={onClose ? t('add_reply') : t('add_comment')}
          dir='auto'
          autoFocus={Boolean(onClose)}
          onFocus={() => setActive(true)}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {active && (
          <div className={styles.composerActions}>
            <span className={styles.composerIdentity}>
              {t('commenting_as', { name: name || t('anonymous') })} <Link to='/settings'>{t('change_name')}</Link>
            </span>
            <button type='button' className={ui.quiet} onClick={close}>
              {t('cancel')}
            </button>
            <button type='button' className={ui.primary} disabled={!content} onClick={send}>
              {onClose ? t('reply') : t('comment')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

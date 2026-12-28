import type { Comment } from '@bitsocial/bitsocial-react-hooks';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useFormat } from '../../hooks/use-format';
import { useVote } from '../../hooks/use-vote';
import styles from './vote-buttons.module.css';

interface VoteButtonsProps {
  comment: Comment | undefined;
  /** 'pill' for a video's page, 'plain' under comments and posts, as on YouTube. */
  variant?: 'pill' | 'plain';
  /** The channel takes no more votes here. */
  closed?: boolean;
}

/** Like and dislike. Voting needs no sign-up: the browser's own account signs it, and the channel may ask for a check. */
export const VoteButtons = ({ comment, variant = 'plain', closed = Boolean(comment?.locked) }: VoteButtonsProps) => {
  const { t, count } = useFormat();
  const { vote, likes, dislikes, canVote, toggleLike, toggleDislike } = useVote(comment);
  const size = variant === 'pill' ? 20 : 16;
  return (
    <span className={styles.root} data-variant={variant}>
      <button
        type='button'
        className={styles.button}
        aria-pressed={vote === 1}
        aria-label={t('like_label', { likes: count(likes) })}
        disabled={!canVote || closed}
        onClick={toggleLike}
      >
        <ThumbsUp size={size} fill={vote === 1 ? 'currentColor' : 'none'} aria-hidden='true' />
        {likes > 0 && <span aria-hidden='true'>{count(likes)}</span>}
      </button>
      <button
        type='button'
        className={styles.button}
        aria-pressed={vote === -1}
        aria-label={t('dislike_label', { dislikes: count(dislikes) })}
        disabled={!canVote || closed}
        onClick={toggleDislike}
      >
        <ThumbsDown size={size} fill={vote === -1 ? 'currentColor' : 'none'} aria-hidden='true' />
        {dislikes > 0 && <span aria-hidden='true'>{count(dislikes)}</span>}
      </button>
    </span>
  );
};

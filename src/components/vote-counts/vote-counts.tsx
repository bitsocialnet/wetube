import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useFormat } from '../../hooks/use-format';
import styles from './vote-counts.module.css';

interface VoteCountsProps {
  upvotes: number | undefined;
  downvotes: number | undefined;
}

/** A post's or comment's likes and dislikes, to read only: WeTube can't publish votes yet. Zero counts are left out. */
export const VoteCounts = ({ upvotes = 0, downvotes = 0 }: VoteCountsProps) => {
  const { t, count } = useFormat();
  return (
    <>
      {upvotes > 0 && (
        <span className={styles.votes}>
          <ThumbsUp size={16} aria-hidden='true' />
          <span aria-hidden='true'>{count(upvotes)}</span>
          <span className='visually-hidden'>{upvotes === 1 ? t('one_like') : t('x_likes', { number: count(upvotes) })}</span>
        </span>
      )}
      {downvotes > 0 && (
        <span className={styles.votes}>
          <ThumbsDown size={16} aria-hidden='true' />
          <span aria-hidden='true'>{count(downvotes)}</span>
          <span className='visually-hidden'>{downvotes === 1 ? t('one_dislike') : t('x_dislikes', { number: count(downvotes) })}</span>
        </span>
      )}
    </>
  );
};

import { useCallback, useRef, useState } from 'react';
import { useReplies, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { Check, ListFilter } from 'lucide-react';
import { useDismiss } from '../../hooks/use-dismiss';
import { useFormat } from '../../hooks/use-format';
import { CommentComposer } from './comment-composer';
import { CommentItem, getCommentKey } from './comment-item';
import styles from './comments.module.css';

const SORTS = ['best', 'new'] as const;
type Sort = (typeof SORTS)[number];
const SortMenu = ({ sort, onChange }: { sort: Sort; onChange: (sort: Sort) => void }) => {
  const { t } = useTranslation();
  const labels: Record<Sort, string> = { best: t('top_comments'), new: t('newest_first') };
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, rootRef, close);
  return (
    <div className={styles.sort} ref={rootRef}>
      <button type='button' className={styles.sortButton} aria-haspopup='menu' aria-expanded={open} onClick={() => setOpen(!open)}>
        <ListFilter size={20} aria-hidden='true' />
        {t('sort_by')}
      </button>
      {open && (
        <div className={styles.sortMenu} role='menu' aria-label={t('sort_comments')}>
          {SORTS.map((option) => (
            <button
              key={option}
              type='button'
              role='menuitemradio'
              aria-checked={sort === option}
              className={styles.sortOption}
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <span className={styles.check}>{sort === option && <Check size={16} aria-hidden='true' />}</span>
              {labels[option]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface CommentsProps {
  post: Comment;
  /** The account can remove and pin comments on this channel. */
  moderates?: boolean;
}

/** The comments under a video or a post, with a box to write one. */
export const Comments = ({ post, moderates = false }: CommentsProps) => {
  const [sort, setSort] = useState<Sort>('best');
  const { t, count } = useFormat();
  const { replies, hasMore, loadMore } = useReplies({ comment: post.cid ? post : undefined, sortType: sort, repliesPerPage: 20 });
  const visibleReplies = replies.filter((reply) => !reply.removed && !reply.deleted);
  // The channel still counts answers to a comment it removed, though nobody can see them, so once every comment
  // is here, count those. One the channel has not accepted yet has no CID and does not count.
  const replyCount: number = hasMore ? (post.replyCount ?? 0) : visibleReplies.reduce((total, reply) => total + (reply.cid ? 1 + (reply.replyCount ?? 0) : 0), 0);

  return (
    <section className={styles.comments} aria-labelledby='comments-heading'>
      <div className={styles.header}>
        <h2 id='comments-heading' className={styles.heading}>
          {replyCount === 0 ? t('comments') : replyCount === 1 ? t('one_comment') : t('x_comments', { number: count(replyCount) })}
        </h2>
        {replyCount > 1 && <SortMenu sort={sort} onChange={setSort} />}
      </div>
      {post.locked ? <p className={styles.closed}>{t('comments_closed')}</p> : post.cid && <CommentComposer parent={post} />}
      {visibleReplies.length > 0 && (
        <ul className={styles.list}>
          {visibleReplies.map((reply) => (
            <CommentItem key={getCommentKey(reply)} comment={reply} moderates={moderates} creatorAddress={post.author?.address} locked={Boolean(post.locked)} />
          ))}
        </ul>
      )}
      {hasMore && replyCount > 0 && (
        <button type='button' className={styles.more} onClick={() => void loadMore()}>
          {visibleReplies.length > 0 ? t('show_more_comments') : t('load_comments')}
        </button>
      )}
    </section>
  );
};

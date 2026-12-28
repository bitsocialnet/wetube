import { useCallback, useRef, useState } from 'react';
import { useReplies, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { Check, ListFilter } from 'lucide-react';
import { useDismiss } from '../../hooks/use-dismiss';
import { useFormat } from '../../hooks/use-format';
import { channelHue } from '../../lib/channels';
import { getReplyAuthor } from '../../lib/reply-author';
import { VoteCounts } from '../vote-counts';
import styles from './comments.module.css';

const SORTS = ['best', 'new'] as const;
type Sort = (typeof SORTS)[number];

const Avatar = ({ seed, name }: { seed: string; name: string }) => (
  <span className={styles.avatar} style={{ background: `hsl(${channelHue(seed)} 45% 40%)` }} aria-hidden='true'>
    {name.charAt(0).toUpperCase()}
  </span>
);

const CommentItem = ({ comment }: { comment: Comment }) => {
  const { t, timeAgo, count } = useFormat();
  const { address, name } = getReplyAuthor(comment.author, t('anonymous'));
  return (
    <li className={styles.comment}>
      <Avatar seed={address || name} name={name} />
      <div className={styles.body}>
        <p className={styles.meta}>
          <span className={styles.author} title={address}>
            {name}
          </span>
          {comment.timestamp && <span>{timeAgo(comment.timestamp)}</span>}
        </p>
        {comment.content && (
          <p className={styles.content} dir='auto'>
            {comment.content}
          </p>
        )}
        <div className={styles.stats}>
          <VoteCounts upvotes={comment.upvoteCount} downvotes={comment.downvoteCount} />
          {(comment.replyCount ?? 0) > 0 && (
            <span className={styles.replies}>{comment.replyCount === 1 ? t('one_reply') : t('x_replies', { number: count(comment.replyCount) })}</span>
          )}
        </div>
      </div>
    </li>
  );
};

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

/** Top-level comments under a video, to read only: WeTube can't publish comments yet. */
export const Comments = ({ post }: { post: Comment | undefined }) => {
  const [sort, setSort] = useState<Sort>('best');
  const { t, count } = useFormat();
  const { replies, hasMore, loadMore } = useReplies({ comment: post?.cid ? post : undefined, sortType: sort, repliesPerPage: 20 });
  const visibleReplies = replies.filter((reply) => !reply.removed && !reply.deleted);
  const replyCount: number = post?.replyCount ?? 0;

  return (
    <section className={styles.comments} aria-labelledby='comments-heading'>
      <div className={styles.header}>
        <h2 id='comments-heading' className={styles.heading} data-empty={replyCount === 0 || undefined}>
          {replyCount === 0 ? t('no_comments') : replyCount === 1 ? t('one_comment') : t('x_comments', { number: count(replyCount) })}
        </h2>
        {replyCount > 1 && <SortMenu sort={sort} onChange={setSort} />}
      </div>
      {visibleReplies.length > 0 && (
        <ul className={styles.list}>
          {visibleReplies.map((reply) => (
            <CommentItem key={reply.cid} comment={reply} />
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

import { useMemo, useState, type FormEvent } from 'react';
import {
  deleteComment,
  useAccountComment,
  useEditedComment,
  useIsAccountComment,
  usePublishComment,
  usePublishCommentEdit,
  useReplies,
  type Comment,
} from '@bitsocial/bitsocial-react-hooks';
import { ChevronDown, ChevronUp, Pin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../../hooks/use-format';
import { usePublicationCallbacks } from '../../hooks/use-publication-callbacks';
import { getReplyAuthor } from '../../lib/reply-author';
import { ReportDialog } from '../report-dialog';
import { ui } from '../ui';
import { VoteButtons } from '../vote-buttons';
import { CommentAvatar } from './comment-avatar';
import { CommentComposer } from './comment-composer';
import { CommentMenu } from './comment-menu';
import styles from './comments.module.css';

const REPLIES_PER_PAGE = 20;

/** A list's key for a comment: the account's own has no CID until the channel accepts it. */
export const getCommentKey = (comment: Comment) => comment.cid ?? `own-${comment.index}`;

const isShown = (reply: Comment) => !reply.removed && !reply.deleted;

// A comment of the account's that the channel has not accepted yet, or did not accept.
const Pending = ({ index }: { index: number }) => {
  const { t } = useTranslation();
  const callbacks = usePublicationCallbacks();
  const comment = useAccountComment({ commentIndex: index });
  const { content, parentCid, postCid, communityAddress, state } = comment;
  const options = useMemo(() => ({ content, parentCid, postCid, communityAddress, ...callbacks }), [content, parentCid, postCid, communityAddress, callbacks]);
  const { publishComment } = usePublishComment(options);
  if (state !== 'failed') {
    return (
      <p className={styles.pending} role='status'>
        {comment.pendingApproval ? t('comment_pending_approval') : t('comment_sending')}
      </p>
    );
  }
  const retry = async () => {
    await deleteComment(index);
    await publishComment();
  };
  return (
    <p className={styles.pending} role='alert'>
      <span className={ui.error}>{t('comment_failed')}</span>
      <button type='button' className={styles.textButton} onClick={() => void retry()}>
        {t('try_again')}
      </button>
      <button type='button' className={styles.textButton} onClick={() => void deleteComment(index)}>
        {t('delete')}
      </button>
    </p>
  );
};

const EditForm = ({ comment, onClose }: { comment: Comment; onClose: () => void }) => {
  const { t } = useTranslation();
  const callbacks = usePublicationCallbacks();
  const [text, setText] = useState<string>(comment.content ?? '');
  const content = text.trim();
  const { publishCommentEdit } = usePublishCommentEdit(
    useMemo(
      () => ({ commentCid: comment.cid, communityAddress: comment.communityAddress, content, ...callbacks }),
      [comment.cid, comment.communityAddress, content, callbacks],
    ),
  );
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (content && content !== comment.content) void publishCommentEdit();
    onClose();
  };
  return (
    <form onSubmit={save}>
      <textarea className={ui.input} value={text} aria-label={t('edit')} dir='auto' autoFocus onChange={(event) => setText(event.target.value)} />
      <div className={styles.composerActions}>
        <button type='button' className={ui.quiet} onClick={onClose}>
          {t('cancel')}
        </button>
        <button type='submit' className={ui.primary} disabled={!content}>
          {t('save')}
        </button>
      </div>
    </form>
  );
};

interface ChannelSide {
  /** The account can remove and pin comments here. */
  moderates: boolean;
  /** Who published the video, whose own comments stand out. */
  creatorAddress: string | undefined;
  /** The channel closed the comments. It refuses replies and votes, and changes by anyone but its moderators. */
  locked: boolean;
}

interface RepliesProps extends ChannelSide {
  parent: Comment;
}

/** The answers to a comment, and under each one the answers to it, all at one indent as on YouTube. */
const Replies = ({ parent, ...side }: RepliesProps) => {
  const { t } = useTranslation();
  const { replies, hasMore, loadMore } = useReplies({
    comment: parent,
    sortType: 'old',
    repliesPerPage: REPLIES_PER_PAGE,
    accountComments: { newerThan: Infinity, append: true },
  });
  return (
    <>
      {replies.filter(isShown).map((reply) => (
        <CommentItem key={getCommentKey(reply)} comment={reply} {...side} nested />
      ))}
      {hasMore && (
        <li>
          <button type='button' className={styles.repliesButton} onClick={() => void loadMore()}>
            {t('show_more_replies')}
          </button>
        </li>
      )}
    </>
  );
};

interface CommentItemProps extends ChannelSide {
  comment: Comment;
  /** An answer in a thread, whose own answers follow it at the same indent. */
  nested?: boolean;
}

export const CommentItem = ({ comment: stored, nested = false, ...side }: CommentItemProps) => {
  const { moderates, creatorAddress, locked } = side;
  const { t, timeAgo, count } = useFormat();
  const { editedComment } = useEditedComment({ comment: stored });
  const comment = editedComment ?? stored;
  const own = useIsAccountComment({ comment: stored });
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { address, name } = getReplyAuthor(comment.author, t('anonymous'));
  const isCreator = Boolean(address) && address === creatorAddress;
  const replyCount: number = comment.replyCount ?? 0;
  if (!isShown(comment)) return null;

  const thread = (
    <>
      <li className={styles.comment} data-nested={nested || undefined}>
        <CommentAvatar seed={address || name} name={name} size={nested ? 24 : 40} />
        <div className={styles.body}>
          {comment.pinned && (
            <p className={styles.pinned}>
              <Pin size={14} aria-hidden='true' />
              {t('pinned')}
            </p>
          )}
          <p className={styles.meta}>
            <span className={styles.author} title={address} data-creator={isCreator || undefined}>
              {name}
              {isCreator && <span className='visually-hidden'> ({t('creator')})</span>}
            </span>
            {comment.timestamp && <span>{timeAgo(comment.timestamp)}</span>}
            {comment.edit?.timestamp && <span>{t('edited')}</span>}
          </p>
          {editing ? (
            <EditForm comment={comment} onClose={() => setEditing(false)} />
          ) : (
            <p className={styles.content} dir='auto'>
              {comment.content}
            </p>
          )}
          {comment.cid ? (
            <div className={styles.stats}>
              <VoteButtons comment={comment} closed={locked} />
              {!locked && (
                <button type='button' className={styles.textButton} onClick={() => setReplying(true)}>
                  {t('reply')}
                </button>
              )}
            </div>
          ) : (
            stored.index !== undefined && <Pending index={stored.index} />
          )}
          {replying && (
            <CommentComposer
              parent={comment}
              onClose={() => {
                setReplying(false);
                setExpanded(true);
              }}
            />
          )}
          {!nested && replyCount > 0 && (
            <button type='button' className={styles.repliesButton} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? <ChevronUp size={18} aria-hidden='true' /> : <ChevronDown size={18} aria-hidden='true' />}
              {replyCount === 1 ? t('one_reply') : t('x_replies', { number: count(replyCount) })}
            </button>
          )}
          {!nested && expanded && comment.cid && (
            <ul className={styles.thread}>
              <Replies parent={stored} {...side} />
            </ul>
          )}
        </div>
        {comment.cid && (!own || !locked || moderates) && (
          <CommentMenu comment={comment} authorName={name} own={own} moderates={moderates} onEdit={() => setEditing(true)} onReport={() => setReporting(true)} />
        )}
        {reporting && <ReportDialog post={comment} onClose={() => setReporting(false)} />}
      </li>
      {/* An answer's own answers. Also open after replying, before the channel has counted the reply. */}
      {nested && comment.cid && (replyCount > 0 || expanded) && <Replies parent={stored} {...side} />}
    </>
  );
  return thread;
};

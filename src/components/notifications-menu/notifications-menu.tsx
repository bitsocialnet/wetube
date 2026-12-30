import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccountComments, useNotifications, type Notification } from '@bitsocial/bitsocial-react-hooks';
import { Bell } from 'lucide-react';
import { useDismiss } from '../../hooks/use-dismiss';
import { useFormat } from '../../hooks/use-format';
import { videoPath } from '../../lib/channels';
import { getBlock } from '../../lib/moderation';
import { getReplyAuthor } from '../../lib/reply-author';
import { ReplySummary } from './reply-summary';
import styles from './notifications-menu.module.css';

const MAX_SHOWN = 20;

// A notification is a reply to one of the account's comments; it opens the video it was posted under.
const NotificationItem = ({ notification, onOpen }: { notification: Notification; onOpen: () => void }) => {
  const { t, timeAgo } = useFormat();
  const { name: author } = getReplyAuthor(notification.author, t('someone'));
  const text: string = notification.content || notification.title || '';
  const content = (
    <>
      <span className={styles.itemText}>
        <ReplySummary author={author} text={text.length > 120 ? `${text.slice(0, 120)}…` : text} />
      </span>
      {notification.timestamp && <span className={styles.itemTime}>{timeAgo(notification.timestamp)}</span>}
    </>
  );
  const postCid: string | undefined = notification.postCid;
  const channelAddress: string | undefined = notification.communityAddress;
  return postCid && channelAddress ? (
    <Link to={videoPath(channelAddress, postCid)} className={styles.item} data-unread={!notification.markedAsRead || undefined} onClick={onOpen}>
      {content}
    </Link>
  ) : (
    <div className={styles.item}>{content}</div>
  );
};

/**
 * YouTube's notification bell, fed by the account's notifications from bitsocial-react-hooks. They are replies
 * to the account's own comments, so an account that has written none sees no bell.
 */
export const NotificationsMenu = () => {
  const { accountComments } = useAccountComments();
  return accountComments.length > 0 ? <NotificationsBell /> : null;
};

const NotificationsBell = () => {
  const { notifications: received, markAsRead } = useNotifications();
  const notifications = useMemo(
    () => received.filter((reply) => !getBlock([reply.communityAddress, reply.communityPublicKey, reply.communityName], reply.postCid)),
    [received],
  );
  const { t, count } = useFormat();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const unread = notifications.filter((notification) => !notification.markedAsRead).length;
  const dismiss = useCallback((reason: 'outside' | 'escape') => {
    setOpen(false);
    if (reason === 'escape') buttonRef.current?.focus();
  }, []);
  useDismiss(open, rootRef, dismiss);

  const toggle = () => {
    // Opening the list marks everything in it as seen, as YouTube does.
    if (!open && unread > 0) void markAsRead();
    setOpen(!open);
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={buttonRef}
        type='button'
        className={styles.trigger}
        aria-label={unread > 0 ? t('notifications_unread', { number: count(unread) }) : t('notifications')}
        aria-haspopup='dialog'
        aria-expanded={open}
        onClick={toggle}
      >
        <Bell size={22} aria-hidden='true' />
        {unread > 0 && <span className={styles.badge}>{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className={styles.panel} role='dialog' aria-label={t('notifications')}>
          <h2 className={styles.title}>{t('notifications')}</h2>
          {notifications.length === 0 ? (
            <p className={styles.empty}>{t('no_notifications')}</p>
          ) : (
            <div className={styles.list}>
              {notifications.slice(0, MAX_SHOWN).map((notification) => (
                <NotificationItem key={notification.cid} notification={notification} onOpen={() => setOpen(false)} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

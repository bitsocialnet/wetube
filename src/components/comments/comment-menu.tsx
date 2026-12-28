import { useMemo, useState } from 'react';
import { useBlock, usePublishCommentEdit, usePublishCommentModeration, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu';
import { toast } from '@ui-sdk/react/toast';
import { EllipsisVertical, EyeOff, Flag, Pencil, Pin, Trash2, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePublicationCallbacks } from '../../hooks/use-publication-callbacks';
import { useRenderedAction } from '../../hooks/use-rendered-action';
import { AppDialog, ui } from '../ui';
import styles from './comments.module.css';

// A ban needs an end date; a hundred years is a ban for good.
const BAN_SECONDS = 100 * 365 * 86_400;

interface CommentMenuProps {
  comment: Comment;
  authorName: string;
  own: boolean;
  /** The account moderates this channel. */
  moderates: boolean;
  onEdit: () => void;
  onReport: () => void;
}

/** What the viewer can do with a comment: their own, anyone's, and more on a channel they run. */
export const CommentMenu = ({ comment, authorName, own, moderates, onEdit, onReport }: CommentMenuProps) => {
  const { t } = useTranslation();
  const callbacks = usePublicationCallbacks();
  const target = useMemo(
    () => ({ commentCid: comment.cid, communityAddress: comment.communityAddress, ...callbacks }),
    [comment.cid, comment.communityAddress, callbacks],
  );
  const { publishCommentEdit: deleteOwn } = usePublishCommentEdit(useMemo(() => ({ ...target, deleted: true }), [target]));
  const { publishCommentModeration: remove } = usePublishCommentModeration(useMemo(() => ({ ...target, commentModeration: { removed: true } }), [target]));
  const { publishCommentModeration: pin } = usePublishCommentModeration(
    useMemo(() => ({ ...target, commentModeration: { pinned: !comment.pinned } }), [target, comment.pinned]),
  );
  const [banExpiresAt, setBanExpiresAt] = useState<number>();
  const { publishCommentModeration: ban } = usePublishCommentModeration(
    useMemo(() => ({ ...target, commentModeration: { removed: true, author: { banExpiresAt } } }), [target, banExpiresAt]),
  );
  const sendBan = useRenderedAction(ban);
  const { block, unblock } = useBlock({ address: comment.author?.address });

  const [banning, setBanning] = useState(false);
  const banPerson = () => {
    setBanning(false);
    void sendBan(() => setBanExpiresAt(Math.floor(Date.now() / 1000) + BAN_SECONDS));
  };

  const hidePerson = async () => {
    await block();
    toast(t('person_hidden', { name: authorName }), { action: { label: t('undo'), onAction: () => void unblock() } });
  };

  return (
    <>
      <Menu>
        <MenuTrigger className={styles.menuButton} aria-label={t('comment_actions')}>
          <EllipsisVertical size={18} aria-hidden='true' />
        </MenuTrigger>
        <MenuContent className={ui.menu} aria-label={t('comment_actions')} align='end'>
          {own && (
            <>
              <MenuItem className={ui.menuItem} onSelect={onEdit}>
                <Pencil size={18} aria-hidden='true' />
                {t('edit')}
              </MenuItem>
              <MenuItem className={ui.menuItem} onSelect={() => void deleteOwn()}>
                <Trash2 size={18} aria-hidden='true' />
                {t('delete')}
              </MenuItem>
            </>
          )}
          {moderates && comment.depth === 1 && (
            <MenuItem className={ui.menuItem} onSelect={() => void pin()}>
              <Pin size={18} aria-hidden='true' />
              {comment.pinned ? t('unpin') : t('pin')}
            </MenuItem>
          )}
          {moderates && !own && (
            <>
              <MenuItem className={ui.menuItem} onSelect={() => void remove()}>
                <Trash2 size={18} aria-hidden='true' />
                {t('remove_from_channel')}
              </MenuItem>
              <MenuItem className={ui.menuItem} aria-haspopup='dialog' onSelect={() => setBanning(true)}>
                <UserX size={18} aria-hidden='true' />
                {t('remove_and_ban')}
              </MenuItem>
            </>
          )}
          {!own && (
            <>
              <MenuItem className={ui.menuItem} onSelect={() => void hidePerson()}>
                <EyeOff size={18} aria-hidden='true' />
                {t('hide_person')}
              </MenuItem>
              <MenuItem className={ui.menuItem} aria-haspopup='dialog' onSelect={onReport}>
                <Flag size={18} aria-hidden='true' />
                {t('report')}
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
      <AppDialog title={t('ban_title', { name: authorName })} open={banning} onOpenChange={setBanning}>
        <p>{t('ban_note')}</p>
        <div className={ui.actions}>
          <button type='button' className={ui.quiet} onClick={() => setBanning(false)}>
            {t('cancel')}
          </button>
          <button type='button' className={`${ui.secondary} ${ui.danger}`} onClick={banPerson}>
            {t('ban')}
          </button>
        </div>
      </AppDialog>
    </>
  );
};

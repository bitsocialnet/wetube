import { useMemo, useState } from 'react';
import {
  usePublishCommentEdit,
  usePublishCommentModeration,
  type ChallengeVerification,
  type PublishVerificationInfo,
  type Comment,
} from '@bitsocial/bitsocial-react-hooks';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu';
import { toast } from '@ui-sdk/react/toast';
import { Ellipsis, Flag, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EditVideoDialog } from '../../components/edit-video-dialog';
import { ReportDialog } from '../../components/report-dialog';
import { AppDialog, ui } from '../../components/ui';
import { usePublicationCallbacks } from '../../hooks/use-publication-callbacks';
import styles from './watch.module.css';

interface VideoMenuProps {
  post: Comment;
  channelAddress: string;
  /** The account wrote this post, so it can change it. */
  own: boolean;
  /** The account can remove posts from this channel. */
  moderates: boolean;
}

/** The "…" button under a video: report it, and for its owner edit or delete it. */
export const VideoMenu = ({ post, channelAddress, own, moderates }: VideoMenuProps) => {
  const { t } = useTranslation();
  const [dialog, setDialog] = useState<'report' | 'edit' | 'delete'>();
  const callbacks = usePublicationCallbacks();
  const target = useMemo(
    () => ({
      commentCid: post.cid,
      communityAddress: channelAddress,
      ...callbacks,
      onChallengeVerification: async (verification: ChallengeVerification, publication?: unknown, info?: PublishVerificationInfo) => {
        if (verification.challengeSuccess) toast(t('video_deleted'));
        else await callbacks.onChallengeVerification(verification, publication, info);
      },
    }),
    [post.cid, channelAddress, callbacks, t],
  );
  const { publishCommentEdit } = usePublishCommentEdit(useMemo(() => ({ ...target, deleted: true }), [target]));
  const { publishCommentModeration } = usePublishCommentModeration(useMemo(() => ({ ...target, commentModeration: { removed: true } }), [target]));

  // The page shows the video as deleted at once, and brings it back if the channel refuses.
  const deleteVideo = () => {
    setDialog(undefined);
    void (own ? publishCommentEdit() : publishCommentModeration());
  };

  return (
    <>
      <Menu>
        <MenuTrigger className={`${styles.actionButton} ${styles.iconOnly}`} aria-label={t('more_actions')}>
          <Ellipsis size={20} aria-hidden='true' />
        </MenuTrigger>
        <MenuContent className={ui.menu} aria-label={t('more_actions')} align='end'>
          {own && (
            <MenuItem className={ui.menuItem} aria-haspopup='dialog' onSelect={() => setDialog('edit')}>
              <Pencil size={18} aria-hidden='true' />
              {t('edit_video')}
            </MenuItem>
          )}
          {(own || moderates) && (
            <MenuItem className={ui.menuItem} aria-haspopup='dialog' onSelect={() => setDialog('delete')}>
              <Trash2 size={18} aria-hidden='true' />
              {t('delete_video')}
            </MenuItem>
          )}
          {!own && (
            <MenuItem className={ui.menuItem} aria-haspopup='dialog' onSelect={() => setDialog('report')}>
              <Flag size={18} aria-hidden='true' />
              {t('report')}
            </MenuItem>
          )}
        </MenuContent>
      </Menu>
      {dialog === 'report' && <ReportDialog post={post} onClose={() => setDialog(undefined)} />}
      {dialog === 'edit' && <EditVideoDialog post={post} channelAddress={channelAddress} onClose={() => setDialog(undefined)} />}
      <AppDialog title={t('delete_video_title')} open={dialog === 'delete'} onOpenChange={(open) => !open && setDialog(undefined)}>
        <p>{t('delete_video_note')}</p>
        <div className={ui.actions}>
          <button type='button' className={ui.quiet} onClick={() => setDialog(undefined)}>
            {t('cancel')}
          </button>
          <button type='button' className={`${ui.secondary} ${ui.danger}`} onClick={deleteVideo}>
            {t('delete_video')}
          </button>
        </div>
      </AppDialog>
    </>
  );
};

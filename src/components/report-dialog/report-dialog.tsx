import { useBlock, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { toast } from '@ui-sdk/react/toast';
import { useTranslation } from 'react-i18next';
import { REPOSITORY_URL } from '../../data/navigation';
import { COPYRIGHT_EMAIL, REPORT_EMAIL } from '../../data/operator';
import { getHostReportUrl, getReportMailto } from '../../lib/report-links';
import { getVideo } from '../../lib/video-sources';
import { AppDialog, ui } from '../ui';
import styles from './report-dialog.module.css';

interface ReportDialogProps {
  post: Comment;
  onClose: () => void;
}

/**
 * Who can act on a video or a comment, and what they can do. No one can delete it everywhere: the host can
 * drop the file, the people who run this app can stop showing it here, and the viewer can hide it now.
 */
export const ReportDialog = ({ post, onClose }: ReportDialogProps) => {
  const { t } = useTranslation();
  const { block, unblock } = useBlock({ cid: post.cid });
  const sources = post.parentCid ? [] : (getVideo(post)?.sources ?? []);
  // The address of the page does not say which of its comments is meant.
  const about = post.parentCid ? `${window.location.href}\n${post.cid}` : window.location.href;

  const hide = async () => {
    await block();
    toast(t('hidden_here'), { action: { label: t('undo'), onAction: () => void unblock() } });
    onClose();
  };

  return (
    <AppDialog open title={t('report')} onOpenChange={(open) => !open && onClose()}>
      <ul className={styles.options}>
        <li>
          <h3>{t('report_to_app')}</h3>
          <p className={ui.hint}>{t('report_to_app_note')}</p>
          <p className={styles.links}>
            <a href={getReportMailto(REPORT_EMAIL, t('report_subject'), about)}>{REPORT_EMAIL}</a>
            <a href={getReportMailto(COPYRIGHT_EMAIL, t('report_copyright_subject'), about)}>{t('report_copyright')}</a>
          </p>
        </li>
        {sources.length > 0 && (
          <li>
            <h3>{t('report_to_host')}</h3>
            <p className={ui.hint}>{t('report_to_host_note')}</p>
            <p className={styles.links}>
              {sources.map((source) => (
                <a key={source.playUrl} href={getHostReportUrl(source)} target='_blank' rel='noopener noreferrer'>
                  {source.label}
                </a>
              ))}
            </p>
          </li>
        )}
        <li>
          <h3>{t('hide_for_me')}</h3>
          <p className={ui.hint}>{t('hide_for_me_note')}</p>
          <button type='button' className={ui.secondary} onClick={() => void hide()}>
            {t('hide')}
          </button>
        </li>
      </ul>
      <p className={ui.hint}>
        <a href={`${REPOSITORY_URL}/blob/master/moderation.md`} target='_blank' rel='noopener noreferrer'>
          {t('how_moderation_works')}
        </a>
      </p>
    </AppDialog>
  );
};

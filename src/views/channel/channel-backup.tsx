import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { useAccount, useExportCommunity } from '@bitsocial/bitsocial-react-hooks';
import { AppDialog, ui } from '../../components/ui';
import { useFormat } from '../../hooks/use-format';
import { getChannelBackups, recordChannelBackup, subscribeChannelBackups } from '../../lib/channel-backups';
import styles from './channel.module.css';

/**
 * Lets the owner download the channel's file from their node: its posts, its settings and its key. Whoever runs a
 * channel without a copy loses it with the computer it runs on.
 */
export const ChannelBackup = ({ channelAddress }: { channelAddress: string }) => {
  const { t, timeAgo } = useFormat();
  const hasNode = Boolean(useAccount()?.pkcOptions?.pkcRpcClientsOptions?.[0]);
  const lastBackup = useSyncExternalStore(subscribeChannelBackups, getChannelBackups)[channelAddress];
  const [open, setOpen] = useState(false);
  // The node deletes the file once it has been downloaded, so each link works one time.
  const [usedUrl, setUsedUrl] = useState<string>();
  // The browser doesn't tell whether "Save link as" was chosen, so opening the link's menu may have used it.
  const [menuUrl, setMenuUrl] = useState<string>();
  const { communityExports, exportCommunity, state, error } = useExportCommunity({
    communityAddress: channelAddress,
    includePrivateKey: true,
    onError: (failure) => console.warn('Could not back up a channel', failure),
  });
  const url = communityExports[0]?.url;
  const maybeUsed = url !== undefined && (url === usedUrl || url === menuUrl);

  // Only the node that runs the channel has its key.
  if (!hasNode) return null;

  const start = () => {
    setOpen(true);
    // Each file stays on the node, key included, until it is downloaded. So a link that wasn't used is offered again.
    if (state !== 'exporting' && (!url || maybeUsed)) void exportCommunity();
  };
  const refused = (error as { code?: string } | undefined)?.code === 'ERR_PRIVATE_KEY_EXPORT_NOT_ALLOWED';
  return (
    <section className={styles.ownerNote} aria-label={t('channel_backup')}>
      <div className={styles.ownerRow}>
        <p className={lastBackup ? ui.hint : styles.ownerSummary}>{lastBackup ? t('channel_backup_last', { time: timeAgo(lastBackup) }) : t('channel_backup_none')}</p>
        <button type='button' className={lastBackup ? ui.secondary : ui.primary} aria-haspopup='dialog' onClick={start}>
          {t('back_up_channel')}
        </button>
      </div>
      <AppDialog title={t('back_up_channel')} open={open} onOpenChange={setOpen}>
        <p>{t('channel_backup_note')}</p>
        <p className={styles.backupAccount}>
          {t('channel_backup_account')} <Link to='/settings'>{t('settings')}</Link>
        </p>
        <details className={styles.restore}>
          <summary>{t('channel_backup_restore')}</summary>
          <ol className={styles.steps}>
            <li>{t('channel_restore_stop')}</li>
            <li>
              {t('channel_restore_name')} <code>{channelAddress}</code>
            </li>
            <li>{t('channel_restore_folder', { folder: 'communities' })}</li>
            <li>
              {t('channel_restore_start')} <code>bitsocial community start {channelAddress}</code>
            </li>
          </ol>
          <p className={ui.hint}>{t('channel_restore_once')}</p>
        </details>
        {state === 'failed' && (
          <p className={ui.error} role='alert'>
            {refused ? t('channel_backup_refused') : t('channel_backup_failed', { error: error?.message })}
          </p>
        )}
        <div className={ui.actions}>
          {url ? (
            <>
              {maybeUsed && (
                <>
                  <p role='status'>{t('channel_backup_check', { file: url.split('/').at(-1) })}</p>
                  <button type='button' className={ui.secondary} onClick={() => void exportCommunity()}>
                    {t('try_again')}
                  </button>
                </>
              )}
              {/* Opened apart from the app: the file comes from another site, and a used link shows an empty page.
                  A middle click opens it too, without a click event. */}
              {url !== usedUrl && (
                <a
                  className={maybeUsed ? ui.secondary : ui.primary}
                  href={url}
                  target='_blank'
                  rel='noopener noreferrer'
                  onClick={() => setUsedUrl(url)}
                  onAuxClick={({ button }) => button === 1 && setUsedUrl(url)}
                  onContextMenu={() => setMenuUrl(url)}
                >
                  {t('download_backup')}
                </a>
              )}
              {/* Only the owner can tell whether the file arrived: the browser reports nothing about a download. */}
              {maybeUsed && (
                <button
                  type='button'
                  className={ui.primary}
                  onClick={() => {
                    recordChannelBackup(channelAddress);
                    setOpen(false);
                  }}
                >
                  {t('channel_backup_saved')}
                </button>
              )}
            </>
          ) : state === 'failed' ? (
            <button type='button' className={ui.primary} onClick={() => void exportCommunity()}>
              {t('try_again')}
            </button>
          ) : (
            <p role='status'>{t('channel_backup_preparing')}</p>
          )}
        </div>
      </AppDialog>
    </section>
  );
};

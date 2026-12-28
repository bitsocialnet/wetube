import { Link } from 'react-router-dom';
import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import { Import, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChannelAvatar } from '../../components/channel-avatar';
import { ui } from '../../components/ui';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useMyChannels } from '../../hooks/use-my-channels';
import { channelPath, shortAddress } from '../../lib/channels';
import styles from './create.module.css';
import { HostingChoices } from './hosting-choices';
import { NewChannelForm } from './new-channel-form';

/** The viewer's channels, and how to start one. */
const Create = () => {
  const { t } = useTranslation();
  const account = useAccount();
  const channels = useMyChannels();
  const hasNode = Boolean(account?.pkcOptions?.pkcRpcClientsOptions?.[0]);
  useDocumentTitle(t('your_channels'));

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t('your_channels')}</h1>
      {channels.length > 0 && (
        <>
          <ul className={styles.channels}>
            {channels.map(({ address, title, avatarUrl }) => (
              <li key={address}>
                <Link to={channelPath(address)} className={styles.channel}>
                  <ChannelAvatar address={address} title={title} avatarUrl={avatarUrl} size={48} />
                  <span className={styles.channelName}>
                    <strong dir='auto'>{title || shortAddress(address)}</strong>
                    <span className={ui.hint}>{shortAddress(address)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className={styles.buttons}>
            <Link to='/create/video' className={ui.primary}>
              <Plus size={18} aria-hidden='true' />
              {t('publish_video')}
            </Link>
            <Link to='/create/import' className={ui.secondary}>
              <Import size={18} aria-hidden='true' />
              {t('import_videos')}
            </Link>
          </div>
        </>
      )}
      <section className={styles.section}>
        <h2>{channels.length > 0 ? t('start_another_channel') : t('start_a_channel')}</h2>
        <p>{t('channel_pitch')}</p>
        {!account ? <p role='status'>{t('creating_account')}</p> : hasNode ? <NewChannelForm account={account} /> : <HostingChoices account={account} />}
      </section>
    </div>
  );
};

export default Create;

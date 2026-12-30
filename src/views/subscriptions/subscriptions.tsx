import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAccount, useFeed } from '@bitsocial/bitsocial-react-hooks';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChannelAvatar } from '../../components/channel-avatar';
import { VideoGrid } from '../../components/video-grid';
import { useChannel } from '../../hooks/use-channel';
import { useListFilter } from '../../hooks/use-list-filter';
import { channelPath, getChannelIdentifier, getChannelName } from '../../lib/channels';
import { getBlock } from '../../lib/moderation';
import { videoPostsFilter } from '../../lib/video-sources';
import styles from './subscriptions.module.css';

const ChannelLink = ({ address }: { address: string }) => {
  const channel = useChannel(address, { onlyIfCached: true });
  const title = getChannelName(address, channel.title);
  // Followed by one of its addresses and blocked by the other.
  if (getBlock([channel.publicKey, channel.name])) return null;
  return (
    <Link className={styles.channel} to={channelPath(address)} title={address}>
      <ChannelAvatar address={address} title={title} avatarUrl={channel.suggested?.avatarUrl} size={56} />
      <span dir='auto'>{title}</span>
    </Link>
  );
};

const SubscribedVideos = ({ addresses }: { addresses: string[] }) => {
  const { t } = useTranslation();
  const communities = useMemo(() => addresses.map(getChannelIdentifier), [addresses]);
  // Subscriptions use exact addresses, but useFeed groups known names and keys into a single channel.
  const channelCount = useMemo(() => new Set(communities.map(({ publicKey, name }) => publicKey ?? name)).size, [communities]);
  const filter = useListFilter(videoPostsFilter, { communities });
  const result = useFeed({ communities, sortType: 'new', postsPerPage: 24, filter });
  return (
    <>
      <nav className={styles.channels} aria-label={t('subscriptions')}>
        {addresses.map((address) => (
          <ChannelLink key={address} address={address} />
        ))}
      </nav>
      <h2 className={styles.latest}>{t('latest')}</h2>
      <VideoGrid key={filter.key} result={result} channelCount={channelCount} sort='new' showNewVideos emptyMessage={t('no_videos_yet')} />
    </>
  );
};

const Subscriptions = () => {
  const { t } = useTranslation();
  const account = useAccount();
  const subscriptions: string[] | undefined = account?.subscriptions;
  // A channel this app does not show is not loaded here either.
  const addresses = useMemo(() => subscriptions?.filter((address) => !getBlock([address])), [subscriptions]);

  return (
    <section>
      <h1 className={styles.title}>{t('subscriptions')}</h1>
      {!account ? (
        <p className={styles.message} role='status'>
          {t('loading_videos')}
        </p>
      ) : addresses?.length ? (
        <SubscribedVideos key={account.id} addresses={addresses} />
      ) : (
        <div className={styles.empty}>
          <Users size={52} strokeWidth={1.5} aria-hidden='true' />
          <p className={styles.message}>{t('subscriptions_empty')}</p>
          <Link className={styles.browse} to='/'>
            {t('browse_videos')}
          </Link>
        </div>
      )}
    </section>
  );
};

export default Subscriptions;

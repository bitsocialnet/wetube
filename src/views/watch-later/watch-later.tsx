import { useMemo } from 'react';
import { Button } from '@ui-sdk/react/button';
import { Link } from 'react-router-dom';
import { useReportError } from '../../hooks/use-report-error';
import { useComment } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { VideoCard } from '../../components/video-card';
import { useWatchLater } from '../../hooks/use-watch-later';
import { getChannelIdentifier } from '../../lib/channels';
import { isPlayableVideoPost } from '../../lib/video-sources';
import { toggleWatchLater, type SavedVideo } from '../../lib/watch-later';
import styles from './watch-later.module.css';

const SavedVideoCard = ({ video }: { video: SavedVideo }) => {
  const { t } = useTranslation();
  const { channelAddress, cid } = video;
  const community = useMemo(() => (/\.eth$/i.test(channelAddress) ? undefined : getChannelIdentifier(channelAddress)), [channelAddress]);
  const post = useComment(community ? { commentCid: cid, community, autoUpdate: false } : undefined);
  useReportError(post.error);
  if (post.timestamp && isPlayableVideoPost(post)) {
    return <VideoCard post={{ ...post, cid, communityAddress: post.communityAddress ?? channelAddress }} />;
  }

  const error = community ? post.error?.message : channelAddress;
  const message = error ? t('could_not_load_video', { error }) : post.timestamp ? t('no_playable_source') : t('loading_video');
  return (
    <article className={styles.unavailable}>
      <p role='status'>{message}</p>
      <Button
        className={styles.remove}
        aria-label={t('remove_watch_later') + ' · ' + channelAddress + ' · ' + cid}
        onClick={() => toggleWatchLater({ channelAddress, cid })}
      >
        {t('remove_watch_later')}
      </Button>
    </article>
  );
};

const WatchLater = () => {
  const { t } = useTranslation();
  const saved = useWatchLater();

  return (
    <section>
      <h1 className={styles.title}>{t('watch_later')}</h1>
      <p className={styles.note}>{t('watch_later_note')}</p>
      {saved.length === 0 ? (
        <div className={styles.empty}>
          <p>{t('watch_later_empty', { button: t('watch_later') })}</p>
          <Link className={styles.browse} to='/'>
            {t('browse_videos')}
          </Link>
        </div>
      ) : (
        <div className={styles.grid}>
          {saved.map((video) => (
            <SavedVideoCard key={video.cid} video={video} />
          ))}
        </div>
      )}
    </section>
  );
};

export default WatchLater;

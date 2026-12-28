import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { ChannelAvatar } from '../../components/channel-avatar';
import { UnlistedNotice } from '../../components/notice';
import { SubscribeButton } from '../../components/subscribe-button';
import { ui } from '../../components/ui';
import type { useChannel } from '../../hooks/use-channel';
import { canCustomize, canPublish, useChannelRole } from '../../hooks/use-channel-role';
import { useFormat } from '../../hooks/use-format';
import { useHorizontalOverflow } from '../../hooks/use-horizontal-overflow';
import { getKnownVideoCount } from '../../lib/channel-posts';
import { getChannelName, shortAddress } from '../../lib/channels';
import { ChannelAbout } from './channel-about';
import { CustomizeChannel } from './customize-channel';
import styles from './channel.module.css';

interface ChannelHeaderProps {
  channelAddress: string;
  channel: ReturnType<typeof useChannel>;
}

// The banner the channel sets (community.suggested.bannerUrl). As on YouTube, a channel without one has no block there.
const Banner = ({ url }: { url: string | undefined }) => {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!url || failedUrl === url) return null;
  return (
    <div className={styles.banner}>
      <img src={url} alt='' referrerPolicy='no-referrer' onError={() => setFailedUrl(url)} />
    </div>
  );
};

/** YouTube's channel header: banner, avatar, name, counts, a one-line description and Subscribe. */
export const ChannelHeader = ({ channelAddress, channel }: ChannelHeaderProps) => {
  const { t, count } = useFormat();
  const aboutRef = useRef<HTMLDialogElement>(null);
  const [customizing, setCustomizing] = useState(false);
  const role = useChannelRole(channel);
  const loaded = Boolean(channel.updatedAt);
  const title = getChannelName(channelAddress, channel.title);
  const description = (channel.description ?? '').replace(/\s+/g, ' ').trim();
  // A loaded channel without posts may publish no posts field at all.
  const videoCount = loaded ? getKnownVideoCount(channel.posts ?? {}) : undefined;
  const { ref: descriptionRef, end: descriptionOverflows } = useHorizontalOverflow<HTMLSpanElement>();

  return (
    <header className={styles.header}>
      <Banner url={channel.suggested?.bannerUrl} />
      <div className={styles.identity}>
        <ChannelAvatar className={styles.avatar} address={channelAddress} title={title} avatarUrl={channel.suggested?.avatarUrl} />
        <div className={styles.info}>
          <h1 className={styles.title} dir='auto'>
            {title}
          </h1>
          <p className={styles.metadata}>
            <span className={styles.address} title={channelAddress}>
              {shortAddress(channelAddress)}
            </span>
            {videoCount !== undefined && <span>{videoCount === 1 ? t('one_video') : t('x_videos', { number: count(videoCount) })}</span>}
          </p>
          {/* One line that fades out before "…more", which opens the channel's About dialog. */}
          <div className={styles.description}>
            <span ref={descriptionRef} className={styles.descriptionText} data-faded={descriptionOverflows || undefined} dir='auto'>
              {description || t('more_about_channel')}
            </span>
            <button
              type='button'
              className={styles.descriptionMore}
              aria-haspopup='dialog'
              aria-label={t('more_about_channel')}
              onClick={() => aboutRef.current?.showModal()}
            >
              {t('more')}
            </button>
          </div>
          <div className={styles.headerActions}>
            {canPublish(role) ? (
              <Link to={`/create/video?${new URLSearchParams({ channel: channelAddress })}`} className={ui.primary}>
                <Plus size={18} aria-hidden='true' />
                {t('publish_video')}
              </Link>
            ) : (
              <SubscribeButton channelAddress={channelAddress} channelTitle={title} size='large' />
            )}
            {canCustomize(role) && (
              <button type='button' className={ui.secondary} aria-haspopup='dialog' onClick={() => setCustomizing(true)}>
                <Pencil size={18} aria-hidden='true' />
                {t('customize_channel')}
              </button>
            )}
          </div>
          {loaded && <UnlistedNotice channelAddress={channelAddress} own={Boolean(role)} />}
          {!loaded && !channel.error && (
            <p className={styles.status} role='status'>
              {t('connecting_to_channel')}
            </p>
          )}
          {channel.error && (
            <p className={styles.error} role='alert'>
              {t('could_not_load_channel', { error: channel.error.message })}
            </p>
          )}
        </div>
      </div>
      {customizing && <CustomizeChannel channelAddress={channelAddress} channel={channel} onClose={() => setCustomizing(false)} />}
      <ChannelAbout
        dialogRef={aboutRef}
        channelAddress={channelAddress}
        title={title}
        description={channel.description}
        createdAt={channel.createdAt}
        videoCount={videoCount}
      />
    </header>
  );
};

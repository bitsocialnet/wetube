import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AdultGate, BlockedNotice } from '../../components/notice';
import { useChannel } from '../../hooks/use-channel';
import { canPublish, useChannelRole } from '../../hooks/use-channel-role';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { getChannelAddressFromHandle, getChannelIdentifier, getChannelSection, getChannelName } from '../../lib/channels';
import { getBlock, isAdultChannel } from '../../lib/moderation';
import { ChannelBackup } from './channel-backup';
import { ChannelHeader } from './channel-header';
import { ChannelHealth } from './channel-health';
import { ChannelHome } from './channel-home';
import { ChannelPosts } from './channel-posts';
import { ChannelSearch } from './channel-search';
import { ChannelTabs } from './channel-tabs';
import { ChannelVideos } from './channel-videos';
import styles from './channel.module.css';

const Channel = () => {
  const { channelHandle, channelSection } = useParams();
  const channelAddress = getChannelAddressFromHandle(channelHandle) ?? '';
  // The app only routes known sections here.
  const section = getChannelSection(channelSection) ?? 'home';
  const query = useSearchParams()[0].get('query')?.trim() ?? '';
  const linkBlock = getBlock([channelAddress]);
  const channel = useChannel(linkBlock ? undefined : channelAddress);
  const block = linkBlock ?? getBlock([channel.publicKey, channel.name]);
  const role = useChannelRole(channel);
  const runsChannel = Boolean(role);
  // Whoever sees the pages of an adult channel runs it or chose to open it, so its own lists hold nothing back.
  const adult = isAdultChannel(channel);
  const showsAdult = runsChannel || adult;
  useDocumentTitle(getChannelName(channelAddress, channel.title));
  const communities = useMemo(() => [getChannelIdentifier(channelAddress)], [channelAddress]);

  if (block) return <BlockedNotice entry={block} />;

  return (
    <AdultGate key={channelAddress} adult={adult && !runsChannel}>
      <div className={styles.page}>
        <ChannelHeader channelAddress={channelAddress} channel={channel} />
        <ChannelTabs channelAddress={channelAddress} section={section} query={query} />
        {/* Keyed by channel so moving between channels starts each section afresh. */}
        <div key={channelAddress} className={styles.section}>
          {canPublish(role) && (section === 'home' || section === 'videos') && (
            <>
              <ChannelBackup channelAddress={channelAddress} />
              <ChannelHealth channelAddress={channelAddress} communities={communities} />
            </>
          )}
          {section === 'home' && <ChannelHome channelAddress={channelAddress} communities={communities} showsAdult={showsAdult} />}
          {section === 'videos' && <ChannelVideos channelAddress={channelAddress} communities={communities} showsAdult={showsAdult} />}
          {section === 'posts' && <ChannelPosts communities={communities} showsAdult={showsAdult} />}
          {section === 'search' && <ChannelSearch communities={communities} query={query} showsAdult={showsAdult} />}
        </div>
      </div>
    </AdultGate>
  );
};

export default Channel;

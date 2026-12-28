import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from '@ui-sdk/react/toast';
import { useTranslation } from 'react-i18next';
import { VideoForm } from '../../components/video-form';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useIsMounted } from '../../hooks/use-is-mounted';
import { useMyChannels } from '../../hooks/use-my-channels';
import { usePublishVideo } from '../../hooks/use-publish-video';
import { channelPath, videoPath } from '../../lib/channels';
import { EMPTY_DRAFT, toVideoPost, type VideoDraft } from '../../lib/publish-video';
import { ChannelSelect } from './channel-select';
import styles from './create.module.css';

const PublishVideo = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const channels = useMyChannels();
  const requested = useSearchParams()[0].get('channel');
  const [chosen, setChosen] = useState(requested);
  const channel = channels.find(({ address }) => address === chosen) ?? channels[0];
  const publish = usePublishVideo(channel?.address);
  const mounted = useIsMounted();
  useDocumentTitle(t('publish_video'));

  const submit = async (draft: VideoDraft) => {
    const cid = await publish(toVideoPost(draft));
    toast(t('video_published'));
    if (mounted.current) navigate(cid ? videoPath(channel.address, cid) : channelPath(channel.address));
  };

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t('publish_video')}</h1>
      {channel ? (
        <VideoForm initial={EMPTY_DRAFT} submitLabel={t('publish')} onSubmit={submit}>
          {channels.length > 1 && <ChannelSelect channels={channels} value={channel.address} onChange={setChosen} />}
        </VideoForm>
      ) : (
        <p>
          {t('no_channel_yet')} <Link to='/create'>{t('start_a_channel')}</Link>
        </p>
      )}
    </div>
  );
};

export default PublishVideo;

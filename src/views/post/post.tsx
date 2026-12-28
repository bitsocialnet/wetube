import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Comments } from '../../components/comments';
import { AdultGate, BlockedNotice, UnlistedNotice } from '../../components/notice';
import { PostCard } from '../../components/post-card';
import { ReportDialog } from '../../components/report-dialog';
import { ui } from '../../components/ui';
import { useChannelPost } from '../../hooks/use-channel-post';
import { postPath, videoPath } from '../../lib/channels';
import { isPlayableVideoPost } from '../../lib/video-sources';
import styles from './post.module.css';

/** A channel's feed post on its own page, with its comments, like YouTube's /post pages. */
const Post = () => {
  const { t } = useTranslation();
  const { channelHandle, postCid = '' } = useParams();
  const { post, loaded, channelAddress, role, block, movedTo, adult } = useChannelPost(channelHandle, postCid);
  const [reporting, setReporting] = useState(false);

  if (block) return <BlockedNotice entry={block} />;
  if (movedTo) return <Navigate to={postPath(movedTo, postCid)} replace />;
  // A video's page is the watch page.
  if (loaded && isPlayableVideoPost(post)) return <Navigate to={videoPath(channelAddress, postCid)} replace />;

  return (
    <div className={styles.page}>
      {loaded && (post.deleted || post.removed) ? (
        <p className={styles.status} role='status'>
          {t('post_was_deleted')}
        </p>
      ) : loaded ? (
        <AdultGate key={postCid} adult={adult}>
          <UnlistedNotice channelAddress={channelAddress} own={Boolean(role)} />
          <PostCard post={post} layout='page' />
          <button type='button' className={ui.quiet} onClick={() => setReporting(true)}>
            {t('report')}
          </button>
          {reporting && <ReportDialog post={post} onClose={() => setReporting(false)} />}
          <Comments post={post} moderates={Boolean(role)} />
        </AdultGate>
      ) : (
        <p className={styles.status} role='status'>
          {post.error ? t('could_not_load_post', { error: post.error.message }) : t('loading_post')}
        </p>
      )}
    </div>
  );
};

export default Post;

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAccountEdits, useFeed, useIsAccountComment, type Comment, type CommunityIdentifier } from '@bitsocial/bitsocial-react-hooks';
import { EditVideoDialog } from '../../components/edit-video-dialog';
import { ui } from '../../components/ui';
import { useFormat } from '../../hooks/use-format';
import { useListFilter } from '../../hooks/use-list-filter';
import { useSourceHealth } from '../../hooks/use-source-health';
import { videoPath } from '../../lib/channels';
import { getUrgency, getVideoProblem, withOwnEdits, type VideoHealth } from '../../lib/source-health';
import { getVideo, getVideoSources, isPlayableVideoPost, parseVideoSource, videoPostsFilter, type VideoSource } from '../../lib/video-sources';
import styles from './channel.module.css';

// Checked without being asked. The owner can go on to the older ones.
const VIDEOS_AT_ONCE = 100;

interface ProblemRowProps {
  post: Comment;
  problem: VideoHealth;
  channelAddress: string;
  onEdit: (post: Comment) => void;
}

const ProblemRow = ({ post, problem, channelAddress, onEdit }: ProblemRowProps) => {
  const { t, language } = useFormat();
  const own = useIsAccountComment({ comment: post });
  const names = (sources: VideoSource[]) => new Intl.ListFormat(language, { type: 'conjunction' }).format(new Set(sources.map(({ label }) => label)));
  const { gone, noAnswer, left } = problem;
  return (
    <li className={styles.ownerRow}>
      <div className={styles.healthText}>
        <Link to={videoPath(channelAddress, post.cid)} className={styles.healthTitle} dir='auto'>
          {getVideo(post)?.title || t('untitled_video')}
        </Link>
        {left.length === 0 && <span className={ui.error}>{t('health_nothing_plays')}</span>}
        {gone.length > 0 && <span className={ui.hint}>{t('health_gone', { sources: names(gone) })}</span>}
        {noAnswer.length > 0 && <span className={ui.hint}>{t('health_no_answer', { sources: names(noAnswer) })}</span>}
        {left.length === 1 && <span className={ui.hint}>{t('health_only_source', { source: names(left) })}</span>}
      </div>
      {own && (
        <button type='button' className={ui.secondary} aria-haspopup='dialog' onClick={() => onEdit(post)}>
          {t('edit_video')}
        </button>
      )}
    </li>
  );
};

interface ChannelHealthProps {
  channelAddress: string;
  communities: CommunityIdentifier[];
}

/** Tells a channel's owner which of its videos have a dead source, or only one. */
export const ChannelHealth = ({ channelAddress, communities }: ChannelHealthProps) => {
  const { t } = useFormat();
  const [editing, setEditing] = useState<Comment>();
  const filter = useListFilter(videoPostsFilter, { showsAdult: true });
  const { feed, hasMore, loadMore } = useFeed({ communities, sortType: 'new', postsPerPage: VIDEOS_AT_ONCE, filter });
  const { accountEdits } = useAccountEdits();
  const videos = useMemo(
    () =>
      withOwnEdits(feed, accountEdits)
        .filter(isPlayableVideoPost)
        .map((post) => ({
          post,
          sources: getVideoSources(post),
          linkUrl: post.link && parseVideoSource(post.link, { linkHtmlTagName: post.linkHtmlTagName })?.playUrl,
        })),
    [feed, accountEdits],
  );
  const answers = useSourceHealth(useMemo(() => videos.flatMap(({ sources }) => sources), [videos]));
  const problems = videos
    .flatMap(({ post, sources, linkUrl }) => {
      const problem = getVideoProblem(sources, answers, linkUrl);
      return problem ? [{ post, problem }] : [];
    })
    .sort((a, b) => getUrgency(a.problem) - getUrgency(b.problem));
  const checked = videos.filter(({ sources }) => sources.every(({ playUrl }) => playUrl in answers)).length;

  if (videos.length === 0) return null;
  const progress = checked < videos.length ? t('health_checking', { done: checked, total: videos.length }) : undefined;
  return (
    <section className={styles.ownerNote} aria-label={t('health_title')}>
      {problems.length > 0 ? (
        <details>
          <summary className={styles.ownerSummary}>{t('health_problems', { number: problems.length })}</summary>
          <ul className={styles.healthList}>
            {problems.map(({ post, problem }) => (
              <ProblemRow key={post.cid} post={post} problem={problem} channelAddress={channelAddress} onEdit={setEditing} />
            ))}
          </ul>
        </details>
      ) : (
        !progress && <p className={styles.ownerSummary}>{t('health_fine')}</p>
      )}
      <p className={ui.hint} role='status'>
        {progress ?? t('health_private')}
      </p>
      {!progress && hasMore && videos.length >= VIDEOS_AT_ONCE && (
        <button type='button' className={ui.quiet} onClick={() => void loadMore()}>
          {t('health_older')}
        </button>
      )}
      {editing && <EditVideoDialog post={editing} channelAddress={channelAddress} onClose={() => setEditing(undefined)} />}
    </section>
  );
};

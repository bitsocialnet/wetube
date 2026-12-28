import { useMemo } from 'react';
import { useAccountVotes, useComments, type Comment } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import type { StoredVideo } from '../../components/stored-videos';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useListFilter } from '../../hooks/use-list-filter';
import { getChannelIdentifier } from '../../lib/channels';
import { videoPostsFilter } from '../../lib/video-sources';
import { LibraryPage } from './library-page';

/** The videos the account liked. Its likes on comments and posts are votes too; they have no video to show. */
export const LikedVideos = () => {
  const { t } = useTranslation();
  const { accountVotes } = useAccountVotes({ vote: 1, sortType: 'new' });
  useDocumentTitle(t('liked_videos'));
  const likes = useMemo(
    () =>
      accountVotes.flatMap(({ commentCid, communityAddress }): StoredVideo[] =>
        // WeTube loads nothing from .eth channels.
        commentCid && communityAddress && !/\.eth$/i.test(communityAddress) ? [{ cid: commentCid, channelAddress: communityAddress }] : [],
      ),
    [accountVotes],
  );
  // A vote does not say what it is on. The cards load that, and what turns out not to be a video leaves the list here,
  // so the next likes move up.
  const { comments } = useComments({ commentCids: useMemo(() => likes.map(({ cid }) => cid), [likes]), onlyIfCached: true });
  const communities = useMemo(() => [...new Set(likes.map(({ channelAddress }) => channelAddress))].map(getChannelIdentifier), [likes]);
  const { filter } = useListFilter(videoPostsFilter, { communities });
  const videos = likes.filter(({ channelAddress }, index) => {
    const comment = comments[index];
    return !comment?.timestamp || filter({ ...comment, communityAddress: comment.communityAddress ?? channelAddress } as Comment);
  });
  return <LibraryPage title={t('liked_videos')} note={t('liked_note')} empty={t('liked_empty')} videos={videos} />;
};

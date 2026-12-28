import { useMemo } from 'react';
import { useAccountVotes } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import type { StoredVideo } from '../../components/stored-videos';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { LibraryPage } from './library-page';

/** The videos the account liked. Its likes on comments and posts are votes too; they have no video to show. */
export const LikedVideos = () => {
  const { t } = useTranslation();
  const { accountVotes } = useAccountVotes({ vote: 1, sortType: 'new' });
  useDocumentTitle(t('liked_videos'));
  const videos = useMemo(
    () =>
      accountVotes.flatMap((vote): StoredVideo[] => (vote.commentCid && vote.communityAddress ? [{ cid: vote.commentCid, channelAddress: vote.communityAddress }] : [])),
    [accountVotes],
  );
  return <LibraryPage title={t('liked_videos')} note={t('liked_note')} empty={t('liked_empty')} videos={videos} />;
};

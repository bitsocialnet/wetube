import { useTranslation } from 'react-i18next';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useWatchLater } from '../../hooks/use-watch-later';
import { toggleWatchLater } from '../../lib/watch-later';
import { LibraryPage } from './library-page';

export const WatchLater = () => {
  const { t } = useTranslation();
  useDocumentTitle(t('watch_later'));
  return (
    <LibraryPage
      title={t('watch_later')}
      note={t('watch_later_note')}
      empty={t('watch_later_empty', { button: t('watch_later') })}
      videos={useWatchLater()}
      removeLabel={t('remove_watch_later')}
      onRemove={toggleWatchLater}
    />
  );
};

import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { usePreferences } from '../../hooks/use-preferences';
import { useWatchHistory } from '../../hooks/use-watch-history';
import { setPreferences } from '../../lib/preferences';
import { clearHistory, removeFromHistory } from '../../lib/watch-history';
import { LibraryPage } from './library-page';

export const History = () => {
  const { t } = useTranslation();
  const history = useWatchHistory();
  const { keepHistory } = usePreferences();
  useDocumentTitle(t('history'));
  return (
    <LibraryPage
      title={t('history')}
      note={keepHistory ? t('history_note') : t('history_paused')}
      empty={t('history_empty')}
      videos={history}
      removeLabel={t('remove_from_history')}
      onRemove={({ cid }) => removeFromHistory(cid)}
      actions={
        <>
          <button type='button' className={ui.secondary} onClick={() => setPreferences({ keepHistory: !keepHistory })}>
            {keepHistory ? t('pause_history') : t('resume_history')}
          </button>
          {history.length > 0 && (
            <button type='button' className={ui.secondary} onClick={clearHistory}>
              {t('clear_history')}
            </button>
          )}
        </>
      }
    />
  );
};

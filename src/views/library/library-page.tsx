import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StoredVideos, type StoredVideo } from '../../components/stored-videos';
import { ui } from '../../components/ui';
import styles from './library.module.css';

// Every card loads its video from peers, so a long list shows a page at a time.
const PAGE_SIZE = 24;

interface LibraryPageProps {
  title: string;
  note: string;
  empty: string;
  videos: StoredVideo[];
  removeLabel?: string;
  onRemove?: (video: StoredVideo) => void;
  actions?: ReactNode;
}

/** A list of videos the viewer kept: Watch later, History and Liked videos. */
export const LibraryPage = ({ title, note, empty, videos, removeLabel, onRemove, actions }: LibraryPageProps) => {
  const { t } = useTranslation();
  const [shown, setShown] = useState(PAGE_SIZE);
  return (
    <section>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.header}>
        <p className={styles.note}>{note}</p>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {videos.length === 0 ? (
        <div className={styles.empty}>
          <p>{empty}</p>
          <Link className={`${ui.secondary} ${styles.browse}`} to='/'>
            {t('browse_videos')}
          </Link>
        </div>
      ) : (
        <>
          <StoredVideos videos={videos.slice(0, shown)} removeLabel={removeLabel} onRemove={onRemove} />
          {videos.length > shown && (
            <div className={ui.actions}>
              <button type='button' className={ui.secondary} onClick={() => setShown(shown + PAGE_SIZE)}>
                {t('show_more')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

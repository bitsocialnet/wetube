import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useFeed } from '@bitsocial/bitsocial-react-hooks';
import { ui } from '../../components/ui';
import { PublicationAbandoned } from '../../hooks/use-awaited-publication';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { useFormat } from '../../hooks/use-format';
import { useIsMounted } from '../../hooks/use-is-mounted';
import { useMyChannels } from '../../hooks/use-my-channels';
import { usePublishVideo } from '../../hooks/use-publish-video';
import { channelPath, getChannelIdentifier } from '../../lib/channels';
import {
  fetchFullDescription,
  fetchPeerTubeVideos,
  getImportOutcome,
  getItemLinks,
  getPeerTubeVideosApi,
  mergeFoundVideos,
  parseTakeoutVideos,
  toImportDraft,
  type FoundVideo,
  type ImportItem,
  type ImportOutcome,
} from '../../lib/import-videos';
import { toVideoPost } from '../../lib/publish-video';
import { getVideoSources, parseVideoSource, videoPostsFilter } from '../../lib/video-sources';
import { ChannelSelect } from './channel-select';
import styles from './create.module.css';

// Everything a channel already has is loaded before importing into it, up to this many videos.
const KNOWN_POSTS = 5_000;

/** Publishes a creator's videos from their own YouTube export and their PeerTube channel. The browser does all of it. */
const ImportVideos = () => {
  const { t, language } = useFormat();
  const channels = useMyChannels();
  const [chosen, setChosen] = useState<string>();
  const channel = channels.find(({ address }) => address === chosen) ?? channels[0];
  const [youTube, setYouTube] = useState<FoundVideo[]>([]);
  const [peerTube, setPeerTube] = useState<FoundVideo[]>([]);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [outcomes, setOutcomes] = useState<Record<string, ImportOutcome>>({});
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string>();
  const [asking, setAsking] = useState(false);
  const stopped = useRef(false);
  const mounted = useIsMounted();
  const publish = usePublishVideo(channel?.address);
  useDocumentTitle(t('import_videos'));

  const communities = useMemo(() => (channel ? [getChannelIdentifier(channel.address)] : []), [channel]);
  const { feed, hasMore } = useFeed({ communities, sortType: 'new', postsPerPage: KNOWN_POSTS, filter: videoPostsFilter });
  const known = useMemo(() => new Set(feed.flatMap((post) => getVideoSources(post).map(({ playUrl }) => playUrl))), [feed]);
  // Publishing before this would repeat the videos that have not loaded yet.
  const knowsChannel = !hasMore || feed.length >= KNOWN_POSTS;
  const items = useMemo(() => mergeFoundVideos([youTube, peerTube]), [youTube, peerTube]);
  const isKnown = (item: ImportItem) => getItemLinks(item).some((url) => known.has(parseVideoSource(url)?.playUrl ?? ''));
  const isDone = (item: ImportItem) => getImportOutcome(outcomes, item)?.state === 'done';
  const isSkipped = (item: ImportItem) => getItemLinks(item).some((link) => skipped.has(link));
  const isWaiting = (item: ImportItem) => !isSkipped(item) && !isDone(item) && !isKnown(item);
  const waiting = items.filter(isWaiting);
  const published = Object.values(outcomes).filter(({ state }) => state === 'done').length;

  const readTakeout = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const found = parseTakeoutVideos(await file.text());
    setError(found ? undefined : t('import_not_takeout'));
    if (found) setYouTube(found);
  };

  const readPeerTube = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const api = getPeerTubeVideosApi(String(new FormData(event.currentTarget).get('peertube')));
    if (!api) return setError(t('import_not_peertube'));
    setError(undefined);
    setAsking(true);
    try {
      setPeerTube(await fetchPeerTubeVideos(api));
    } catch (failure) {
      console.warn('Could not list a PeerTube channel', failure);
      setError(t('import_peertube_failed'));
    }
    setAsking(false);
  };

  // One at a time: the channel's node signs in every post before it takes the next.
  const publishAll = async () => {
    stopped.current = false;
    setRunning(true);
    // The first channel of the list is only a default, and another one can load above it meanwhile.
    setChosen(channel.address);
    const report = (item: ImportItem, outcome: ImportOutcome) => setOutcomes((current) => ({ ...current, [item.link]: outcome }));
    for (const item of waiting) {
      if (stopped.current || !mounted.current) break;
      report(item, { state: 'publishing' });
      try {
        const date = item.publishedAt && new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(item.publishedAt * 1_000);
        const description = await fetchFullDescription(item);
        const nextSecond = new Promise((resolve) => setTimeout(resolve, 1_000));
        await publish(toVideoPost(toImportDraft(item, [date && t('first_published', { date }), description].filter(Boolean).join('\n\n'))));
        // Posts are dated by the second, and two in the same one would lose their order.
        await nextSecond;
        report(item, { state: 'done' });
      } catch (failure) {
        // Closing the channel's question stops the import, like its Stop button.
        report(item, failure instanceof PublicationAbandoned ? { state: 'waiting' } : { state: 'failed', reason: (failure as Error).message });
        // After a failure, the next ones would most likely fail the same way.
        break;
      }
    }
    setRunning(false);
  };

  const choose = (address: string) => {
    setChosen(address);
    setOutcomes({});
  };

  const toggle = (item: ImportItem) => {
    const links = getItemLinks(item);
    setSkipped(isSkipped(item) ? new Set([...skipped].filter((link) => !links.includes(link))) : new Set([...skipped, item.link]));
  };

  // What the person can still choose: videos the channel does not have yet.
  const open = items.filter((item) => !isDone(item) && !isKnown(item));
  const toggleAll = () => setSkipped(waiting.length === open.length ? new Set(open.map(({ link }) => link)) : new Set());

  const describe = (item: ImportItem) => {
    const outcome = getImportOutcome(outcomes, item);
    if (outcome?.state === 'done') return t('import_done');
    if (outcome?.state === 'publishing') return t('publishing');
    if (outcome?.state === 'failed') return t('import_failed', { reason: outcome.reason || t('publish_failed') });
    if (isKnown(item)) return t('import_known');
    return getItemLinks(item)
      .map((url) => parseVideoSource(url)?.label)
      .join(' · ');
  };

  if (!channel)
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>{t('import_videos')}</h1>
        <p>
          {t('no_channel_yet')} <Link to='/create'>{t('start_a_channel')}</Link>
        </p>
      </div>
    );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t('import_videos')}</h1>
      <p>{t('import_note')}</p>
      {channels.length > 1 && <ChannelSelect channels={channels} value={channel.address} disabled={running} onChange={choose} />}
      <div className={styles.choices}>
        <section className={styles.choice}>
          <h2>{t('import_from_youtube')}</h2>
          <p>{t('import_takeout_note')}</p>
          <a href='https://takeout.google.com/settings/takeout/custom/youtube' target='_blank' rel='noopener noreferrer'>
            {t('import_open_takeout')}
          </a>
          <label className={ui.field}>
            <span className={ui.label}>{t('import_choose_file')}</span>
            <input type='file' accept='.csv,text/csv' disabled={running} onChange={(event) => void readTakeout(event)} />
          </label>
        </section>
        <section className={styles.choice}>
          <h2>{t('import_from_peertube')}</h2>
          <p>{t('import_peertube_note')}</p>
          <form onSubmit={(event) => void readPeerTube(event)}>
            <label className={ui.field}>
              <span className={ui.label}>{t('import_peertube_address')}</span>
              <input name='peertube' type='url' className={ui.input} placeholder='https://tilvids.com/c/…' autoComplete='off' disabled={running} />
            </label>
            <div className={ui.actions}>
              <button type='submit' className={ui.secondary} disabled={running || asking}>
                {asking ? t('import_searching') : t('import_find')}
              </button>
            </div>
          </form>
        </section>
      </div>
      {error && (
        <p className={ui.error} role='alert'>
          {error}
        </p>
      )}
      {items.length > 0 && (
        <>
          <div className={styles.importBar}>
            <p role='status'>
              {!knowsChannel
                ? t('loading_videos')
                : published > 0
                  ? t('import_progress', { done: published, waiting: waiting.length })
                  : t('import_found', { found: items.length, waiting: waiting.length })}
            </p>
            {running ? (
              <button type='button' className={ui.secondary} onClick={() => (stopped.current = true)}>
                {t('import_stop')}
              </button>
            ) : (
              <button type='button' className={ui.primary} disabled={waiting.length === 0 || !knowsChannel} onClick={() => void publishAll()}>
                {t('publish')}
              </button>
            )}
          </div>
          <p className={ui.hint}>{t('import_rights')}</p>
          <ul className={styles.importList}>
            {open.length > 1 && (
              <li>
                <label className={styles.importItem}>
                  <input type='checkbox' checked={waiting.length === open.length} disabled={running} onChange={toggleAll} />
                  <span className={styles.importText}>{t('import_select_all')}</span>
                </label>
              </li>
            )}
            {items.map((item) => (
              <li key={item.link}>
                <label className={styles.importItem}>
                  <input type='checkbox' checked={isDone(item) || isWaiting(item)} disabled={running || isDone(item) || isKnown(item)} onChange={() => toggle(item)} />
                  <span className={styles.importText}>
                    <span dir='auto'>{item.title || t('untitled_video')}</span>
                    <span className={getImportOutcome(outcomes, item)?.state === 'failed' ? ui.error : ui.hint}>{describe(item)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {published > 0 && !running && (
        <Link to={channelPath(channel.address)} className={ui.secondary}>
          {t('open_channel')}
        </Link>
      )}
    </div>
  );
};

export default ImportVideos;

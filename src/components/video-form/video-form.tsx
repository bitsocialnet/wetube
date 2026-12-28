import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUp, Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PublicationAbandoned } from '../../hooks/use-awaited-publication';
import { getDraftProblem, getDraftSource, isValidPostLink, type DraftProblem, type VideoDraft } from '../../lib/publish-video';
import { fetchVideoTitle } from '../../lib/video-details';
import { ui } from '../ui';
import styles from './video-form.module.css';

interface VideoFormProps {
  initial: VideoDraft;
  /** The title and the link of a published video cannot change. */
  published?: boolean;
  submitLabel: string;
  /** Shown before the title, such as the choice of channel. */
  children?: ReactNode;
  onCancel?: () => void;
  /** Resolves when the channel has accepted the video, and rejects with the message to show. */
  onSubmit: (draft: VideoDraft) => Promise<void>;
}

// Rows need an identity of their own: two can hold the same text while they are being edited.
interface MirrorRow {
  id: number;
  url: string;
}
let nextRowId = 0;
const toRow = (url: string): MirrorRow => ({ id: nextRowId++, url });

const Recognized = ({ url, valid }: { url: string; valid: boolean }) => {
  const { t } = useTranslation();
  if (!url.trim()) return null;
  return valid ? <p className={ui.hint}>{t('plays_from', { source: getDraftSource(url)?.label })}</p> : <p className={ui.error}>{t('source_not_supported')}</p>;
};

/** A video's title, link, mirrors and description, to publish it or to change it later. */
export const VideoForm = ({ initial, published = false, submitLabel, children, onCancel, onSubmit }: VideoFormProps) => {
  const { t } = useTranslation();
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const [rows, setRows] = useState(() => (initial.mirrors.length > 0 ? initial.mirrors : ['']).map(toRow));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const problems: Record<DraftProblem, string> = {
    title: t('video_needs_title'),
    link: t('video_needs_link'),
    mirror: t('mirror_not_supported'),
    length: t('description_too_long'),
  };

  const change = (changes: Partial<VideoDraft>) => setDraft((current) => ({ ...current, ...changes }));
  // Leaving the link field fills in an empty title with the one the video has there.
  const suggestTitle = async () => {
    const source = !published && !draft.title ? getDraftSource(draft.link) : undefined;
    const title = source && (await fetchVideoTitle(source));
    if (title) setDraft((current) => (current.title || current.link !== draft.link ? current : { ...current, title }));
  };
  const moveUp = (index: number) =>
    setRows((current) => {
      const next = [...current];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const complete = { ...draft, mirrors: rows.map((row) => row.url) };
    const problem = getDraftProblem(complete, published);
    if (problem) return setError(problems[problem]);
    setError(undefined);
    setSending(true);
    try {
      await onSubmit(complete);
    } catch (failure) {
      if (!(failure instanceof PublicationAbandoned)) setError((failure instanceof Error && failure.message) || t('publish_failed'));
      setSending(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate>
      {children}
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-link`}>
          {t('video_link')}
        </label>
        <input
          id={`${id}-link`}
          className={ui.input}
          type='url'
          value={draft.link}
          disabled={published}
          placeholder='https://'
          autoComplete='off'
          onChange={(event) => change({ link: event.target.value })}
          onBlur={() => void suggestTitle()}
        />
        {published ? <p className={ui.hint}>{t('link_is_permanent')}</p> : <Recognized url={draft.link} valid={isValidPostLink(draft.link)} />}
      </div>
      <fieldset className={styles.mirrors}>
        <legend className={ui.label}>{t('mirrors')}</legend>
        <p className={ui.hint}>{t('mirrors_note')}</p>
        {rows.map((row, index) => (
          <div key={row.id}>
            <div className={styles.mirror}>
              <input
                className={ui.input}
                type='url'
                value={row.url}
                placeholder={t('mirror_placeholder')}
                aria-label={t('mirror_number', { number: index + 1 })}
                autoComplete='off'
                onChange={(event) => setRows((current) => current.map((entry) => (entry.id === row.id ? { ...entry, url: event.target.value } : entry)))}
              />
              {index > 0 && (
                <button type='button' className={ui.quiet} aria-label={t('move_mirror_up', { number: index + 1 })} title={t('move_up')} onClick={() => moveUp(index)}>
                  <ArrowUp size={18} aria-hidden='true' />
                </button>
              )}
              <button
                type='button'
                className={ui.quiet}
                aria-label={t('remove_mirror', { number: index + 1 })}
                title={t('remove')}
                onClick={() => setRows((current) => current.filter((entry) => entry.id !== row.id))}
              >
                <X size={18} aria-hidden='true' />
              </button>
            </div>
            <Recognized url={row.url} valid={Boolean(getDraftSource(row.url))} />
          </div>
        ))}
        <button type='button' className={ui.secondary} onClick={() => setRows((current) => [...current, toRow('')])}>
          <Plus size={18} aria-hidden='true' />
          {t('add_mirror')}
        </button>
      </fieldset>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-title`}>
          {t('title')}
        </label>
        <input
          id={`${id}-title`}
          className={ui.input}
          value={draft.title}
          disabled={published}
          maxLength={300}
          dir='auto'
          autoComplete='off'
          onChange={(event) => change({ title: event.target.value })}
        />
        {published && <p className={ui.hint}>{t('title_is_permanent')}</p>}
      </div>
      <div className={ui.field}>
        <label className={ui.label} htmlFor={`${id}-description`}>
          {t('description')}
        </label>
        <textarea
          id={`${id}-description`}
          className={ui.input}
          rows={5}
          value={draft.description}
          dir='auto'
          onChange={(event) => change({ description: event.target.value })}
        />
      </div>
      <label className={styles.adult}>
        <input type='checkbox' checked={draft.nsfw} onChange={(event) => change({ nsfw: event.target.checked })} />
        <span>
          {t('mark_adult')}
          <span className={ui.hint}>{t('mark_adult_note')}</span>
        </span>
      </label>
      {error && (
        <p className={ui.error} role='alert'>
          {error}
        </p>
      )}
      <div className={ui.actions}>
        {onCancel && (
          <button type='button' className={ui.quiet} onClick={onCancel}>
            {t('cancel')}
          </button>
        )}
        <button type='submit' className={ui.primary} disabled={sending}>
          {sending ? t('publishing') : submitLabel}
        </button>
      </div>
    </form>
  );
};

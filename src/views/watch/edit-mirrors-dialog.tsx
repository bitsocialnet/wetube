import { useRef, useState, type FormEvent } from 'react';
import type { Comment } from '@bitsocial/bitsocial-react-hooks';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@ui-sdk/react/dialog';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { Textarea } from '@ui-sdk/react/textarea';
import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { VideoFilePicker } from '../../components/video-file-picker';
import { useEditVideoMirrors } from '../../hooks/use-edit-video-mirrors';
import { useVideoFilePicker } from '../../hooks/use-video-file-picker';
import { getLocalMirrorPinConfig, pinLocalVideoMirror } from '../../lib/local-video-pin';
import type { ConfirmedMirrorEdit } from '../../lib/publish-video';
import { splitVideoContent } from '../../lib/video-sources';
import styles from './watch.module.css';

interface EditMirrorsDialogProps {
  post: Comment;
  channelAddress: string;
  onSaved: (edit: ConfirmedMirrorEdit) => void;
}

const errorLabel = (cause: unknown) => {
  if (cause instanceof Error) {
    if (cause.message === 'invalid_video_mirror') return 'invalid_video_mirrors';
    if (cause.message === 'video_mirrors_changed' || cause.message === 'video_publish_challenge') return cause.message;
  }
  return 'mirror_edit_failed';
};

export const EditMirrorsDialog = ({ post, channelAddress, onSaved }: EditMirrorsDialogProps) => {
  const { t } = useTranslation();
  const [initialContent, setInitialContent] = useState<string>();
  const [mirrorText, setMirrorText] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState<ReturnType<typeof errorLabel> | 'invalid_video_file' | 'video_pin_failed'>();
  const submitting = useRef(false);
  const picker = useVideoFilePicker({
    pin: pinLocalVideoMirror,
    submitting,
    onStart: () => setError(undefined),
    onPinned(mirror) {
      setMirrorText((draft) => {
        if (draft.split(/\r?\n/).some((line) => line.trim() === mirror)) return draft;
        return draft && !draft.endsWith('\n') ? draft + '\n' + mirror : draft + mirror;
      });
    },
    onError: setError,
    clearAfterPin: true,
  });
  const mirrors = mirrorText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const save = useEditVideoMirrors({ post, channelAddress, initialContent: initialContent ?? '', mirrors });
  const busy = status === 'saving';
  const unchanged = splitVideoContent(initialContent).mirrorUrls.join('\n') === mirrors.join('\n');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting.current || picker.isPending() || unchanged) return;
    submitting.current = true;
    setStatus('saving');
    setError(undefined);
    try {
      onSaved(await save());
      setInitialContent(undefined);
      setStatus('saved');
    } catch (cause) {
      setStatus('idle');
      setError(errorLabel(cause));
    } finally {
      submitting.current = false;
    }
  };

  return (
    <>
      <Dialog
        open={initialContent !== undefined}
        onOpenChange={(open, details) => {
          if (submitting.current) return details.cancel();
          picker.reset();
          if (open) {
            setInitialContent(post.content ?? '');
            setMirrorText(splitVideoContent(post.content).mirrorUrls.join('\n'));
            setStatus('idle');
            setError(undefined);
          } else {
            setInitialContent(undefined);
          }
        }}
      >
        <DialogTrigger className={styles.actionButton}>
          <Pencil size={18} aria-hidden='true' />
          {t('edit_mirrors')}
        </DialogTrigger>
        <DialogBackdrop className={styles.editorBackdrop} />
        <DialogContent className={styles.editorDialog} initialFocus='textarea'>
          <DialogTitle className={styles.title}>{t('edit_mirrors')}</DialogTitle>
          <form className={styles.editorForm} onSubmit={submit}>
            <Field name='mirrors' className={styles.editorField} invalid={error === 'invalid_video_mirrors' || undefined}>
              <FieldLabel>{t('video_mirrors')}</FieldLabel>
              <Textarea
                name='mirrors'
                rows={5}
                value={mirrorText}
                onChange={(event) => {
                  setMirrorText(event.target.value);
                  setError(undefined);
                }}
                spellCheck={false}
                disabled={busy}
                dir='ltr'
              />
              <FieldDescription className={styles.editorHint}>{t('video_mirrors_hint')}</FieldDescription>
            </Field>
            {getLocalMirrorPinConfig() && <VideoFilePicker picker={picker} hint='local_video_mirror_hint' disabled={busy} invalid={error === 'invalid_video_file'} />}
            {error && (
              <p role='alert' className={styles.editorError}>
                {t(error)}
              </p>
            )}
            <div className={styles.editorActions}>
              <DialogClose type='button' className={styles.actionButton} disabled={busy}>
                {t('cancel')}
              </DialogClose>
              <button type='submit' className={styles.editorSave} disabled={busy || picker.status === 'pinning' || unchanged}>
                {t(busy ? 'saving_mirrors' : 'save_changes')}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <span role='status' className={styles.editorStatus}>
        {status === 'saved' ? t('mirrors_saved') : ''}
      </span>
    </>
  );
};

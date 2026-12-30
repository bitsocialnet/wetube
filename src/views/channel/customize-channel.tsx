import { useMemo, useState, type FormEvent } from 'react';
import { usePublishCommunityEdit } from '@bitsocial/bitsocial-react-hooks';
import { toast } from '@ui-sdk/react/toast';
import { useTranslation } from 'react-i18next';
import { AppDialog, ui } from '../../components/ui';
import { PublicationAbandoned, useAwaitedPublication } from '../../hooks/use-awaited-publication';
import type { useChannel } from '../../hooks/use-channel';
import { useRenderedAction } from '../../hooks/use-rendered-action';
import { getAdultMarkEdit, isAdultChannel } from '../../lib/moderation';

interface CustomizeChannelProps {
  channelAddress: string;
  channel: ReturnType<typeof useChannel>;
  onClose: () => void;
}

const isImageUrl = (value: string) => !value || (/^https:\/\//i.test(value) && URL.canParse(value));

/** The channel's name, description, picture, banner and adult mark. The channel's node signs the change into its record. */
export const CustomizeChannel = ({ channelAddress, channel, onClose }: CustomizeChannelProps) => {
  const { t } = useTranslation();
  const { callbacks, wait } = useAwaitedPublication();
  const [edit, setEdit] = useState<Record<string, unknown>>();
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  // The mark can change elsewhere while the form is open. Saving something else must not undo that.
  const [adultWhenOpened] = useState(() => isAdultChannel(channel));
  const options = useMemo(
    () => ({
      communityAddress: channelAddress,
      ...edit,
      ...callbacks,
    }),
    [channelAddress, edit, callbacks],
  );
  const { publishCommunityEdit } = usePublishCommunityEdit(options);
  const send = useRenderedAction(publishCommunityEdit);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [title, description, avatarUrl, bannerUrl] = ['title', 'description', 'avatarUrl', 'bannerUrl'].map((name) => String(form.get(name)).trim());
    if (!title) return setError(t('channel_needs_name'));
    if (!isImageUrl(avatarUrl) || !isImageUrl(bannerUrl)) return setError(t('image_needs_https'));
    setError(undefined);
    setSaving(true);
    const adult = form.has('adult');
    const change = {
      title,
      description,
      suggested: { ...channel.suggested, avatarUrl: avatarUrl || undefined, bannerUrl: bannerUrl || undefined },
      ...(adult !== adultWhenOpened && getAdultMarkEdit(channel, adult)),
    };
    try {
      await wait(() => send(() => setEdit(change)));
      toast(t('changes_saved'));
      onClose();
    } catch (failure) {
      if (!(failure instanceof PublicationAbandoned)) setError((failure as Error).message || t('publish_failed'));
      setSaving(false);
    }
  };

  return (
    <AppDialog open title={t('customize_channel')} closeOnOutsidePress={false} onOpenChange={(open) => !open && onClose()}>
      <form onSubmit={(event) => void save(event)} noValidate>
        <label className={ui.field}>
          <span className={ui.label}>{t('channel_name')}</span>
          <input name='title' className={ui.input} defaultValue={channel.title ?? ''} maxLength={100} dir='auto' autoComplete='off' />
        </label>
        <label className={ui.field}>
          <span className={ui.label}>{t('description')}</span>
          <textarea name='description' className={ui.input} rows={4} defaultValue={channel.description ?? ''} dir='auto' />
        </label>
        <label className={ui.field}>
          <span className={ui.label}>{t('avatar_link')}</span>
          <input name='avatarUrl' type='url' className={ui.input} defaultValue={channel.suggested?.avatarUrl ?? ''} placeholder='https://' autoComplete='off' />
        </label>
        <label className={ui.field}>
          <span className={ui.label}>{t('banner_link')}</span>
          <input name='bannerUrl' type='url' className={ui.input} defaultValue={channel.suggested?.bannerUrl ?? ''} placeholder='https://' autoComplete='off' />
          <span className={ui.hint}>{t('banner_hint')}</span>
        </label>
        <label className={ui.check}>
          <input name='adult' type='checkbox' defaultChecked={adultWhenOpened} />
          <span>
            {t('mark_channel_adult')}
            <span className={ui.hint}>{t('mark_channel_adult_note')}</span>
          </span>
        </label>
        {error && (
          <p className={ui.error} role='alert'>
            {error}
          </p>
        )}
        <div className={ui.actions}>
          <button type='button' className={ui.quiet} onClick={onClose}>
            {t('cancel')}
          </button>
          <button type='submit' className={ui.primary} disabled={saving}>
            {saving ? t('publishing') : t('save')}
          </button>
        </div>
      </form>
    </AppDialog>
  );
};

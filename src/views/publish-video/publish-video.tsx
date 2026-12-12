import { useRef, useState, type FormEvent } from 'react';
import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select';
import { Textarea } from '@ui-sdk/react/textarea';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ChannelAvatar } from '../../components/channel-avatar';
import { VideoFilePicker } from '../../components/video-file-picker';
import { usePublishVideo } from '../../hooks/use-publish-video';
import { useVideoFilePicker } from '../../hooks/use-video-file-picker';
import { channelPath, shortAddress, videoPath } from '../../lib/channels';
import { getForgeRpcUrl } from '../../lib/forge-config';
import { readHostedChannels } from '../../lib/forge-hosting';
import { getLocalVideoPinConfig, pinLocalVideo } from '../../lib/local-video-pin';
import styles from './publish-video.module.css';

type Channels = ReturnType<typeof readHostedChannels>;
type PublishError =
  | 'invalid_video_title'
  | 'invalid_video_url'
  | 'invalid_video_mirrors'
  | 'video_publish_challenge'
  | 'video_publish_failed'
  | 'invalid_video_file'
  | 'video_pin_failed';

const publishErrorKey = (cause: unknown): PublishError => {
  if (cause instanceof Error) {
    if (cause.message === 'invalid_video_mirror') return 'invalid_video_mirrors';
    if (cause.message === 'invalid_video_title' || cause.message === 'invalid_video_url' || cause.message === 'video_publish_challenge') return cause.message;
  }
  return 'video_publish_failed';
};

const PublishForm = ({ accountName, channels, initialAddress }: { accountName: string; channels: Channels; initialAddress: string | null }) => {
  const { t } = useTranslation();
  const [address, setAddress] = useState(initialAddress);
  const channel = channels.find((item) => item.address === address) ?? channels[0];
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [mirrorText, setMirrorText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PublishError>();
  const [posted, setPosted] = useState<string>();
  const submitting = useRef(false);
  const generatedMirror = useRef('');
  const titleEdited = useRef(false);
  const mirrors = mirrorText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const publish = usePublishVideo({ accountName, channelAddress: channel.address, title, url, mirrors });

  const picker = useVideoFilePicker({
    pin: pinLocalVideo,
    submitting,
    onStart() {
      setError(undefined);
      setUrl('');
      if (!titleEdited.current) setTitle('');
      // A failed replacement must never publish the previous file. Keep mirrors the creator typed.
      const previousMirror = generatedMirror.current;
      if (previousMirror)
        setMirrorText((current) =>
          current
            .split(/\r?\n/)
            .filter((line) => line.trim() !== previousMirror)
            .join('\n'),
        );
      generatedMirror.current = '';
    },
    onPinned(pinned, file) {
      setUrl(pinned.url);
      setMirrorText((current) => [pinned.mirror, ...current.split(/\r?\n/).filter((line) => line.trim() && line.trim() !== pinned.mirror)].join('\n'));
      generatedMirror.current = pinned.mirror;
      if (!titleEdited.current) setTitle(file.name.replace(/\.[^.]+$/, '') || file.name);
    },
    onError: setError,
  });
  const pinning = picker.status === 'pinning';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || picker.isPending()) return;
    submitting.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const cid = await publish();
      setPosted(videoPath(channel.address, cid));
    } catch (cause) {
      setError(publishErrorKey(cause));
      submitting.current = false;
      setBusy(false);
    }
  };

  if (posted) return <Navigate to={posted} replace />;
  return (
    <form className={styles.form} onSubmit={submit} aria-busy={busy} onChange={() => setError(undefined)}>
      {channels.length === 1 ? (
        <div className={styles.channel}>
          <ChannelAvatar title={channel.title} address={channel.address} size={40} />
          <div>
            <span className={styles.caption}>{t('channel_tabs')}</span>
            <Link to={channelPath(channel.address)} dir='auto'>
              {channel.title}
            </Link>
          </div>
        </div>
      ) : (
        <Field name='channel' className={styles.field}>
          <FieldLabel>{t('channel_tabs')}</FieldLabel>
          <Select
            items={channels.map(({ address, title }) => ({ value: address, label: title + ' · ' + shortAddress(address) }))}
            value={channel.address}
            onValueChange={(value) => {
              setAddress(value);
              setError(undefined);
            }}
            disabled={busy}
          >
            <SelectTrigger className={styles.selectTrigger}>
              <SelectValue />
              <ChevronDown size={16} aria-hidden='true' />
            </SelectTrigger>
            <SelectContent className={styles.options} align='start' sideOffset={4}>
              {channels.map(({ address, title }) => (
                <SelectItem key={address} value={address} className={styles.option}>
                  <span dir='auto'>{title}</span> <small>{shortAddress(address)}</small>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}
      {getLocalVideoPinConfig() && <VideoFilePicker picker={picker} hint='local_video_file_hint' disabled={busy} invalid={error === 'invalid_video_file'} allowCancel />}
      <Field name='title' className={styles.field} invalid={error === 'invalid_video_title' || undefined}>
        <FieldLabel>{t('video_title')}</FieldLabel>
        <Input
          name='title'
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            titleEdited.current = Boolean(e.target.value.trim());
          }}
          disabled={busy}
          required
          dir='auto'
        />
      </Field>
      <Field name='url' className={styles.field} invalid={error === 'invalid_video_url' || undefined}>
        <FieldLabel>{t('video_url')}</FieldLabel>
        <Input name='url' type='url' value={url} onChange={(e) => setUrl(e.target.value)} disabled={busy || pinning} required spellCheck={false} dir='ltr' />
        <FieldDescription className={styles.hint}>{t('video_url_hint')}</FieldDescription>
      </Field>
      <Field name='mirrors' className={styles.field} invalid={error === 'invalid_video_mirrors' || undefined}>
        <FieldLabel>{t('video_mirrors')}</FieldLabel>
        <Textarea name='mirrors' rows={3} value={mirrorText} onChange={(e) => setMirrorText(e.target.value)} disabled={busy} spellCheck={false} dir='ltr' />
        <FieldDescription className={styles.hint}>{t('video_mirrors_hint')}</FieldDescription>
      </Field>
      {error && (
        <p role='alert' className={styles.error}>
          {t(error)}
        </p>
      )}
      <button className={styles.primary} type='submit' disabled={busy || pinning}>
        {t(busy ? 'publishing_video' : 'publish_video')}
      </button>
    </form>
  );
};

const PublishVideo = () => {
  const { t } = useTranslation();
  const account = useAccount();
  const [params] = useSearchParams();
  const channels = readHostedChannels(account);
  return (
    <div className={styles.page}>
      <h1>{t('publish_video')}</h1>
      {!account?.id || !account.name ? (
        <p role='status'>{t('creating_account')}</p>
      ) : channels.length ? (
        <PublishForm key={account.id} accountName={account.name} channels={channels} initialAddress={params.get('channel')} />
      ) : getForgeRpcUrl() ? (
        <div className={styles.empty}>
          <p>{t('video_channel_required')}</p>
          <Link className={styles.primary} to='/create-channel'>
            {t('create_channel')}
          </Link>
        </div>
      ) : (
        <p>{t('channel_host_unavailable')}</p>
      )}
    </div>
  );
};

export default PublishVideo;

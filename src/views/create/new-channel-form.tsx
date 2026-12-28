import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePkcRpcSettings, type Account } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { useIsMounted } from '../../hooks/use-is-mounted';
import { channelPath } from '../../lib/channels';
import { getNewChannelOptions } from '../../lib/new-channel';

interface HostedChannel {
  address: string;
  start: () => Promise<void>;
}

/**
 * Creates a channel on the node the viewer connected, with the settings every WeTube channel has. It asks the
 * node itself, because the hook for this forgets the new channel when the page is left before the node answers,
 * and a channel publishes nothing until it is started. That needs fixing in the hooks library (open-questions.md,
 * "Upstream Questions"); use the hook here once it is.
 */
export const NewChannelForm = ({ account }: { account: Account }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const mounted = useIsMounted();
  const { state, pkcRpcSettings } = usePkcRpcSettings();
  // Kept when only starting it failed, so trying again does not make a second channel.
  const [created, setCreated] = useState<HostedChannel>();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string>();
  const installed = useMemo(() => Object.keys((pkcRpcSettings?.challenges as Record<string, unknown> | undefined) ?? {}), [pkcRpcSettings]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creating) return;
    const form = new FormData(event.currentTarget);
    const channel = { title: String(form.get('title')), description: String(form.get('description')) };
    if (!channel.title.trim()) return setError(t('channel_needs_name'));
    setError(undefined);
    setCreating(true);
    try {
      const hosted = created ?? ((await account.pkc.createCommunity(getNewChannelOptions(channel, account.author.address, installed))) as HostedChannel);
      setCreated(hosted);
      await hosted.start();
      if (mounted.current) navigate(channelPath(hosted.address));
    } catch (failure) {
      console.warn('Could not create a channel', failure);
      setError((failure as Error).message || t('publish_failed'));
      setCreating(false);
    }
  };

  if (state !== 'connected') return <p role='status'>{t('node_connecting')}</p>;
  return (
    <form onSubmit={(event) => void submit(event)}>
      <label className={ui.field}>
        <span className={ui.label}>{t('channel_name')}</span>
        <input name='title' className={ui.input} maxLength={100} dir='auto' autoComplete='off' />
      </label>
      <label className={ui.field}>
        <span className={ui.label}>{t('description')}</span>
        <textarea name='description' className={ui.input} rows={3} dir='auto' />
      </label>
      {error && (
        <p className={ui.error} role='alert'>
          {error}
        </p>
      )}
      <div className={ui.actions}>
        <button type='submit' className={ui.primary} disabled={creating}>
          {creating ? t('creating_channel') : created ? t('try_again') : t('create_channel')}
        </button>
      </div>
    </form>
  );
};

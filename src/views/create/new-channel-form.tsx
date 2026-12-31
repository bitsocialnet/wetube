import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateCommunity, usePkcRpcSettings, type Account } from '@bitsocial/bitsocial-react-hooks';
import { ui } from '../../components/ui';
import { useFormat } from '../../hooks/use-format';
import { useIsMounted } from '../../hooks/use-is-mounted';
import { useRenderedAction } from '../../hooks/use-rendered-action';
import { channelPath } from '../../lib/channels';
import { getNewChannelOptions, type NewChannel } from '../../lib/new-channel';
import { getNodeErrorText } from '../../lib/node-errors';

/**
 * Creates a channel on the node the viewer connected, with the settings every WeTube channel has. A channel
 * publishes nothing until it is started, so that happens here too, even if the page is left before the node answers.
 */
export const NewChannelForm = ({ account }: { account: Account }) => {
  const { t, language } = useFormat();
  const navigate = useNavigate();
  const mounted = useIsMounted();
  const { state, pkcRpcSettings } = usePkcRpcSettings();
  const [channel, setChannel] = useState<NewChannel>();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string>();
  const installed = useMemo(() => Object.keys((pkcRpcSettings?.challenges as Record<string, unknown> | undefined) ?? {}), [pkcRpcSettings]);

  const showError = (failure: Error) => {
    console.warn('Could not create a channel', failure);
    setError(getNodeErrorText(t, failure, language));
    setCreating(false);
  };
  const { createdCommunity, createCommunity } = useCreateCommunity(
    channel && { ...getNewChannelOptions(channel, account.author.address, installed), onError: showError },
  );
  const create = useRenderedAction(createCommunity);
  // The node takes the name and description when it creates the channel. Later changes are for "Customize channel".
  const taken = creating || Boolean(createdCommunity);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creating) return;
    const form = new FormData(event.currentTarget);
    const newChannel = { title: String(form.get('title')), description: String(form.get('description')) };
    if (!newChannel.title.trim()) return setError(t('channel_needs_name'));
    setError(undefined);
    setCreating(true);
    try {
      // The channel is there already when only starting it failed, so trying again does not make a second one.
      const hosted = createdCommunity ?? (await create(() => setChannel(newChannel)));
      if (!hosted) return; // showError said why
      await hosted.start();
      if (mounted.current) navigate(channelPath(hosted.address));
    } catch (failure) {
      showError(failure as Error);
    }
  };

  if (state !== 'connected') return <p role='status'>{t('node_connecting')}</p>;
  return (
    <form onSubmit={(event) => void submit(event)}>
      <label className={ui.field}>
        <span className={ui.label}>{t('channel_name')}</span>
        <input name='title' className={ui.input} maxLength={100} readOnly={taken} dir='auto' autoComplete='off' />
      </label>
      <label className={ui.field}>
        <span className={ui.label}>{t('description')}</span>
        <textarea name='description' className={ui.input} rows={3} readOnly={taken} dir='auto' />
      </label>
      {error && (
        <p className={ui.error} role='alert'>
          {error}
        </p>
      )}
      <div className={ui.actions}>
        <button type='submit' className={ui.primary} disabled={creating}>
          {creating ? t('creating_channel') : createdCommunity ? t('try_again') : t('create_channel')}
        </button>
      </div>
    </form>
  );
};

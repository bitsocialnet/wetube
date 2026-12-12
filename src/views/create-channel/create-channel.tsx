import { useState, type FormEvent } from 'react';
import { exportAccount, useAccount } from '@bitsocial/bitsocial-react-hooks';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@ui-sdk/react/field';
import { Input } from '@ui-sdk/react/input';
import { channelPath, shortAddress } from '../../lib/channels';
import { getForgeRpcUrl } from '../../lib/forge-config';
import { createHostedChannel, readHostedChannels } from '../../lib/forge-hosting';
import styles from './create-channel.module.css';

const ChannelForm = ({ accountId }: { accountId: string }) => {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'channel_create_failed' | 'channel_limit_reached' | 'channel_host_verification_required' | 'channel_reload_required'>();
  const [address, setAddress] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      setAddress(await createHostedChannel({ title: name.trim(), accountId }));
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : '';
      if (reason.startsWith('Community limit reached')) setError('channel_limit_reached');
      else if (reason === 'Hosting authentication requires an anti-spam check.') setError('channel_host_verification_required');
      else if (reason === 'Reload WeTube before creating a channel.') setError('channel_reload_required');
      else setError('channel_create_failed');
    } finally {
      setBusy(false);
    }
  };

  if (address) return <Navigate to={channelPath(address)} replace />;
  return (
    <form className={styles.form} onSubmit={submit} aria-busy={busy}>
      <p className={styles.note}>{t('channel_host_note')}</p>
      <Field name='channelName' className={styles.field}>
        <FieldLabel>{t('channel_name')}</FieldLabel>
        <Input name='channelName' value={name} onChange={(event) => setName(event.target.value)} autoComplete='off' required disabled={busy} />
      </Field>
      {error && (
        <p className={styles.error} role='alert'>
          {t(error)}
        </p>
      )}
      <button type='submit' className={styles.primary} disabled={busy || !name.trim()}>
        {t(busy ? 'creating_channel' : 'create_channel')}
      </button>
    </form>
  );
};

const ChannelBackup = ({ accountName }: { accountName: string }) => {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const download = async () => {
    setFailed(false);
    try {
      const backup = await exportAccount(accountName);
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'wetube-account.json';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <button type='button' className={styles.secondary} onClick={download}>
        {t('back_up_account')}
      </button>
      <p className={styles.note}>{t('account_backup_note')}</p>
      {failed && (
        <p className={styles.error} role='alert'>
          {t('account_backup_failed')}
        </p>
      )}
    </>
  );
};

const CreateChannel = () => {
  const { t } = useTranslation();
  const account = useAccount();
  const channels = readHostedChannels(account);
  return (
    <div className={styles.page}>
      <h1>{t('create_channel')}</h1>
      {!getForgeRpcUrl() ? (
        <p className={styles.note}>{t('channel_host_unavailable')}</p>
      ) : account?.id ? (
        <ChannelForm key={account.id} accountId={account.id} />
      ) : (
        <p role='status'>{t('creating_account')}</p>
      )}
      {channels.length > 0 && (
        <section className={styles.channels}>
          <h2>{t('your_channels')}</h2>
          <ul>
            {channels.map(({ address, title }) => (
              <li key={address}>
                <Link to={channelPath(address)}>
                  {title} <small>{shortAddress(address)}</small>
                </Link>
              </li>
            ))}
          </ul>
          {account.name && <ChannelBackup key={account.id} accountName={account.name} />}
        </section>
      )}
    </div>
  );
};

export default CreateChannel;

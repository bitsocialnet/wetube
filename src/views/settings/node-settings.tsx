import { useState, type FormEvent } from 'react';
import { setAccount, usePkcRpcSettings, type Account } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { getOwnNodeOptions, getPeerToPeerOptions, parseNodeUrl } from '../../lib/pkc-options';
import styles from './settings.module.css';

/** Connects WeTube to the viewer's own Bitsocial node, which can host channels and is quicker to load from. */
export const NodeSettings = ({ account }: { account: Account }) => {
  const { t } = useTranslation();
  const { state } = usePkcRpcSettings();
  const [invalid, setInvalid] = useState(false);
  const connectedUrl: string | undefined = account.pkcOptions?.pkcRpcClientsOptions?.[0];

  // The peer-to-peer client starts with the page, so a change needs a reload.
  const save = async (pkcOptions: Record<string, unknown>) => {
    await setAccount({ ...account, pkcOptions: { ...account.pkcOptions, ...pkcOptions } });
    window.location.reload();
  };
  const connect = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const url = parseNodeUrl(String(new FormData(event.currentTarget).get('node')));
    setInvalid(!url);
    if (url) void save(getOwnNodeOptions(url));
  };

  return (
    <>
      <p className={ui.hint}>
        {t('your_node_note')}{' '}
        <a href='https://github.com/bitsocialnet/bitsocial-cli' target='_blank' rel='noopener noreferrer'>
          bitsocial-cli
        </a>
      </p>
      {connectedUrl ? (
        <div className={ui.field}>
          <span className={ui.label}>{state === 'connected' ? t('node_connected') : t('node_connecting')}</span>
          <span className={styles.row}>
            <code className={styles.address}>{new URL(connectedUrl).host}</code>
            <button type='button' className={ui.secondary} onClick={() => void save({ ...getPeerToPeerOptions(), pkcRpcClientsOptions: undefined })}>
              {t('disconnect')}
            </button>
          </span>
        </div>
      ) : (
        <form onSubmit={connect}>
          <label className={ui.field}>
            <span className={ui.label}>{t('node_address')}</span>
            <span className={styles.row}>
              <input name='node' className={ui.input} placeholder='ws://localhost:9138/<auth-key>' autoComplete='off' spellCheck={false} onChange={() => setInvalid(false)} />
              <button type='submit' className={ui.secondary}>
                {t('connect')}
              </button>
            </span>
          </label>
          {invalid && (
            <p className={ui.error} role='alert'>
              {t('node_address_invalid')}
            </p>
          )}
        </form>
      )}
    </>
  );
};

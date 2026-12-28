import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { exportAccount, importAccount, setAccount, setActiveAccount, useAccounts, type Account } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { copyText } from '../../lib/clipboard';
import { shortAddress } from '../../lib/channels';
import { downloadText } from '../../lib/download';
import styles from './settings.module.css';

const MAX_NAME_LENGTH = 50;

type Status = { kind: 'done' | 'error'; text: string };

/** The account this browser made for the viewer: its name, its address, and a file that restores it elsewhere. */
export const AccountSettings = ({ account }: { account: Account }) => {
  const { t } = useTranslation();
  const { accounts } = useAccounts();
  const [status, setStatus] = useState<Status>();
  const file = useRef<HTMLInputElement>(null);
  const address: string = account.author?.address ?? '';

  const saveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const displayName = String(new FormData(event.currentTarget).get('name')).trim();
    await setAccount({ ...account, author: { ...account.author, displayName: displayName || undefined } });
    setStatus({ kind: 'done', text: t('saved') });
  };

  const backUp = async () => {
    downloadText(`wetube-account-${address.slice(-6)}.json`, await exportAccount());
    setStatus({ kind: 'done', text: t('backup_downloaded') });
  };

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const backup = event.target.files?.[0];
    event.target.value = '';
    if (!backup) return;
    try {
      const known = new Set(accounts.map(({ id }) => id));
      const imported = (await importAccount(await backup.text())) as Account | undefined;
      const restored = imported ?? accounts.find(({ id }) => !known.has(id));
      if (restored?.name) await setActiveAccount(restored.name);
      setStatus({ kind: 'done', text: t('account_restored') });
    } catch (error) {
      console.warn('Could not restore an account', error);
      setStatus({ kind: 'error', text: t('account_restore_failed') });
    }
  };

  return (
    <>
      <p className={ui.hint}>{t('account_note')}</p>
      {/* Restoring a backup adds an account; the one it replaces stays here and may run channels. */}
      {accounts.length > 1 && (
        <label className={ui.field}>
          <span className={ui.label}>{t('account')}</span>
          <select className={ui.input} value={account.name} onChange={(event) => void setActiveAccount(event.target.value)}>
            {accounts.map(({ id, name, author }) => (
              <option key={id} value={name}>
                {`${author?.displayName || t('anonymous')} (${shortAddress(author?.address)})`}
              </option>
            ))}
          </select>
        </label>
      )}
      <form onSubmit={(event) => void saveName(event)}>
        <label className={ui.field}>
          <span className={ui.label}>{t('display_name')}</span>
          <span className={styles.row}>
            <input
              name='name'
              className={ui.input}
              defaultValue={account.author?.displayName ?? ''}
              placeholder={t('anonymous')}
              maxLength={MAX_NAME_LENGTH}
              autoComplete='nickname'
            />
            <button type='submit' className={ui.secondary}>
              {t('save')}
            </button>
          </span>
        </label>
      </form>
      <div className={ui.field}>
        <span className={ui.label}>{t('your_address')}</span>
        <span className={ui.hint}>{t('your_address_note')}</span>
        <span className={styles.row}>
          <code className={styles.address}>{address}</code>
          <button
            type='button'
            className={ui.secondary}
            onClick={() => void copyText(address).then((copied) => setStatus({ kind: 'done', text: copied ? t('address_copied') : t('copy_failed') }))}
          >
            {t('copy_address')}
          </button>
        </span>
      </div>
      <div className={ui.field}>
        <span className={ui.label}>{t('account_backup')}</span>
        <span className={ui.hint}>{t('account_backup_note')}</span>
        <span className={styles.row}>
          <button type='button' className={ui.primary} onClick={() => void backUp()}>
            {t('download_backup')}
          </button>
          <button type='button' className={ui.secondary} onClick={() => file.current?.click()}>
            {t('restore_backup')}
          </button>
          <input ref={file} type='file' accept='application/json,.json' hidden onChange={(event) => void restore(event)} />
        </span>
      </div>
      {status && (
        <p className={status.kind === 'error' ? ui.error : ui.hint} role='status'>
          {status.text}
        </p>
      )}
    </>
  );
};

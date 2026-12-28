import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { useDocumentTitle } from '../../hooks/use-document-title';
import { usePreferences } from '../../hooks/use-preferences';
import { parseIpfsGateway } from '../../lib/ipfs-gateways';
import { setPreferences } from '../../lib/preferences';
import { clearHistory } from '../../lib/watch-history';
import { AccountSettings } from './account-settings';
import { HiddenSettings } from './hidden-settings';
import { NodeSettings } from './node-settings';
import styles from './settings.module.css';

interface SettingSwitchProps {
  label: string;
  note: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const SettingSwitch = ({ label, note, checked, onChange }: SettingSwitchProps) => {
  const id = useId();
  return (
    <div className={ui.setting}>
      <div className={ui.settingText}>
        <label className={ui.label} htmlFor={id}>
          {label}
        </label>
        <p className={ui.hint} id={`${id}-note`}>
          {note}
        </p>
      </div>
      <Switch id={id} className={ui.switch} aria-describedby={`${id}-note`} checked={checked} onCheckedChange={onChange}>
        <SwitchThumb className={ui.switchThumb} />
      </Switch>
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={styles.section}>
    <h2>{title}</h2>
    {children}
  </section>
);

const GatewayForm = () => {
  const { t } = useTranslation();
  const { ipfsGateway } = usePreferences();
  const [status, setStatus] = useState<'saved' | 'invalid'>();
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('gateway')).trim();
    const gateway = value && parseIpfsGateway(value);
    if (gateway === undefined) return setStatus('invalid');
    setPreferences({ ipfsGateway: gateway });
    setStatus('saved');
  };
  return (
    <form onSubmit={save}>
      <label className={ui.field}>
        <span className={ui.label}>{t('ipfs_gateway')}</span>
        <span className={ui.hint}>{t('ipfs_gateway_note')}</span>
        <span className={styles.row}>
          <input
            name='gateway'
            type='url'
            className={ui.input}
            defaultValue={ipfsGateway}
            placeholder='http://127.0.0.1:8080'
            autoComplete='off'
            onChange={() => setStatus(undefined)}
          />
          <button type='submit' className={ui.secondary}>
            {t('save')}
          </button>
        </span>
      </label>
      <p className={status === 'invalid' ? ui.error : ui.hint} role='status'>
        {status === 'saved' ? t('saved') : status === 'invalid' ? t('ipfs_gateway_invalid') : ''}
      </p>
    </form>
  );
};

/** Everything a viewer can change, kept in this browser. */
const Settings = () => {
  const { t } = useTranslation();
  const account = useAccount();
  const { autoplay, keepHistory, showAdult } = usePreferences();
  useDocumentTitle(t('settings'));
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{t('settings')}</h1>
      <Section title={t('account')}>{account ? <AccountSettings key={account.id} account={account} /> : <p role='status'>{t('creating_account')}</p>}</Section>
      <Section title={t('playback')}>
        <SettingSwitch label={t('autoplay')} note={t('autoplay_note')} checked={autoplay} onChange={(checked) => setPreferences({ autoplay: checked })} />
        <GatewayForm />
      </Section>
      <Section title={t('privacy')}>
        <SettingSwitch label={t('keep_history')} note={t('keep_history_note')} checked={keepHistory} onChange={(checked) => setPreferences({ keepHistory: checked })} />
        <button type='button' className={ui.secondary} onClick={clearHistory}>
          {t('clear_history')}
        </button>
      </Section>
      <Section title={t('content')}>
        <SettingSwitch label={t('show_adult')} note={t('show_adult_note')} checked={showAdult} onChange={(checked) => setPreferences({ showAdult: checked })} />
        {account && <HiddenSettings account={account} />}
      </Section>
      <Section title={t('your_node')}>{account && <NodeSettings account={account} />}</Section>
    </div>
  );
};

export default Settings;

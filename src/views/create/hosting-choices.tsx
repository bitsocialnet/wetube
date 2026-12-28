import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Account } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { CONTACT_URL } from '../../data/operator';
import { copyText } from '../../lib/clipboard';
import styles from './create.module.css';

/** A channel needs a node that stays online. Without one connected, these are the two ways to get it today. */
export const HostingChoices = ({ account }: { account: Account }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const address: string = account.author?.address ?? '';
  return (
    <div className={styles.choices}>
      <section className={styles.choice}>
        <h3>{t('host_yourself')}</h3>
        <p>{t('host_yourself_note')}</p>
        <Link to='/settings' className={ui.primary}>
          {t('connect_your_node')}
        </Link>
      </section>
      <section className={styles.choice}>
        <h3>{t('host_with_team')}</h3>
        <p>{t('host_with_team_note')}</p>
        <code className={styles.address}>{address}</code>
        <div className={styles.buttons}>
          <button type='button' className={ui.secondary} onClick={() => void copyText(address).then(setCopied)}>
            {copied ? t('address_copied') : t('copy_your_address')}
          </button>
          <a className={ui.secondary} href={CONTACT_URL} target='_blank' rel='noopener noreferrer'>
            {t('ask_the_team')}
          </a>
        </div>
        <p className={ui.hint}>{t('host_with_team_backup')}</p>
      </section>
    </div>
  );
};

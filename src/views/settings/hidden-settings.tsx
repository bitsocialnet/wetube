import { useBlock, type Account } from '@bitsocial/bitsocial-react-hooks';
import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import { shortAddress } from '../../lib/channels';
import styles from './settings.module.css';

const HiddenItem = ({ address, cid }: { address?: string; cid?: string }) => {
  const { t } = useTranslation();
  const { unblock } = useBlock(address ? { address } : { cid });
  const id = address ?? cid ?? '';
  return (
    <li className={styles.row}>
      <span className={styles.address} title={id}>
        {cid ? t('hidden_post', { id: shortAddress(cid) }) : shortAddress(address)}
      </span>
      <button type='button' className={ui.secondary} aria-label={`${t('show_again')} · ${id}`} onClick={() => void unblock()}>
        {t('show_again')}
      </button>
    </li>
  );
};

/** The people, channels and posts the viewer hid, each with a way back. */
export const HiddenSettings = ({ account }: { account: Account }) => {
  const { t } = useTranslation();
  const list = (blocked: unknown) => Object.entries((blocked ?? {}) as Record<string, boolean>).flatMap(([id, hidden]) => (hidden ? [id] : []));
  const addresses = list(account.blockedAddresses);
  const cids = list(account.blockedCids);
  return (
    <div className={ui.field}>
      <h3 className={ui.label}>{t('hidden_by_you')}</h3>
      {addresses.length + cids.length === 0 ? (
        <p className={ui.hint}>{t('nothing_hidden')}</p>
      ) : (
        <ul className={styles.list}>
          {addresses.map((address) => (
            <HiddenItem key={address} address={address} />
          ))}
          {cids.map((cid) => (
            <HiddenItem key={cid} cid={cid} />
          ))}
        </ul>
      )}
    </div>
  );
};

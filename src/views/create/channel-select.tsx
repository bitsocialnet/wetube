import { useTranslation } from 'react-i18next';
import { ui } from '../../components/ui';
import type { MyChannel } from '../../hooks/use-my-channels';
import { shortAddress } from '../../lib/channels';

interface ChannelSelectProps {
  channels: MyChannel[];
  value: string;
  disabled?: boolean;
  onChange: (address: string) => void;
}

export const ChannelSelect = ({ channels, value, disabled, onChange }: ChannelSelectProps) => {
  const { t } = useTranslation();
  return (
    <label className={ui.field}>
      <span className={ui.label}>{t('channel')}</span>
      <select className={ui.input} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {channels.map(({ address, title }) => (
          <option key={address} value={address}>
            {title ? `${title} (${shortAddress(address)})` : shortAddress(address)}
          </option>
        ))}
      </select>
    </label>
  );
};

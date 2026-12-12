import { Link } from 'react-router-dom';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu';
import { useTranslation } from 'react-i18next';
import { Clapperboard, Plus, SquarePen, SquarePlay } from 'lucide-react';
import { getForgeRpcUrl } from '../../lib/forge-config';
import styles from './create-menu.module.css';

export const CreateMenu = ({ uploadPath }: { uploadPath: string }) => {
  const { t } = useTranslation();

  return (
    <Menu presentation='auto'>
      <MenuTrigger className={styles.trigger} aria-label={t('create')}>
        <Plus size={24} aria-hidden='true' />
        <span className={styles.triggerText}>{t('create')}</span>
      </MenuTrigger>
      <MenuContent className={styles.menu} aria-label={t('create')} align='end' sideOffset={6}>
        {getForgeRpcUrl() && (
          <MenuItem className={styles.item} render={<Link to='/create-channel' />}>
            <Clapperboard size={20} aria-hidden='true' />
            {t('create_channel')}
          </MenuItem>
        )}
        <MenuItem className={styles.item} render={<Link to={uploadPath} />}>
          <SquarePlay size={20} aria-hidden='true' />
          {t('publish_video')}
        </MenuItem>
        <MenuItem className={styles.item} render={<Link to='/create-post' />}>
          <SquarePen size={20} aria-hidden='true' />
          {t('create_post')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};

import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import styles from './bottom-nav.module.css';
import { BOTTOM_PATHS } from '../../data/navigation';
import { useSections } from './use-sections';

/** The phone's navigation, as in YouTube's app: the sections in a bar at the bottom of the screen. */
export const BottomNav = () => {
  const { t } = useTranslation();
  const sections = useSections().filter(({ path }) => BOTTOM_PATHS.includes(path));
  return (
    <nav className={styles.bar} aria-label={t('main_navigation')}>
      {sections.map(({ path, Icon, label }) => (
        <NavLink key={path} to={path} end className={styles.item}>
          <Icon size={22} aria-hidden='true' />
          <span className={styles.label}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
};

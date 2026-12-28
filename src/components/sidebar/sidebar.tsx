import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import bitsocialLogo from '../../assets/bitsocial-logo.png';
import { REPOSITORY_URL } from '../../data/navigation';
import { openBugReport } from '../bug-report-button';
import styles from './sidebar.module.css';
import { useSections } from './use-sections';

interface SidebarProps {
  /** Wide screens: the full sidebar instead of the compact icon rail. */
  expanded: boolean;
  /** The watch page and small screens show no sidebar; the menu button opens it as a drawer. */
  overlay: boolean;
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

/**
 * YouTube-style navigation: a compact rail by default that the menu button expands, hidden on the watch
 * page and on phones, where the menu button opens it as a drawer. The full sidebar adds the footer.
 */
export const Sidebar = ({ expanded, overlay, drawerOpen, onCloseDrawer }: SidebarProps) => {
  const { t } = useTranslation();
  const sections = useSections();
  const footerLinks = [
    { href: `${REPOSITORY_URL}#readme`, label: t('about') },
    { href: `${REPOSITORY_URL}/blob/master/how-it-works.md`, label: t('how_wetube_works') },
    { href: `${REPOSITORY_URL}/blob/master/roadmap.md`, label: t('roadmap') },
    { href: 'https://t.me/bitsocialnet', label: t('contact_us') },
    { href: REPOSITORY_URL, label: t('source_code') },
    { href: `${REPOSITORY_URL}/blob/master/LICENSE`, label: 'GPL-3.0' },
  ];

  return (
    <>
      {drawerOpen && <div className={styles.backdrop} onClick={onCloseDrawer} aria-hidden='true' />}
      <nav
        className={styles.sidebar}
        data-expanded={expanded || undefined}
        data-overlay={overlay || undefined}
        data-drawer-open={drawerOpen || undefined}
        aria-label={t('main_navigation')}
      >
        <div className={styles.items}>
          {sections.map(({ path, Icon, label, shortLabel }) => (
            <NavLink key={path} to={path} end className={styles.item} onClick={onCloseDrawer} title={label}>
              <Icon size={22} aria-hidden='true' />
              <span className={styles.fullLabel}>{label}</span>
              <span className={styles.shortLabel} aria-hidden='true'>
                {shortLabel}
              </span>
            </NavLink>
          ))}
        </div>
        <footer className={styles.footer}>
          <nav className={styles.footerLinks} aria-label={t('about_wetube')}>
            {footerLinks.map((link) => (
              <a key={link.href} href={link.href} target='_blank' rel='noopener noreferrer'>
                {link.label}
              </a>
            ))}
            <button type='button' aria-haspopup='dialog' onClick={openBugReport}>
              {t('report_a_bug')}
            </button>
          </nav>
          <a className={styles.poweredBy} href='https://bitsocial.net' target='_blank' rel='noopener noreferrer'>
            {t('powered_by_bitsocial')}
            <img src={bitsocialLogo} alt='' width='16' height='16' />
          </a>
          <p className={styles.tagline}>{t('tagline')}</p>
        </footer>
      </nav>
    </>
  );
};

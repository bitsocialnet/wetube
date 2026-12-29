import { useAccount, useAccounts } from '@bitsocial/bitsocial-react-hooks';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from '@ui-sdk/react/menu';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Bug, Check, ChevronRight, Code, Languages, LogIn, LogOut, Moon, Settings, SquarePlay, UserPlus } from 'lucide-react';
import { REPOSITORY_URL } from '../../data/navigation';
import { useAccountAccess } from '../../hooks/use-account-access';
import { useTheme } from '../../hooks/use-theme';
import { logOut } from '../../lib/account-session';
import { channelHue, shortAddress } from '../../lib/channels';
import { getLanguageName, saveLanguage, SUPPORTED_LANGUAGES } from '../../lib/languages';
import { setThemePreference, type ThemePreference } from '../../lib/theme';
import { openBugReport } from '../bug-report-button';
import styles from './account-menu.module.css';

const THEME_OPTIONS: ThemePreference[] = ['system', 'dark', 'light'];
const version = import.meta.env.VITE_APP_VERSION;
const commitRef = import.meta.env.VITE_COMMIT_REF;

/** The account button in the header and its YouTube-style menu, limited to what works in WeTube. */
export const AccountMenu = () => {
  const account = useAccount();
  const { accounts } = useAccounts();
  const { access, hasService, openDialog } = useAccountAccess();
  const { preference } = useTheme();
  const { t, i18n } = useTranslation();
  const themeLabels: Record<ThemePreference, string> = { system: t('device_theme'), dark: t('dark_theme'), light: t('light_theme') };

  const address: string = account?.author?.address ?? '';
  const name: string = account?.author?.displayName || t('anonymous');

  const avatar = (size: number) => (
    <span
      className={styles.avatar}
      style={{ width: size, height: size, fontSize: size * 0.45, background: `hsl(${channelHue(address || name)} 50% 42%)` }}
      aria-hidden='true'
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );

  return (
    <Menu presentation='auto'>
      <MenuTrigger className={styles.trigger} aria-label={t('account_menu')}>
        {avatar(32)}
      </MenuTrigger>
      <MenuContent className={styles.menu} aria-label={t('account')} align='end' sideOffset={6}>
        <div className={styles.identity}>
          {avatar(40)}
          <div className={styles.identityText}>
            <span className={styles.name}>{name}</span>
            <span className={styles.address} title={address}>
              {shortAddress(address) || t('creating_account')}
            </span>
            {access?.token && <span className={styles.email}>{access.email}</span>}
          </div>
        </div>
        <MenuSeparator className={styles.divider} />
        {account && hasService && !access?.token && (
          <>
            <MenuItem className={styles.item} aria-haspopup='dialog' onSelect={() => openDialog('signup')}>
              <UserPlus size={20} aria-hidden='true' />
              <span className={styles.label}>{t('sign_up')}</span>
            </MenuItem>
            <MenuItem className={styles.item} aria-haspopup='dialog' onSelect={() => openDialog('login')}>
              <LogIn size={20} aria-hidden='true' />
              <span className={styles.label}>{t('log_in')}</span>
            </MenuItem>
          </>
        )}
        <MenuItem className={styles.item} render={<Link to='/create' />}>
          <SquarePlay size={20} aria-hidden='true' />
          <span className={styles.label}>{t('your_channels')}</span>
        </MenuItem>
        <MenuItem className={styles.item} render={<Link to='/settings' />}>
          <Settings size={20} aria-hidden='true' />
          <span className={styles.label}>{t('settings')}</span>
        </MenuItem>
        {account && access?.token && (
          <MenuItem className={styles.item} onSelect={() => void logOut(account, accounts)}>
            <LogOut className={styles.directional} size={20} aria-hidden='true' />
            <span className={styles.label}>{t('log_out')}</span>
          </MenuItem>
        )}
        <MenuSeparator className={styles.divider} />
        <MenuSub>
          <MenuSubTrigger className={styles.item}>
            <Moon size={20} aria-hidden='true' />
            <span className={styles.label}>{t('appearance_value', { theme: themeLabels[preference] })}</span>
            <ChevronRight className={styles.directional} size={18} aria-hidden='true' />
          </MenuSubTrigger>
          <MenuSubContent className={styles.menu} aria-label={t('appearance')}>
            <MenuRadioGroup name='theme' value={preference} onValueChange={setThemePreference}>
              {THEME_OPTIONS.map((option) => (
                <MenuRadioItem key={option} className={styles.item} value={option}>
                  <MenuItemIndicator className={styles.check} keepMounted>
                    <Check size={18} aria-hidden='true' />
                  </MenuItemIndicator>
                  <span className={styles.label}>{option === 'system' ? t('use_device_theme') : themeLabels[option]}</span>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuSubContent>
        </MenuSub>
        <MenuSub>
          <MenuSubTrigger className={styles.item}>
            <Languages size={20} aria-hidden='true' />
            <span className={styles.label}>{t('language_value', { language: getLanguageName(i18n.language) })}</span>
            <ChevronRight className={styles.directional} size={18} aria-hidden='true' />
          </MenuSubTrigger>
          <MenuSubContent className={styles.menu} aria-label={t('language')}>
            <MenuRadioGroup
              name='language'
              value={i18n.language}
              onValueChange={(language: string) => {
                saveLanguage(language);
                void i18n.changeLanguage(language);
              }}
            >
              {SUPPORTED_LANGUAGES.map((language) => (
                <MenuRadioItem key={language} className={styles.item} value={language}>
                  <MenuItemIndicator className={styles.check} keepMounted>
                    <Check size={18} aria-hidden='true' />
                  </MenuItemIndicator>
                  <span className={styles.label} lang={language}>
                    {getLanguageName(language)}
                  </span>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuSubContent>
        </MenuSub>
        <MenuSeparator className={styles.divider} />
        <MenuItem className={styles.item} aria-haspopup='dialog' onSelect={() => void openBugReport()}>
          <Bug size={20} aria-hidden='true' />
          <span className={styles.label}>{t('report_a_bug')}</span>
        </MenuItem>
        <MenuItem className={styles.item} render={<a href={REPOSITORY_URL} target='_blank' rel='noopener noreferrer' />}>
          <Code size={20} aria-hidden='true' />
          <span className={styles.label}>{t('source_code')}</span>
        </MenuItem>
        <p className={styles.version}>
          WeTube v{version}
          {commitRef && (
            <>
              {' · '}
              <a href={`${REPOSITORY_URL}/commit/${commitRef}`} target='_blank' rel='noopener noreferrer'>
                {commitRef.slice(0, 7)}
              </a>
            </>
          )}
        </p>
      </MenuContent>
    </Menu>
  );
};

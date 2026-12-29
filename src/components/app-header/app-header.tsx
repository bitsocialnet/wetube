import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@ui-sdk/react/dialog';
import { Menu, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import logoOnDark from '../../../design/logo/wetube-logo-on-dark.svg';
import logoOnLight from '../../../design/logo/wetube-logo-on-light.svg';
import { useAccountAccess } from '../../hooks/use-account-access';
import { useTheme } from '../../hooks/use-theme';
import { channelPath, looksLikeChannelAddress } from '../../lib/channels';
import { AccountMenu } from '../account-menu';
import { NotificationsMenu } from '../notifications-menu';
import styles from './app-header.module.css';

interface AppHeaderProps {
  onToggleSidebar: () => void;
  /** An opaque header, as on YouTube's watch page, instead of frosted glass. */
  solid?: boolean;
}

const SearchForm = ({ onSubmit }: { onSubmit?: () => void }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  const { t } = useTranslation();

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    if (!value) return;
    onSubmit?.();
    navigate(looksLikeChannelAddress(value) ? channelPath(value) : `/?${new URLSearchParams({ q: value })}`);
    event.currentTarget.reset();
  };

  return (
    <form className={styles.search} role='search' onSubmit={search}>
      <input
        key={query}
        name='q'
        className={styles.input}
        defaultValue={query}
        placeholder={t('search')}
        aria-label={t('search_label')}
        autoComplete='off'
        spellCheck={false}
        type='search'
      />
      <button type='submit' className={styles.submit} aria-label={t('search')}>
        <Search size={20} aria-hidden='true' />
      </button>
    </form>
  );
};

const PhoneSearch = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={`${styles.iconButton} ${styles.phoneSearch}`} aria-label={t('search')}>
        <Search size={22} aria-hidden='true' />
      </DialogTrigger>
      <DialogBackdrop className={styles.backdrop} />
      <DialogContent className={styles.searchDialog} initialFocus='input'>
        <DialogTitle className='visually-hidden'>{t('search')}</DialogTitle>
        <SearchForm onSubmit={() => setOpen(false)} />
        <DialogClose className={styles.iconButton} aria-label={t('close')}>
          <X size={22} aria-hidden='true' />
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
};

/** Asks a visitor for an account, as YouTube's header does. Narrow screens have it in the account menu. */
const SignUpButton = () => {
  const { t } = useTranslation();
  const { needsAccount, startMode, openDialog } = useAccountAccess();
  if (!needsAccount) return null;
  return (
    <button type='button' className={styles.signUp} onClick={() => openDialog(startMode)}>
      {startMode === 'login' ? t('log_in') : t('sign_up')}
    </button>
  );
};

export const AppHeader = ({ onToggleSidebar, solid = false }: AppHeaderProps) => {
  const { resolved } = useTheme();
  const { t } = useTranslation();

  return (
    <header className={styles.header} data-solid={solid || undefined}>
      <div className={styles.start}>
        <button type='button' className={styles.iconButton} onClick={onToggleSidebar} aria-label={t('menu')}>
          <Menu size={22} aria-hidden='true' />
        </button>
        <Link to='/' className={styles.brand} aria-label={t('wetube_home')}>
          {/* The SVGs carry a margin around the artwork; the wrapper crops it, as in the logo showcase. */}
          <span className={styles.logoCrop}>
            <img src={resolved === 'light' ? logoOnLight : logoOnDark} alt='' />
          </span>
          <span className={styles.previewTag}>{t('preview')}</span>
        </Link>
      </div>
      <div className={styles.center}>
        <SearchForm />
      </div>
      <div className={styles.end}>
        <PhoneSearch />
        <Link to='/create' className={styles.create} aria-label={t('create')}>
          <Plus size={22} aria-hidden='true' />
          <span className={styles.createLabel}>{t('create')}</span>
        </Link>
        <NotificationsMenu />
        <SignUpButton />
        <AccountMenu />
      </div>
    </header>
  );
};

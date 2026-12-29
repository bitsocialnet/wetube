import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { getForgeAccountErrorCode, normalizeEmail } from '@bitsocial/account-client';
import { useAccount, useAccounts, type Account } from '@bitsocial/bitsocial-react-hooks';
import type { TFunction } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { getAccessByAddress } from '../../lib/account-access';
import { getAccountServiceHost } from '../../lib/account-service';
import {
  AccountKeyChanged,
  AccountNotSaved,
  confirmSignUp,
  continueWithoutEmail,
  downloadAccountKey,
  getKeyAddress,
  logIn,
  setDisplayName,
  signUp,
} from '../../lib/account-session';
import { getTurnstileToken } from '../../lib/turnstile';
import { useAccountDialogStore, type AccountDialogMode } from '../../stores/use-account-dialog-store';
import { AppDialog, ui } from '../ui';
import styles from './account-dialog.module.css';

const PASSWORD_MIN_LENGTH = 8;
const MAX_NAME_LENGTH = 50;

const getErrorText = (t: TFunction, code: string) => {
  switch (code) {
    case 'invalid_email':
      return t('invalid_email');
    case 'invalid_password':
      return t('password_min_length', { count: PASSWORD_MIN_LENGTH });
    case 'invalid_login':
      return t('invalid_login');
    case 'email_taken':
      return t('email_taken');
    case 'key_taken':
      return t('account_key_taken');
    case 'email_unverified':
      return t('email_unverified');
    case 'invalid_code':
    case 'invalid_mfa':
      return t('invalid_mfa');
    case 'antispam_failed':
      return t('bot_check_failed');
    case 'rate_limited':
      return t('too_many_attempts');
    case 'invalid_service':
      return t('account_service_invalid');
    case 'account_disabled':
      return t('account_disabled');
    case 'unlock_failed':
      return t('account_unlock_failed');
    case 'connection_restricted':
      return t('account_connection_restricted');
    case 'address_limit':
      return t('account_address_limit');
    default:
      return t('account_service_unavailable');
  }
};

type Step = 'form' | 'code' | 'mfa' | 'save-key';

const AccountForm = ({ mode, account, setMode }: { mode: AccountDialogMode; account: Account; setMode: (mode: AccountDialogMode | undefined) => void }) => {
  const { t } = useTranslation();
  const { accounts } = useAccounts();
  // A sign-up that waits for its code goes on where it stopped, also after a reload.
  const [pending] = useState(() => {
    const access = getAccessByAddress()[getKeyAddress(account)];
    return mode === 'signup' && access?.pending ? access : undefined;
  });
  const [host, setHost] = useState(pending?.service?.host ?? getAccountServiceHost() ?? '');
  const [step, setStep] = useState<Step>(pending ? 'code' : 'form');
  const [changed, setChanged] = useState<AccountKeyChanged>();
  const [error, setError] = useState<string>();
  // A sign-up can still be called off while the service is looked up and Cloudflare checks the browser.
  const [busy, setBusy] = useState<'checking' | 'sending'>();
  const preparation = useRef<AbortController>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const check = useRef<HTMLDivElement>(null);
  const latestAccount = useRef(account);
  const isSignUp = mode === 'signup';

  useLayoutEffect(() => {
    latestAccount.current = account;
  }, [account]);
  useEffect(() => () => preparation.current?.abort(), []);
  useEffect(() => {
    if (step === 'code' || step === 'mfa') form.current?.querySelector<HTMLInputElement>('[name="code"]')?.focus();
  }, [step]);

  const close = () => {
    if (busy === 'sending') return;
    preparation.current?.abort();
    setMode(undefined);
  };
  const switchTo = (next: AccountDialogMode) => {
    preparation.current?.abort();
    setBusy(undefined);
    setError(undefined);
    setChanged(undefined);
    setStep('form');
    setMode(next);
  };

  const read = () => {
    const values = new FormData(form.current ?? undefined);
    const text = (name: string) => String(values.get(name) ?? '');
    return { email: text('email'), password: text('password'), displayName: text('name').trim(), code: text('code').trim() };
  };

  const askForName = () => {
    setError(t('display_name_required'));
    form.current?.querySelector<HTMLInputElement>('[name="name"]')?.focus();
  };

  // A new code needs everything but the code again: a password is never stored, so it is gone after a reload.
  const canResend = () => [...(form.current?.querySelectorAll<HTMLInputElement>('input:not([name="code"])') ?? [])].every((input) => input.reportValidity());

  const submitSignUp = async (controller: AbortController, resend: boolean) => {
    const { email, password, displayName, code } = read();
    if (!displayName) return askForName();
    const waiting = getAccessByAddress()[getKeyAddress(account)];
    if (step === 'code' && !resend && waiting?.email === normalizeEmail(email)) {
      setBusy('sending');
      await confirmSignUp(account, { password, code });
    } else {
      preparation.current = controller;
      setBusy('checking');
      await signUp(account, {
        email,
        password,
        host,
        signal: controller.signal,
        solve: (sitekey) => getTurnstileToken(sitekey, check.current ?? document.body, controller.signal),
        onSending: () => setBusy('sending'),
      });
    }
    // The account exists now. A name that could not be saved can be set again in the settings.
    await setDisplayName(latestAccount.current, displayName).catch(() => console.warn('Could not save the name'));
    setStep('save-key');
  };

  const submitLogIn = async () => {
    const { email, password, code } = read();
    setBusy('sending');
    await logIn(account, { email, password, host, mfaCode: step === 'mfa' ? code : undefined, acceptedAddress: changed?.address });
    setMode(undefined);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const resend = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'resend';
    if (resend && !canResend()) return;
    const controller = new AbortController();
    setError(undefined);
    try {
      await (isSignUp ? submitSignUp(controller, resend) : submitLogIn());
    } catch (failure) {
      // Closed, or switched to logging in.
      if (controller.signal.aborted) return;
      const code = getForgeAccountErrorCode(failure);
      if (failure instanceof AccountNotSaved) setError(t('try_again'));
      else if (failure instanceof AccountKeyChanged) {
        // The step stays, so that an authenticator code is still there to continue with.
        setChanged(failure);
      } else if (isSignUp && code === 'email_unverified') setStep('code');
      else if (!isSignUp && code === 'mfa_required') setStep('mfa');
      else setError(getErrorText(t, code));
    }
    setBusy(undefined);
  };

  const skipEmail = async () => {
    const { displayName } = read();
    if (!displayName) return askForName();
    setBusy('sending');
    try {
      await continueWithoutEmail(account, displayName);
      setMode(undefined);
    } catch {
      setError(t('try_again'));
      setBusy(undefined);
    }
  };

  if (step === 'save-key') {
    return (
      <AppDialog open closeOnOutsidePress={false} title={t('download_account_key')} onOpenChange={(open) => !open && setMode(undefined)}>
        <p>{t('account_backup_notice')}</p>
        <div className={ui.actions}>
          <button type='button' className={ui.secondary} onClick={() => setMode(undefined)}>
            {t('done')}
          </button>
          <button type='button' className={ui.primary} onClick={() => downloadAccountKey(account)}>
            {t('download_account_key')}
          </button>
        </div>
      </AppDialog>
    );
  }

  const earlier = changed && accounts.find((other) => getKeyAddress(other) === changed.earlierAddress);
  const isBusy = busy !== undefined;
  return (
    <AppDialog
      open
      closeOnOutsidePress={false}
      initialFocus={pending ? '[name="code"]' : '[name="email"]'}
      title={isSignUp ? t('create_bitsocial_account') : t('log_in_bitsocial_account')}
      onOpenChange={(open) => !open && close()}
    >
      <form ref={form} onSubmit={(event) => void submit(event)}>
        <label className={ui.field}>
          <span className={ui.label}>{t('email')}</span>
          {/* Not type='email': browsers refuse addresses that Bitsocial accounts allow. */}
          <input
            name='email'
            className={ui.input}
            type='text'
            inputMode='email'
            autoComplete='username'
            autoCapitalize='none'
            autoCorrect='off'
            spellCheck={false}
            required
            defaultValue={pending?.email}
            readOnly={isBusy || Boolean(changed)}
          />
        </label>
        {isSignUp && (
          <label className={ui.field}>
            <span className={ui.label}>{t('display_name')}</span>
            <input
              name='name'
              className={ui.input}
              autoComplete='nickname'
              required
              maxLength={MAX_NAME_LENGTH}
              defaultValue={account.author?.displayName ?? ''}
              readOnly={isBusy}
            />
          </label>
        )}
        <label className={ui.field}>
          <span className={ui.label}>{t('password')}</span>
          <input
            name='password'
            className={ui.input}
            type='password'
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            minLength={isSignUp ? PASSWORD_MIN_LENGTH : undefined}
            required
            readOnly={isBusy || Boolean(changed)}
          />
          {isSignUp && <span className={ui.hint}>{t('password_min_length', { count: PASSWORD_MIN_LENGTH })}</span>}
        </label>
        {isSignUp && <p className={styles.notice}>{t('account_backup_notice')}</p>}
        <details className={styles.service}>
          <summary>
            {t('account_service')} · <bdi>{host}</bdi>
          </summary>
          <input
            className={ui.input}
            value={host}
            aria-label={t('account_service')}
            autoComplete='off'
            autoCapitalize='none'
            spellCheck={false}
            required
            // The code belongs to the service that sent it.
            readOnly={isBusy || Boolean(changed) || step === 'code'}
            onChange={(event) => setHost(event.target.value)}
          />
          <p className={ui.hint}>{t('account_service_privacy')}</p>
        </details>
        {(step === 'code' || step === 'mfa') && (
          <>
            {step === 'code' && (
              <p className={styles.notice} role='status'>
                {t('pending_signup')}
              </p>
            )}
            <label className={ui.field}>
              <span className={ui.label}>{step === 'code' ? t('verification_code') : t('mfa_code')}</span>
              <input name='code' className={ui.input} autoComplete='one-time-code' autoCapitalize='none' spellCheck={false} required readOnly={isBusy} />
            </label>
          </>
        )}
        {changed && (
          <>
            <p className={styles.error} role='alert'>
              {t('account_key_changed')}
            </p>
            {earlier && (
              <div className={ui.actions}>
                <button type='button' className={ui.secondary} onClick={() => downloadAccountKey(earlier)}>
                  {t('download_account_key')}
                </button>
              </div>
            )}
          </>
        )}
        {error && (
          <p className={styles.error} role='alert'>
            {error}
          </p>
        )}
        <div ref={check} className={styles.check} />
        <button type='submit' className={`${ui.primary} ${styles.submit}`} disabled={isBusy}>
          {isBusy ? (isSignUp ? t('signing_up') : t('logging_in')) : step !== 'form' || changed ? t('continue') : isSignUp ? t('sign_up') : t('log_in')}
        </button>
        {step === 'code' && (
          <p className={styles.switch}>
            {/* The code field is empty when a new code is asked for. */}
            <button type='submit' name='action' value='resend' formNoValidate className={styles.link} disabled={isBusy}>
              {t('resend_code')}
            </button>
          </p>
        )}
      </form>
      <p className={styles.switch}>
        <Trans
          t={t}
          i18nKey={isSignUp ? 'already_have_account' : 'no_bitsocial_account'}
          components={{ 1: <button type='button' className={styles.link} disabled={busy === 'sending'} onClick={() => switchTo(isSignUp ? 'login' : 'signup')} /> }}
        />
      </p>
      {isSignUp && (
        <div className={styles.skip}>
          <button type='button' className={styles.link} disabled={isBusy} onClick={() => void skipEmail()}>
            {t('continue_without_email')}
          </button>
          <p className={styles.notice}>{t('continue_without_email_hint')}</p>
        </div>
      )}
    </AppDialog>
  );
};

/** Sign-up and log-in with a Bitsocial account, the same one in every Bitsocial app. Rendered once, by the app. */
export const AccountDialog = () => {
  const account = useAccount();
  const { mode, setMode } = useAccountDialogStore();
  return mode && account ? <AccountForm mode={mode} account={account} setMode={setMode} /> : null;
};

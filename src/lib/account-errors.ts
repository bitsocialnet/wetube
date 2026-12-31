import { getForgeAccountErrorCode } from '@bitsocial/account-client';
import type { TFunction } from 'i18next';
import { formatDate, isTimestamp } from './format';

export const PASSWORD_MIN_LENGTH = 8;

// When an address the service takes no more sign-ups from has room again. That is a midnight in UTC, so the local day
// after the word "after" is never too early.
const getRetryAt = (failure: unknown) => {
  const retryAt = failure instanceof Error && 'retryAt' in failure ? failure.retryAt : undefined;
  return isTimestamp(retryAt) ? retryAt : undefined;
};

/** What to tell someone whose sign-up or log-in failed. Never the service's own words. */
export const getErrorText = (t: TFunction, failure: unknown, language: string) => {
  const code = getForgeAccountErrorCode(failure);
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
    case 'connection_check_unavailable':
      return t('account_connection_check_unavailable');
    case 'address_limit': {
      const retryAt = getRetryAt(failure);
      return retryAt ? t('account_address_limit_until', { date: formatDate(retryAt, language) }) : t('account_address_limit');
    }
    default:
      return t('account_service_unavailable');
  }
};

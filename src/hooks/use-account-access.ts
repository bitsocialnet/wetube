import { useSyncExternalStore } from 'react';
import { useAccount } from '@bitsocial/bitsocial-react-hooks';
import { getAccessByAddress, getStartMode, mayPublish, subscribeAccess } from '../lib/account-access';
import { getAccountServiceHost } from '../lib/account-service';
import { getKeyAddress } from '../lib/account-session';
import { useAccountDialogStore } from '../stores/use-account-dialog-store';

/** Whether the active account is logged in or may publish, and how to ask its owner when it may not. */
export const useAccountAccess = () => {
  const account = useAccount();
  const accounts = useSyncExternalStore(subscribeAccess, getAccessByAddress, getAccessByAddress);
  const setMode = useAccountDialogStore((state) => state.setMode);
  const access = account ? accounts[getKeyAddress(account)] : undefined;
  const hasService = getAccountServiceHost() !== undefined;
  const canPublish = mayPublish(access, { hasService, hasOwnNode: Boolean(account?.pkcOptions?.pkcRpcClientsOptions?.length) });
  const startMode = getStartMode(access);
  return {
    access,
    hasService,
    /** The viewer can only watch and subscribe until they sign up, log in, or choose this browser. */
    needsAccount: Boolean(account) && !canPublish,
    startMode,
    openDialog: setMode,
    /** True when the account may publish. Otherwise opens the account dialog, and the viewer tries again after it. */
    requireAccount: () => {
      if (canPublish) return true;
      if (account) setMode(startMode);
      return false;
    },
  };
};

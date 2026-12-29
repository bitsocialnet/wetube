import { create } from 'zustand';

export type AccountDialogMode = 'signup' | 'login';

interface AccountDialogState {
  /** What the account dialog shows, or undefined while it is closed. */
  mode: AccountDialogMode | undefined;
  setMode: (mode: AccountDialogMode | undefined) => void;
}

export const useAccountDialogStore = create<AccountDialogState>((set) => ({ mode: undefined, setMode: (mode) => set({ mode }) }));

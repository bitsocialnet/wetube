import { createLocalStore } from './local-store';

export interface Preferences {
  /** Start a video when its page opens. */
  autoplay: boolean;
  /** Keep the watch history, and with it where each video stopped. */
  keepHistory: boolean;
  /** Show posts their author or channel marked as adult. */
  showAdult: boolean;
  /** The gateway tried first for ipfs:// sources, such as the viewer's own node. Empty uses the public ones. */
  ipfsGateway: string;
  /** The note on the home page that says what WeTube is, until the viewer closes it. */
  showIntro: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = { autoplay: true, keepHistory: true, showAdult: false, ipfsGateway: '', showIntro: true };

const parse = (stored: unknown): Preferences => {
  const values = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<Record<keyof Preferences, unknown>>;
  const flag = (key: 'autoplay' | 'keepHistory' | 'showAdult' | 'showIntro') => (typeof values[key] === 'boolean' ? (values[key] as boolean) : DEFAULT_PREFERENCES[key]);
  return {
    autoplay: flag('autoplay'),
    keepHistory: flag('keepHistory'),
    showAdult: flag('showAdult'),
    ipfsGateway: typeof values.ipfsGateway === 'string' ? values.ipfsGateway : '',
    showIntro: flag('showIntro'),
  };
};

const store = createLocalStore('wetube:preferences', parse);

export const getPreferences = store.get;
export const subscribePreferences = store.subscribe;
export const setPreferences = (changes: Partial<Preferences>) => store.set({ ...store.get(), ...changes });

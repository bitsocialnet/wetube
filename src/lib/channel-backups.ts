import { createLocalStore } from './local-store';

// When the owner last confirmed having a backup of each channel, by the channel's address, in seconds.
type ChannelBackups = Readonly<Record<string, number>>;

const store = createLocalStore<ChannelBackups>('wetube:channel-backups', (stored) =>
  typeof stored === 'object' && stored !== null ? Object.fromEntries(Object.entries(stored).filter(([, time]) => typeof time === 'number')) : {},
);

export const getChannelBackups = store.get;
export const subscribeChannelBackups = store.subscribe;
export const recordChannelBackup = (channelAddress: string, now = Date.now()) => store.set({ ...store.get(), [channelAddress]: Math.floor(now / 1_000) });

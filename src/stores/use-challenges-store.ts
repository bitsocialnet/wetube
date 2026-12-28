import type { Challenge } from '@bitsocial/bitsocial-react-hooks';
import { create } from 'zustand';

/** The parts of a pkc-js publication a challenge needs. */
export interface ChallengedPublication {
  communityAddress?: string;
  publishChallengeAnswers?: (answers: { challengeAnswers: Record<string, string> }) => Promise<void>;
  stop?: () => Promise<void>;
  on?: (event: 'statechange', listener: (state: string) => void) => unknown;
  removeListener?: (event: 'statechange', listener: (state: string) => void) => unknown;
}

export interface PendingChallenge {
  id: number;
  challenge: Challenge;
  publication: ChallengedPublication | undefined;
  /** Gives up on the publication when the viewer closes the challenge. */
  abandon: () => Promise<void>;
}

interface ChallengesState {
  /** Oldest first; the dialog shows one at a time. */
  pending: PendingChallenge[];
  add: (challenge: Omit<PendingChallenge, 'id'>) => void;
  remove: (id: number) => void;
}

let nextId = 0;

export const useChallengesStore = create<ChallengesState>((set, get) => ({
  pending: [],
  add: (challenge) => {
    const id = nextId++;
    set({ pending: [...get().pending, { ...challenge, id }] });
    const { publication } = challenge;
    // pkc-js stops a publication when its exchange is over: accepted, refused, or no longer waiting for an
    // answer. The publication's own callbacks report which, so its question only has to go away.
    const onStateChange = (state: string) => {
      if (state !== 'stopped') return;
      publication?.removeListener?.('statechange', onStateChange);
      get().remove(id);
    };
    publication?.on?.('statechange', onStateChange);
  },
  remove: (id) => set({ pending: get().pending.filter((entry) => entry.id !== id) }),
}));

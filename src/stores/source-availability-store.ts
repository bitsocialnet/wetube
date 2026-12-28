import { createStore } from 'zustand';
import { askHost, type HostAnswer } from '../lib/source-availability';

interface SourceAvailabilityState {
  /** What each host said, by the source's availabilityUrl. */
  answers: Readonly<Record<string, HostAnswer>>;
  /** Asks the host, unless it is being asked or has said whether it has the video. */
  ask: (availabilityUrl: string) => Promise<void>;
  /** Drops an answer, so the host is asked again. */
  forget: (availabilityUrl: string) => void;
}

/** The hosts' answers about one video's sources. Each player has its own, so opening a video again asks again. */
export const createSourceAvailabilityStore = () =>
  createStore<SourceAvailabilityState>()((set, get) => {
    const pending = new Set<string>();
    return {
      answers: {},
      ask: async (url) => {
        const known = get().answers[url];
        if (pending.has(url) || known === 'available' || known === 'unavailable') return;
        pending.add(url);
        get().forget(url);
        const answer = await askHost(url);
        pending.delete(url);
        if (answer) set(({ answers }) => ({ answers: { ...answers, [url]: answer } }));
      },
      forget: (url) => {
        if (!(url in get().answers)) return;
        set(({ answers }) => ({ answers: Object.fromEntries(Object.entries(answers).filter(([key]) => key !== url)) }));
      },
    };
  });

export type SourceAvailabilityStore = ReturnType<typeof createSourceAvailabilityStore>;

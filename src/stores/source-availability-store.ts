import { createStore } from 'zustand';
import type { PeerTubeVideo } from '../lib/peertube';
import { askHost, type HostAnswer } from '../lib/source-availability';

interface SourceAvailabilityState {
  /** What each host said, by the source's availabilityUrl. */
  answers: Readonly<Record<string, HostAnswer>>;
  /** What PeerTube servers listed to play, by the same address. */
  peerTubeVideos: Readonly<Record<string, PeerTubeVideo>>;
  /** Asks the host, unless it is being asked or has said whether it has the video. */
  ask: (availabilityUrl: string) => Promise<void>;
  /** Drops an answer and what came with it, so the host is asked again. */
  forget: (availabilityUrl: string) => void;
}

/** The hosts' answers about one video's sources. Each player has its own, so opening a video again asks again. */
export const createSourceAvailabilityStore = () =>
  createStore<SourceAvailabilityState>()((set, get) => {
    const pending = new Set<string>();
    return {
      answers: {},
      peerTubeVideos: {},
      ask: async (url) => {
        const known = get().answers[url];
        if (pending.has(url) || known === 'available' || known === 'unavailable') return;
        pending.add(url);
        get().forget(url);
        const { answer, peerTube } = await askHost(url);
        pending.delete(url);
        set(({ answers, peerTubeVideos }) => ({
          answers: { ...answers, [url]: answer },
          peerTubeVideos: peerTube ? { ...peerTubeVideos, [url]: peerTube } : peerTubeVideos,
        }));
      },
      forget: (url) => {
        if (!(url in get().answers)) return;
        const without = <T>(entries: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(entries).filter(([key]) => key !== url));
        set(({ answers, peerTubeVideos }) => ({ answers: without(answers), peerTubeVideos: without(peerTubeVideos) }));
      },
    };
  });

export type SourceAvailabilityStore = ReturnType<typeof createSourceAvailabilityStore>;

import { createStore } from 'zustand';
import { checkSource, type SourceHealth } from '../lib/source-health';
import type { VideoSource } from '../lib/video-sources';

// A channel can have hundreds of videos on one host, which would turn away a burst of questions.
const CHECKS_AT_ONCE = 4;
const CLEAR_ANSWERS = new Set<SourceHealth | undefined>(['works', 'gone']);

interface SourceHealthState {
  /** What each check found, by the source's playUrl. */
  answers: Readonly<Record<string, SourceHealth>>;
  /** Checks these sources, in place of those still waiting. A clear answer is kept until the page reloads; without one, the host is asked again each time. */
  check: (sources: VideoSource[]) => void;
}

export const createSourceHealthStore = (checkOne = checkSource) =>
  createStore<SourceHealthState>()((set, get) => {
    const checking = new Set<string>();
    let waiting: VideoSource[] = [];
    const checkNext = async (): Promise<void> => {
      const source = waiting.shift();
      if (!source) return;
      const { playUrl } = source;
      if (!checking.has(playUrl) && !CLEAR_ANSWERS.has(get().answers[playUrl])) {
        checking.add(playUrl);
        const health = await checkOne(source);
        checking.delete(playUrl);
        set(({ answers }) => ({ answers: { ...answers, [playUrl]: health } }));
      }
      return checkNext();
    };
    return {
      answers: {},
      check: (sources) => {
        // Two videos can share a source.
        waiting = [...new Map(sources.map((source) => [source.playUrl, source])).values()];
        for (let free = CHECKS_AT_ONCE - checking.size; free > 0; free--) void checkNext();
      },
    };
  });

/** The checks of the viewer's own videos, kept while they move between pages. */
export const sourceHealthStore = createSourceHealthStore();

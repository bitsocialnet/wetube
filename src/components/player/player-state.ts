import type { VideoSource } from '../../lib/video-sources';

export interface PlayerState {
  selectedUrl?: string;
  manualSelection: number;
  /** playUrl of every source that failed, so it is skipped and marked in the switcher. */
  failedUrls: string[];
  /** playUrl of every source its host confirmed is still there. */
  availableUrls: string[];
}

export type PlayerAction =
  | { type: 'select'; playUrl: string }
  | { type: 'playing'; playUrl: string | undefined }
  | { type: 'fail'; playUrl: string }
  | { type: 'available'; playUrl: string };

export type SourceStatus = 'playing' | 'online' | 'offline' | 'unchecked';

export const initialPlayerState: PlayerState = { manualSelection: 0, failedUrls: [], availableUrls: [] };

export const playerReducer = (state: PlayerState, action: PlayerAction): PlayerState => {
  if (action.type === 'playing') return { ...state, selectedUrl: action.playUrl };
  if (action.type === 'select') {
    // Choosing a source, failed or not, plays it again.
    return { ...state, manualSelection: state.manualSelection + 1, selectedUrl: action.playUrl, failedUrls: state.failedUrls.filter((url) => url !== action.playUrl) };
  }
  if (action.type === 'available') {
    if (state.availableUrls.includes(action.playUrl) || state.failedUrls.includes(action.playUrl)) return state;
    return { ...state, availableUrls: [...state.availableUrls, action.playUrl] };
  }
  if (state.failedUrls.includes(action.playUrl)) return state;
  const failedUrls = [...state.failedUrls, action.playUrl];
  // A host can confirm a video that then fails to play; the failure wins.
  const availableUrls = state.availableUrls.filter((url) => url !== action.playUrl);
  return { ...state, failedUrls, availableUrls };
};

// An edit can remove or reorder mirrors while one is playing.
export const getPlayingSource = (state: PlayerState, sources: VideoSource[]): VideoSource | undefined => {
  const selected = sources.find((source) => source.playUrl === state.selectedUrl);
  if (selected && !state.failedUrls.includes(selected.playUrl)) return selected;
  return sources.find((source) => !state.failedUrls.includes(source.playUrl)) ?? selected ?? sources[0];
};

export const getSourceStatus = (state: PlayerState, source: VideoSource): SourceStatus => {
  if (state.failedUrls.includes(source.playUrl)) return 'offline';
  if (source.playUrl === state.selectedUrl) return 'playing';
  return state.availableUrls.includes(source.playUrl) ? 'online' : 'unchecked';
};

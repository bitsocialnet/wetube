import type { PeerTubeVideo } from '../../lib/peertube';
import type { HostAnswer } from '../../lib/source-availability';
import type { VideoSource } from '../../lib/video-sources';

export interface PlayerState {
  /** playUrl of the source on screen. Kept by URL, since an edit can reorder or drop mirrors while one plays. */
  selectedUrl: string | undefined;
  /** Counts the viewer's own choices, so choosing a source mounts a fresh player even if it is the same one. */
  choices: number;
  /** playUrl of every source that failed, so it is skipped and marked in the switcher. */
  failedUrls: string[];
  /** playUrl of every file that has loaded here. */
  availableUrls: string[];
}

export type PlayerAction = { type: 'select'; playUrl: string } | { type: 'fail'; playUrl: string; sources: VideoSource[] } | { type: 'available'; playUrl: string };

export type SourceStatus = 'playing' | 'online' | 'offline' | 'unchecked';

export const getInitialPlayerState = (sources: VideoSource[]): PlayerState => ({ selectedUrl: sources[0]?.playUrl, choices: 0, failedUrls: [], availableUrls: [] });

export const playerReducer = (state: PlayerState, action: PlayerAction): PlayerState => {
  if (action.type === 'select') {
    // Choosing a source, failed or not, plays it again.
    return { ...state, selectedUrl: action.playUrl, choices: state.choices + 1, failedUrls: state.failedUrls.filter((url) => url !== action.playUrl) };
  }
  if (action.type === 'available') {
    if (state.availableUrls.includes(action.playUrl) || state.failedUrls.includes(action.playUrl)) return state;
    return { ...state, availableUrls: [...state.availableUrls, action.playUrl] };
  }
  if (state.failedUrls.includes(action.playUrl)) return state;
  const playing = getPlayingSource(state, action.sources);
  const failedUrls = [...state.failedUrls, action.playUrl];
  const availableUrls = state.availableUrls.filter((url) => url !== action.playUrl);
  // Only a failure of the source on screen moves the player; a late report about another source does not.
  if (playing?.playUrl !== action.playUrl) return { ...state, failedUrls, availableUrls };
  const next = action.sources.find((source) => !failedUrls.includes(source.playUrl));
  return { ...state, selectedUrl: next?.playUrl ?? state.selectedUrl, failedUrls, availableUrls };
};

/** The source on screen: the selected one, or the first that has not failed once an edit removed it. */
export const getPlayingSource = (state: PlayerState, sources: VideoSource[]): VideoSource | undefined =>
  sources.find((source) => source.playUrl === state.selectedUrl) ?? sources.find((source) => !state.failedUrls.includes(source.playUrl)) ?? sources[0];

/** What the host says about a video, if its source can be asked. */
export const getHostAnswer = (answers: Readonly<Record<string, HostAnswer>>, { availabilityUrl }: VideoSource): HostAnswer | undefined =>
  availabilityUrl ? answers[availabilityUrl] : undefined;

/**
 * The addresses WeTube's own player tries for a source, in order: none yet while a PeerTube server is being asked,
 * and undefined for a source that only its host's embed can play.
 */
export const getPlayUrls = ({ kind, playUrl, alternativeUrls = [] }: VideoSource, answer?: HostAnswer, peerTube?: PeerTubeVideo): string[] | undefined => {
  if (kind === 'file') return [playUrl, ...alternativeUrls];
  if (kind !== 'peertube') return undefined;
  return answer ? peerTube?.playUrls : [];
};

export const getSourceStatus = (state: PlayerState, sources: VideoSource[], source: VideoSource, answer?: HostAnswer): SourceStatus => {
  // A host can confirm a video that then fails to play; the failure wins.
  if (state.failedUrls.includes(source.playUrl)) return 'offline';
  if (getPlayingSource(state, sources) === source) return 'playing';
  return answer === 'available' || state.availableUrls.includes(source.playUrl) ? 'online' : 'unchecked';
};

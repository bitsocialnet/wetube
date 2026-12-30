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
  /** playUrl of every source that failed in WeTube's own player and still has its host's embed to try, after all others. */
  embedUrls: string[];
  /** playUrl of every file that has loaded here. */
  availableUrls: string[];
}

export type PlayerAction =
  | { type: 'select'; playUrl: string }
  | { type: 'fail'; playUrl: string; sources: VideoSource[]; hasEmbed?: boolean }
  | { type: 'available'; playUrl: string };

export type SourceStatus = 'playing' | 'online' | 'offline' | 'unchecked';

export const getInitialPlayerState = (sources: VideoSource[]): PlayerState => ({
  selectedUrl: sources[0]?.playUrl,
  choices: 0,
  failedUrls: [],
  embedUrls: [],
  availableUrls: [],
});

export const playerReducer = (state: PlayerState, action: PlayerAction): PlayerState => {
  if (action.type === 'select') {
    // Choosing a source, failed or not, plays it again.
    const without = (urls: string[]) => urls.filter((url) => url !== action.playUrl);
    return { ...state, selectedUrl: action.playUrl, choices: state.choices + 1, failedUrls: without(state.failedUrls), embedUrls: without(state.embedUrls) };
  }
  if (action.type === 'available') {
    if (state.availableUrls.includes(action.playUrl) || state.failedUrls.includes(action.playUrl)) return state;
    return { ...state, availableUrls: [...state.availableUrls, action.playUrl] };
  }
  if (state.failedUrls.includes(action.playUrl)) return state;
  const playing = getPlayingSource(state, action.sources);
  const failedUrls = action.hasEmbed ? state.failedUrls : [...state.failedUrls, action.playUrl];
  const embedUrls = action.hasEmbed ? [...state.embedUrls, action.playUrl] : state.embedUrls;
  const availableUrls = state.availableUrls.filter((url) => url !== action.playUrl);
  // Only a failure of the source on screen moves the player; a late report about another source does not.
  if (playing?.playUrl !== action.playUrl) return { ...state, failedUrls, embedUrls, availableUrls };
  const next = getNextSource({ failedUrls, embedUrls }, action.sources);
  return { ...state, selectedUrl: next?.playUrl ?? state.selectedUrl, failedUrls, embedUrls, availableUrls };
};

/** The first source that has not failed; one that only has its embed left waits until the others have failed. */
const getNextSource = ({ failedUrls, embedUrls }: Pick<PlayerState, 'failedUrls' | 'embedUrls'>, sources: VideoSource[]) => {
  const left = sources.filter((source) => !failedUrls.includes(source.playUrl));
  return left.find((source) => !embedUrls.includes(source.playUrl)) ?? left[0];
};

/** The source on screen: the selected one, or the next in line once an edit removed it. */
export const getPlayingSource = (state: PlayerState, sources: VideoSource[]): VideoSource | undefined =>
  sources.find((source) => source.playUrl === state.selectedUrl) ?? getNextSource(state, sources) ?? sources[0];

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
  if (state.embedUrls.includes(source.playUrl)) return 'offline';
  return answer === 'available' || state.availableUrls.includes(source.playUrl) ? 'online' : 'unchecked';
};

// What a channel asks before it accepts a comment, a vote or an edit (a "challenge"), read into the kinds
// WeTube can show. A challenge message is keyed by the challenge's position in the channel's settings and
// leaves out those already passed, so its keys can have gaps, and the answers go back under the same keys.

export type ChallengeStep = { index: string } & (
  | { kind: 'text'; question: string }
  | { kind: 'image'; src: string }
  | { kind: 'frame'; url: string; host: string; session: string }
  | { kind: 'unsupported' }
);

const MAX_TEXT_LENGTH = 4_096;
const IMAGE_TYPE = /^image\/(?:png|jpeg|gif|webp)$/;

const parseFrame = (value: string, viewerAddress: string) => {
  // MintPass checks one address, which the channel's challenge leaves for the client to fill in.
  if (value.includes('{userAddress}') && !viewerAddress) return undefined;
  let url: URL;
  try {
    url = new URL(value.replaceAll('{userAddress}', encodeURIComponent(viewerAddress)));
  } catch {
    return undefined;
  }
  // The page is chosen by the channel. A frame on WeTube's own origin would run with its storage.
  if (url.protocol !== 'https:' || url.origin === globalThis.location?.origin) return undefined;
  return { url: url.href, host: url.hostname, session: /\/iframe\/([^/?#]+)/.exec(url.pathname)?.[1] ?? '' };
};

export const parseChallenges = (challenges: unknown, viewerAddress: string): ChallengeStep[] => {
  if (typeof challenges !== 'object' || challenges === null) return [];
  return Object.entries(challenges as Record<string, { type?: unknown; challenge?: unknown } | undefined>)
    .filter(([index, item]) => /^\d+$/.test(index) && item)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([index, item]): ChallengeStep => {
      const { type, challenge } = item as { type?: unknown; challenge?: unknown };
      if (typeof type !== 'string' || typeof challenge !== 'string') return { index, kind: 'unsupported' };
      if (type === 'text/plain') return { index, kind: 'text', question: challenge.slice(0, MAX_TEXT_LENGTH) };
      if (IMAGE_TYPE.test(type)) return { index, kind: 'image', src: `data:${type};base64,${challenge}` };
      const frame = type === 'url/iframe' ? parseFrame(challenge, viewerAddress) : undefined;
      return frame ? { index, kind: 'frame', ...frame } : { index, kind: 'unsupported' };
    });
};

/** The answer a challenge page posts when it is done, or undefined for any other message. */
export const readFrameAnswer = (data: unknown, session: string): string | undefined => {
  if (typeof data !== 'object' || data === null) return undefined;
  const { type, sessionId, challengeAnswers } = data as { type?: unknown; sessionId?: unknown; challengeAnswers?: unknown };
  if (type !== 'challengeAnswer' || !session || sessionId !== session || !Array.isArray(challengeAnswers)) return undefined;
  return typeof challengeAnswers[0] === 'string' ? challengeAnswers[0] : '';
};

/** Why a channel turned a publication down, in the channel's own words. */
export const getRejectionReason = (verification: { reason?: unknown; challengeErrors?: unknown }): string => {
  const errors = typeof verification.challengeErrors === 'object' && verification.challengeErrors !== null ? Object.values(verification.challengeErrors) : [];
  return [...errors, verification.reason].filter((text): text is string => typeof text === 'string' && text.trim() !== '').join(' ');
};

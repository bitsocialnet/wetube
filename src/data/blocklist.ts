/** Why something is on the list; moderation.md explains each reason and how to appeal. */
export type BlockReason = 'illegal' | 'copyright' | 'privacy' | 'malware' | 'spam';

export interface BlocklistEntry {
  /** A channel's .bso name or public key, or a post's CID in any form. A channel with a name needs an entry for each. */
  id: string;
  reason: BlockReason;
  /** The day it was added, as YYYY-MM-DD. */
  added: string;
}

// What this copy of WeTube does not show. It cannot delete anything from a channel: the channel stays with its
// owner and its peers, and another copy of the app can keep another list. Forks should edit this file.
// moderation.md has the process: who adds entries, how fast, and how to appeal.
export const BLOCKED_CHANNELS: BlocklistEntry[] = [];
export const BLOCKED_POSTS: BlocklistEntry[] = [];

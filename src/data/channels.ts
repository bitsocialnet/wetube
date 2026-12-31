export interface ChannelListing {
  /** A .bso name or a 12D3KooW… public key. */
  address: string;
  /** Lets the client skip name resolution when it is known. */
  publicKey?: string;
  /** The channel's name, shown until its own record has loaded. */
  title: string;
}

// Channels on the home page until categories exist (community lists, see curation-and-discovery.md).
// - Open Movies: the WeTube demo channel, hosted on a Bitsocial team node, with the Blender open
//   movies and their mirrors; only its owner can post.
// - Seedit's video-only community (bitsocialnet/lists, seedit-videos-directory.json), for more content.
// - Bitsocial: official talks and demos, hosted on the team's node.
export const HOME_CHANNELS: ChannelListing[] = [
  { address: '12D3KooWGrpURz4BR1EWChGnwmAavSLkW2ie6YWoj2dZE3XLU7bw', title: 'Open Movies' },
  { address: 'videos-posting.bso', publicKey: '12D3KooWQt3UJ6A3AeZxJSFJnspVmYQK1Epj8VeSzrFG1tHiZC9o', title: 'Videos' },
  { address: 'videos.bitsocial.bso', publicKey: '12D3KooWRAy3M1VGzzKUBZhP4YWzZfRQrBwbJ4dUNE9oDNvahne6', title: 'Bitsocial' },
];

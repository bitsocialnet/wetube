# Video Sources: Censorship-Resistant Video Without Hosting Video

This is WeTube's core design idea, and the reason a text-only protocol can power a video platform.

## The Problem

Video files are large. A peer-to-peer text protocol like Bitsocial is deliberately lightweight — community nodes run on Raspberry Pi class hardware. Hosting and serving video at YouTube scale from community nodes is not realistic, and it doesn't need to be.

The thing that actually gets censored on YouTube is not bytes on a CDN — it's the *page*: the video's identity, its comments, its likes, its place in a channel. Kill the page and the video is gone even if copies of the file exist everywhere.

## The Solution: The Post Is a List of Sources

A WeTube video post does not contain a video file. It contains **a list of links that embed the video** — the same video, mirrored across multiple independent hosts. For example:

- embeds on conventional video hosts and mirrors,
- an IPFS CID, for users who accept slower loading in exchange for full decentralization,
- a WebTorrent magnet link, streamed peer-to-peer in the browser.

The client tries sources in order (or by user preference) and plays the first one that works.

**Bitsocial doesn't need to host the video file. It just needs to host the list of sources — and the list is what is censorship-resistant.**

## Why This Works

- **Redundancy beats takedowns.** If a video has 10+ embed sources, censoring it means winning takedowns against 10+ independent hosts in different jurisdictions, plus IPFS, plus WebTorrent. Any single host banning the file is a non-event: the client falls through to the next source.
- **The list is updatable, the post is permanent.** The channel owner can update the source list at any time — replace dead links, add new mirrors — without the post changing identity. The video keeps its comments, its likes and dislikes, its position in the channel. On YouTube, a re-upload starts from zero; on WeTube, the post survives and only its sources rotate underneath it.
- **The post outlives the owner's node.** The post, its source list, its votes, and its comments are ordinary Bitsocial content: users who load them seed them back to the network. There is no single place where the "page" lives, so there is no single place to take it down from.

## Degrees of Censorship Resistance

Not every video needs maximum resistance, and the model lets each video sit where its owner wants on the spectrum:

1. **Convenient:** a couple of fast web embeds. Loads instantly; resistant to any *one* host, not to a coordinated purge.
2. **Redundant:** many embeds across independent hosts. Practically immune to ordinary takedowns.
3. **Fully decentralized:** IPFS and/or WebTorrent sources, seeded by viewers. No host to pressure at all, at the cost of loading speed.

A well-sourced video mixes all three: fast embeds first, peer-to-peer sources as the fallback of last resort.

## What the Player Does

- Plays the first source and moves to the next when it fails, naming the host that failed. The viewer can pick any source from the Sources window.
- Notices a dead embed in two ways, whichever comes first: the host's oEmbed or API says the video is gone, or YouTube's player reports an error (removed, private, or not allowed outside YouTube).
- Replaces a file that stops loading, and starts the next source at the same second.
- Starts by itself when the page opens, unless the viewer turned that off or the browser wants a tap first.
- Shows the title, description, comments and votes from Bitsocial data, so the page works while sources are loading or dead.

Measured on 2026-12-28: of 150 real YouTube links, five were dead. oEmbed caught five of six failing links, YouTube's own error all six within about half a second.

Not built: a preferred host ("always prefer IPFS"), and telling the owner which of their sources died ([roadmap.md](roadmap.md#next)).

## The Post Format: Now and in the BSIP

**Now (decided 2026-11-11):** a video is an ordinary post. `title` is the video title, `link` is the primary source, and `content` is the description followed by an optional `Mirrors:` line with one URL per line. Every Bitsocial client already renders it: 5chan and Seedit show the link as a video and the mirrors as plain links. If the description has a `Mirrors:` heading of its own, the last one counts. A link under it that WeTube cannot play stays in the description. Only that word starts the list, because creators write "Sources:" above citations. The client parses it in [src/lib/video-sources.ts](src/lib/video-sources.ts) and writes it in [src/lib/publish-video.ts](src/lib/publish-video.ts). The primary source has to be an `https` address, so an `ipfs://` one can only be a mirror.

A post's `link` cannot change after publishing, but its author can edit `content` (BSIP-7), so the mirror list is the part that rotates: the owner adds a mirror, drops a dead one, or reorders them, and the post keeps its CID, comments and likes. The Open Movies demo channel did this to its Sintel post on 2026-11-11.

**Later: a video post BSIP with an editable `comment.sources`.** The BSIP (Application category, `bitsocialnet/BSIPs`) will standardize sources, thumbnails and video metadata so every client renders video posts the same way instead of parsing text. It will propose a structured `comment.sources` field that authors can edit like `content`, checked only as `https` or `ipfs://` URLs. Adding a field to comments and comment edits is a pkc-js change, so it goes to a pkc-js issue once the demo shows the need; whether to add it is the pkc-js maintainers' call.

Why not the fields pkc-js already has:

- **`comment.gallery`** (pkcprotocol/pkc-js#436) holds media files only: the community rejects any item whose URL path lacks a media file extension, so YouTube, Vimeo, PeerTube and Odysee pages fail, and `ipfs://` fails because items must be `https`. Galleries are also off unless a community enables them, and they cannot be edited. A gallery is several different media; sources are one video in several places.
- **`comment.links`**, proposed in the same issue, was a replacement for `link`, could not be edited either, and was dropped in favor of `link` plus `gallery`.

## Videos and Feed Posts

A channel posts videos and feed posts, as a YouTube channel has videos and posts. Until the BSIP, the kind is derived: a post with at least one playable source is a video (the Videos tab and the watch page), and any other post is a feed post: text, an image or a link (the Posts tab, and a page of its own with comments). The rule lives in [src/lib/channel-posts.ts](src/lib/channel-posts.ts). Its limit: a feed post that only shares a playable link shows as a video. A post that carries `comment.sources` could make the kind explicit ([open-questions.md](open-questions.md#channel-posts-and-playlists)).

## Source Types and Availability

The client plays YouTube and Invidious, Vimeo, Odysee, Bitchute and Streamable embeds, PeerTube videos (any instance, recognized by its URL shapes), direct video files, and `ipfs://` links. A file reports its own load error. Most embeds show their errors inside the iframe without telling the page, so while a YouTube, Vimeo or PeerTube source loads the client asks the host's oEmbed or API whether the video still exists; a 404 skips it. YouTube's player also reports its own errors, which catches videos that exist but may not be embedded. A check that cannot answer (network error, rate limit) lets the source play.

**PeerTube videos play in WeTube's own player.** The API answer that says whether a video still exists also lists its stream and files, so one request does both. The player opens the stream first, which adapts its quality to the connection and brings the captions, then the best file up to 1080p, then the smallest one. A stream that stops sending data moves the video to the next source at the same second, which the embed never told WeTube. In a check of 96 public servers on 2026-12-30, three refused their streams to other sites; WeTube then takes the next source, or the embed when no other source plays.

- **Library:** Safari plays the streams by itself. Other browsers need `hls.js` (Apache-2.0), loaded only when a PeerTube video opens.
- **The embed stays for the rest:** live streams, and a video that WeTube's player cannot open, once its other sources have failed too.
- **Before play:** only the first few seconds of a stream load, so a viewer who leaves costs the server little. Safari decides this itself.
- **Views:** while a video plays, WeTube reports the playback position to its server every five seconds, as PeerTube's own player does, so the creator's view count there keeps working.
- **Missing:** there is no quality menu, and captions that an older server keeps outside the stream do not show (5 of 114 captioned videos in the same check).

Known gaps are tracked in [roadmap.md](roadmap.md): `ipfs://` sources go through public gateways (the client tries three, after the viewer's own if they set one), which refuse video at will and cannot find content provided only to Bitsocial's routers.

## Importing a Channel

The Create page lists the videos a creator already has elsewhere, so a channel does not start empty. Two sources, both read by the browser:

- **YouTube:** the `videos.csv` of the creator's own Google Takeout, made with the Google account in English, since Google translates the column names. Only public videos are taken.
- **PeerTube:** the public API of the channel's server.

Videos with the same title are the same video, and the PeerTube one becomes the YouTube one's mirror. A title that a list holds twice ("Q&A") is never matched: a missing mirror is better than one that plays another video. What the channel already has is skipped. Posts are dated when they are published, because the protocol refuses old dates, so the description starts with "First published" and the original date.

What it does not do, on purpose:

- **It copies no video.** YouTube's terms do not allow downloading or backing up its videos without permission, and storing them would make WeTube the host. A video whose only source is YouTube dies with it until the creator adds a mirror, and the app says so by showing one source.
- **It does not read a YouTube channel from its address.** That needs an API key and a server, and would let anyone import anyone. An export from the creator's own account is the simplest proof they control it, though only the creator sees that proof ([curation-and-discovery.md](curation-and-discovery.md#channel-identity-and-impersonation)).
- **It creates no channel for someone who did not ask.**

## View Counts

Peer-to-peer playback cannot count views, and viewers do not broadcast signed "I watched this" events. WeTube counts them through view providers that viewers can choose or turn off, and providers can also report the counters of a video's embed hosts. See [views.md](views.md).

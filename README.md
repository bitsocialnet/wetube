# WeTube

**WeTube is a future YouTube alternative built on Bitsocial.** Every channel is a Bitsocial community owned and hosted by its creator, videos are censorship-resistant through redundant embed sources, curation happens through decentralized voting, and monetization runs on Bitsocial Chain — with no giant corporation that can ban channels, no global admins, and no global rules.

WeTube is part of [Phase 5 of the Bitsocial master plan](https://bitsocial.net/#master-plan-phase-5): decentralize all social media. Phase 5 explicitly names "creator video and a credible YouTube alternative" as one of the formats Bitsocial apps will rival. WeTube is that app.

> **Status: early preview.** The web client browses channels and plays videos from multiple sources. Creators can create a channel on a configured Forge host and publish videos by URL or pick a file to pin on their local Kubo node. View counts and monetization are upcoming. Progress is tracked in [roadmap.md](roadmap.md). The full product targets Phase 5 and depends on infrastructure from earlier master plan phases (public RPCs, Bitsocial Chain, pubsub voting).

## Development

The client is a static React app using the same stack as 5chan: Vite, TypeScript, `@bitsocial/bitsocial-react-hooks` and pkc-js running in the browser. Agents working on it follow [AGENTS.md](AGENTS.md), the same workflow as the other Bitsocial clients.

```sh
corepack yarn install
corepack yarn start   # https://wetube.localhost through Portless; PORTLESS=0 serves http://localhost:5180
corepack yarn test
corepack yarn build   # static output in build/
```

Home page channels are listed in [src/data/channels.ts](src/data/channels.ts): the Open Movies demo channel (the Blender open movies, each mirrored on several hosts) and Seedit's `videos-posting.bso`. Any community opens by typing its address in the search box.

Until the [video post BSIP](video-sources.md#the-post-format-now-and-in-the-bsip) exists, a video is an ordinary post: `title` is the video title, `link` is the primary source, and `content` is the description, optionally followed by mirror sources. The client plays YouTube, Invidious, Vimeo, PeerTube, Odysee, Bitchute and Streamable embeds, direct video files and `ipfs://` links:

```text
What this video is about.

Mirrors:
https://vimeo.com/76979871
ipfs://bafy…/video.mp4
```

After publishing, open the video with the account that posted it and choose **Edit mirrors**. Add, remove, or reorder URLs, one per line. To add a file from your computer, choose **Video file**. Once your local Kubo node confirms the pin, its IPFS URL appears at the end of the list. Choose **Save changes** to publish the list. Anyone with the original watch URL can use the updated sources.

### Create a channel on Forge

Set `VITE_FORGE_RPC_URL` to the host's public WebSocket endpoint when building the app. For the local Forge alpha, include WeTube's origin (for example `http://127.0.0.1:5180`) in the alpha's `FORGE_ALPHA_APP_ORIGINS`, then run `VITE_FORGE_RPC_URL=ws://127.0.0.1:9876 PORTLESS=0 corepack yarn start` and choose **Create → Create a channel**. Remote endpoints use `wss://`. The host runs the channel, and viewers continue to fetch posts from peers.

The creator's browser signs the channel's ownership record and stores its key in the local Bitsocial account. Reopen **Account → Create a channel** to find your channels and download an account backup. Keep the backup private. Clearing browser storage without a backup loses the key.

This worktree uses a locally packed build of `@bitsocial/bitsocial-react-hooks` (`0.6.2-local.0`). With this build, subscribing in a tab opened before channel creation preserves the ownership key. Reload any tabs still running the earlier build before using them.

This first integration supports hosts that accept Forge's account-key proof without an additional interactive verification step. Channel creation stays unavailable when no endpoint is configured.

### Publish a video

Choose **Create → Publish video** (on a phone, **Account → Publish video**), select one of your channels, and enter a title and a playable HTTPS video URL. You can add one mirror per line, in playback order. When the channel confirms the post, WeTube opens its watch page. Viewers can find the post on the channel's **Videos** tab.

To publish a local file, open the form on a loopback origin and choose **Video file**. WeTube pins the file on your Kubo node and fills the HTTPS video URL and the first `ipfs://` mirror. Review the title, add any other mirrors, then click **Publish video**. Keep the pin on a reachable node for viewers. Replacing a file or leaving the form after pinning keeps the completed pin on your node.

For example, start the local app with the following settings, substituting your own read-only HTTPS gateway:

```sh
VITE_LOCAL_KUBO_RPC_URL=http://127.0.0.1:5001/api/v0 \
VITE_IPFS_PUBLISH_GATEWAY=https://media.example.org \
VITE_FORGE_RPC_URL=ws://127.0.0.1:9876 \
PORTLESS=0 corepack yarn start
```

Open WeTube at `http://127.0.0.1:5180` and allow that exact origin in Kubo's API CORS configuration. Keep the Kubo RPC API on loopback. The publish gateway must serve `/ipfs/<CID>/<filename>` over HTTPS and reach the pinned file. Use a gateway reachable by your viewers.

`VITE_IPFS_VIDEO_GATEWAY` selects the gateway viewers use for IPFS mirrors and also supplies the publishing gateway when it is HTTPS and `VITE_IPFS_PUBLISH_GATEWAY` is unset. Both default to `https://ipfs.io` when neither is configured. For an isolated swarm, connect the client node to the Forge host's Kubo peer. You can use a loopback HTTP gateway for mirror playback and a separate local HTTPS gateway for the published link.

## Look and Feel

![WeTube website mockup in dark mode: header with the WeTube logo, topic chips and a grid of videos](design/logo/showcase/website-dark.png)

![WeTube on a phone: app icon on the home screen, the app's video feed, and the launch screen](design/logo/showcase/phones.png)

Concept mockups with placeholder videos and channels, showing the [WeTube logo](design/logo/) in use. App icons, the player watermark, a share card, sizes and colors are in the [logo showcase](design/logo/README.md#showcase).

## The Thesis

YouTube is a single company that hosts every video, ranks every video, monetizes every video, and can delete any channel at will. Creators build audiences of millions on infrastructure they do not control and can lose overnight.

WeTube splits YouTube into its parts and decentralizes each one:

| YouTube function | WeTube equivalent |
|---|---|
| Channel | A Bitsocial community, owned by a cryptographic key the creator holds |
| Channel hosting | The creator's own full node, or a non-custodial public RPC (e.g. Forge RPC) |
| Video hosting | A list of redundant embed sources per video (web embeds, IPFS, WebTorrent) |
| Comments, likes, dislikes | Bitsocial replies and votes, seeded by users peer-to-peer |
| View counts | View providers that viewers choose or turn off, with Forge running the default; providers may also report the embed hosts' own counters |
| Subscriber counts | Public follows from signed profiles, counted by switchable graph providers |
| Homepage / trending | Categories: community lists of channels, ranked by users' pubsub votes |
| Recommendation algorithm | Search and recommendation providers, separate from the node RPC, with a Forge-run default; users can switch them or turn them off |
| Monetization | Bitsocial Chain: tipping, revenue sharing; ads run by RPCs or by channel owners themselves |
| Terms of service, global bans | None. Each channel sets its own rules; no one can set rules for all channels |

The key insight: **Bitsocial does not need to host video files to make video censorship-resistant.** It only needs to host the *list of sources* for each video — and that list is text, which is exactly what the Bitsocial protocol already makes censorship-resistant. See [video-sources.md](video-sources.md).

## What Makes a Channel Unbannable

A WeTube channel is a Bitsocial community: addressed by a public key, hosted by the owner's node, and moderated only by the owner. There is no registrar, platform, or admin above the channel owner. The owner can:

- run their own full node for maximum censorship resistance, or use a public RPC like Forge RPC (non-custodial — they can exit to self-hosting at any time),
- post videos that no one else can take down,
- moderate comments under their own videos, under their own rules,
- monetize however they want — their channel is effectively their own site.

Viewers connect to channels purely peer-to-peer, exactly like 5chan users connect to boards. And because channels are ordinary Bitsocial communities, they are browsable from other Bitsocial clients too (Seedit, 5chan, the flagship app) — WeTube just renders them as a video experience.

## Documents

- [how-it-works.md](how-it-works.md) — architecture: channels as communities, nodes, RPCs, the posting model
- [video-sources.md](video-sources.md) — the embed source list: how videos stay up without Bitsocial hosting them
- [curation-and-discovery.md](curation-and-discovery.md) — categories as voted community lists, discovery without a global algorithm
- [views.md](views.md) — view counts through view providers that viewers choose
- [roadmap.md](roadmap.md) — what is built, what is next, and the decisions behind it
- [monetization.md](monetization.md) — tipping, revenue sharing, and ads via Bitsocial Chain and RPCs
- [open-questions.md](open-questions.md) — design decisions not yet made
- [design/logo](design/logo/README.md) — the WeTube logo: files, colors, construction, and mockups

## License

[GPL-3.0-or-later](LICENSE)

## Ecosystem Context

- Bitsocial protocol docs: https://bitsocial.net
- Pubsub voting (curation layer): `bitsocialnet/pubsub-voting`
- Bitsocial Chain (economic layer): `bitsocialnet/bitsocial-chain` and https://bitsocial.net/chain
- Sibling clients: 5chan (imageboard), Seedit (forum)

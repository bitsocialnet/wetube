<h1 align="center">
  <a href="#development">
    <picture>
      <source media="(prefers-reduced-motion: no-preference)" srcset="docs/readme/wetube.svg#play">
      <img src="docs/readme/wetube.svg" alt="WeTube" width="100%">
    </picture>
  </a>
</h1>

<p align="center"><em>Peer-to-peer video on Bitsocial. Creators hold the keys to their channels.</em></p>

<p align="center">
  <strong><a href="#development">Run locally</a></strong> ·
  <a href="how-it-works.md">How it works</a> ·
  <a href="video-sources.md">Video sources</a> ·
  <a href="roadmap.md">Roadmap</a>
</p>

**What happens when a video disappears?** Open *Sintel* on the Open Movies demo channel. Its first link is deliberately broken. When YouTube reports the video missing, WeTube tries the next source. The watch page, comments and likes stay put.

[![WeTube’s watch page for Sintel. The YouTube link failed, the player switched to the Internet Archive’s file and a button reads “archive.org · 4 sources”.](docs/readme/sintel.webp)](docs/readme/sources.webp)

<details>
<summary>See all four sources for <em>Sintel</em></summary>

In this example, choose **archive.org · 4 sources** under the title to switch hosts yourself. You can also open a source directly. A channel owner can replace a broken mirror without reposting the video.

![The Sources dialog shows the first YouTube link offline, the Internet Archive’s file playing, and mirrors on Blender’s PeerTube and YouTube online.](docs/readme/sources.webp)

</details>

## Browse the preview

The preview runs at [wetube.me](https://wetube.me). Each channel is a Bitsocial community. Pick **Open Movies** on the home page or type a community address into search. Choose **Filters** → **Mirrored (2+ sources)** to find videos with a backup.

![The WeTube home feed with the Open Movies channel selected: five Blender films, with a source count under each video.](docs/readme/feed.webp)

<sub>Screenshots show the preview client with the Open Movies demo channel. Film artwork by Blender Foundation and Blender Studio.</sub>

**Early preview.** Watch and subscribe without an account. To comment or like, sign up with an email and password, or continue without email and keep the account in your browser. With a node of your own you need neither. The same Bitsocial account works in Seedit and other Bitsocial apps. Email sign-up opens once [Forge RPC](https://bitsocialforge.com) is public. To start a channel, connect a Bitsocial node in the settings: then you can publish videos with their mirrors, change the mirrors later, and import what you already have from YouTube's export or PeerTube. Channels without a node, uploads, view counts and monetization are [planned](roadmap.md).

## Development

The static React client uses Vite, TypeScript, `@bitsocial/bitsocial-react-hooks` and pkc-js in the browser. See [AGENTS.md](AGENTS.md) for the development workflow.

Use [Node.js 22.24.0](.nvmrc) and Corepack.

```sh
corepack yarn install
corepack yarn start   # https://wetube.localhost through Portless; PORTLESS=0 serves http://localhost:5180
corepack yarn test
corepack yarn build   # static output in build/
```

[Home page channels](src/data/channels.ts) include Open Movies and Seedit’s `videos-posting.bso`.

### Video posts

The [current format](video-sources.md#the-post-format-now-and-in-the-bsip) uses an ordinary Bitsocial post. The `link` field holds the primary source. In `content`, put the description first, then list any mirrors on separate lines.

```text
What this video is about.

Mirrors:
https://vimeo.com/76979871
ipfs://bafy…/video.mp4
```

Authors can edit the mirror list in `content`. The original `link` stays fixed. WeTube supports YouTube, Invidious, Vimeo, Odysee, Bitchute and Streamable embeds, PeerTube videos, direct video files and `ipfs://` links through [public gateways](video-sources.md#source-types-and-availability).

## The Thesis

WeTube is the YouTube alternative in [Phase 5 of the Bitsocial master plan](https://bitsocial.net/#master-plan-phase-5). Today a single company can host videos, rank them, sell the ads and remove a creator’s channel. WeTube gives those jobs to different parties.

The table describes the full design. Several parts depend on earlier phases of the plan, including public RPCs, pubsub voting and Bitsocial Chain.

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
| Terms of service, global bans | None for the network. Each channel sets its own rules, and each copy of the app decides what it shows ([moderation.md](moderation.md)) |

**Bitsocial carries the [list of sources](video-sources.md).** Video hosts and peers serve the files. A video remains watchable as long as at least one working source is reachable.

## What Channel Owners Control

The channel owner controls the community’s key and sets its moderation rules. They can run their own node and list copies of a video on independent hosts. The design also calls for [non-custodial hosting](how-it-works.md#starting-a-channel) and [creator-run monetization](monetization.md).

Viewers connect to channels peer-to-peer. Because a channel is an ordinary Bitsocial community, you can open it in Seedit or 5chan too.

## Documents

- [how-it-works.md](how-it-works.md) — architecture: channels as communities, nodes, RPCs, the posting model
- [video-sources.md](video-sources.md) — the embed source list: how videos stay up without Bitsocial hosting them
- [curation-and-discovery.md](curation-and-discovery.md) — categories as voted community lists, discovery without a global algorithm
- [moderation.md](moderation.md) — what the default app shows, who is responsible for what, reports and the blocklist
- [views.md](views.md) — view counts through view providers that viewers choose
- [roadmap.md](roadmap.md) — what is built, what is next, and the decisions behind it
- [launch.md](launch.md) — what is missing before the first creators, before the public, and before an announcement
- [monetization.md](monetization.md) — tipping, revenue sharing, and ads via Bitsocial Chain and RPCs
- [open-questions.md](open-questions.md) — design decisions not yet made
- [design/logo](design/logo/README.md) — the WeTube logo: files, colors, construction and [concept mockups](design/logo/README.md#showcase)

## License

[GPL-3.0-or-later](LICENSE)

## Ecosystem Context

- Bitsocial protocol docs: https://bitsocial.net
- Pubsub voting (curation layer): `bitsocialnet/pubsub-voting`
- Bitsocial Chain (economic layer): `bitsocialnet/bitsocial-chain` and https://bitsocial.net/chain
- Sibling clients: 5chan (imageboard), Seedit (forum)

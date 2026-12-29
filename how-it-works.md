# How WeTube Works

WeTube is a Bitsocial client, like 5chan or Seedit. It does not introduce a new protocol. It applies the existing Bitsocial primitives — communities, peer-to-peer pubsub, challenges, votes, replies — to the shape of a video platform.

## Channels Are Communities

Every WeTube channel is a Bitsocial community:

- **Addressed by a public key**, not a domain name. No registrar or DNS provider can seize it. A channel can additionally register a human-readable `.bso` name (e.g. `alice.bso`) on Bitsocial Chain.
- **Hosted by the channel owner.** The owner runs a full node (a lightweight community node — Raspberry Pi class, not a blockchain node) or uses a public RPC.
- **Moderated by the channel owner alone.** The owner sets the challenge config for comments, deletes comments under their own videos, and answers to no global admin, because there isn't one.

Because channels are ordinary communities, they carry across clients. A WeTube channel can be opened in Seedit as a forum, or listed in another app's directory. The community is the network effect; WeTube is one lens on it.

## The Posting Model: Only the Owner Posts

This is the main difference from clients like 5chan, where anyone passing the challenge can post to a board. In a WeTube channel:

- **Only the channel owner can create posts.** A post is a video (see [video-sources.md](video-sources.md) for what a video post contains) or a feed post: text, an image or a link, shown in the channel's Posts tab ([video-sources.md](video-sources.md#videos-and-feed-posts)).
- **Anyone can comment** underneath a video, subject to the channel's anti-spam challenge, exactly like replying in any Bitsocial community.
- **Anyone can like or dislike** videos and comments using Bitsocial's native community votes — tallied by the owner's node and seeded with the post. (Pubsub voting is a separate system, used only to rank channels in categories.)

This maps 1:1 to YouTube's structure — channel uploads, viewer comments, likes and dislikes — using primitives the protocol already has. Enforcement is simply community configuration: the owner's node rejects top-level posts from anyone but the owner.

### The channel configuration

A WeTube channel uses the "reply-able profile" configuration of [BSIP-14](https://bsips.bitsocial.net/bsip-14) (author communities), with votes allowed so viewers can like and dislike:

```json
{
  "roles": { "<owner author address>": { "role": "owner" } },
  "features": { "requirePostLink": true },
  "settings": {
    "challenges": [
      {
        "name": "fail",
        "options": { "error": "Only the channel owner can post videos here. Anyone can comment and vote." },
        "publicOptions": ["error"],
        "exclude": [
          { "roles": ["owner"] },
          { "publicationType": { "reply": true, "vote": true, "commentEdit": true, "commentModeration": true, "communityEdit": true } }
        ]
      },
      {
        "name": "@bitsocial/spam-blocker-challenge",
        "options": { "serverUrl": "https://spamblocker.bitsocial.net/api/v1", "autoAcceptThreshold": "0.2", "autoRejectThreshold": "0.8" },
        "exclude": [{ "roles": ["owner"] }, { "publicationType": { "commentModeration": true, "communityEdit": true } }]
      }
    ]
  }
}
```

| Publisher and publication | `fail` challenge | Spam blocker | Result |
| --- | --- | --- | --- |
| owner, anything | excluded by role | excluded by role | accepted |
| anyone else, video post | fails | | rejected with the channel's message |
| anyone else, comment, vote or edit | excluded by publication type | applies | challenged like any community |

`requirePostLink` makes every post carry a link, so the owner can post videos, images and links but not text alone ([open-questions.md](open-questions.md#channel-posts-and-playlists)).

The Open Movies demo channel runs this configuration, and a fresh signer's video post was rejected while its comment got the spam-blocker challenge (2026-11-11). WeTube creates channels with it ([src/lib/new-channel.ts](src/lib/new-channel.ts)); on a node without the spam blocker, a sum to solve takes its place, which stops scripts but not people. Forge RPC will apply the same configuration to channels created from WeTube, the way it applies board defaults for 5chan.

## Starting a Channel

Watching, commenting and liking need no node, and watching needs no account. WeTube makes an account's key in the browser on the first visit. Before the first comment or like it asks for an email and a password: Forge RPC then keeps the key, encrypted with the password, so the same Bitsocial account opens on other devices and in other Bitsocial apps. **Continue without email** keeps the key in the browser only. Someone connected to their own node is not asked. The sign-up opens once Forge RPC is public.

A channel needs a node that stays online to accept comments and publish updates. There are three ways to get one:

1. **Your own node.** Run `bitsocial-cli` on a computer that stays on, enter its address in WeTube's settings, and create the channel from the Create page. You alone hold the channel's key.
2. **Someone else's node, with you as owner.** Whoever runs the node creates the channel and gives your account's address the `owner` role. You publish from the browser and connect to nothing, but they hold the channel's key until they give you a copy.
3. **A public RPC such as Forge RPC**, with the same account. Not available yet ([roadmap.md](roadmap.md#next)).

Two keys are involved. The **account's key** signs your videos and comments and makes you the owner; the settings page backs it up. Forge RPC cannot recover a forgotten password, so keep that backup with an email account too. The **channel's key** is the channel's address; whoever has it can move the channel to another node. Losing both loses the channel, and nobody can restore it.

## Connecting: Pure Peer-to-Peer, With an RPC Escape Hatch

Viewers connect to channels the same way 5chan users connect to boards:

1. The client resolves the channel address (public key or `.bso` name) to provider peers via HTTP routers.
2. It fetches the channel's metadata and latest posts from peers by content hash.
3. It subscribes to the channel's pubsub topics for live updates, and publishes comments and votes over pubsub.

No server sits between the viewer and the channel. For users who don't want to run peer-to-peer connections directly (mobile, low-power devices), **public RPCs like Forge RPC provide full node access in a non-custodial way**: the RPC does the peer-to-peer work, but the user keeps their keys and can exit to their own full node — or a competing RPC — at any time. Convenience is rented; ownership is not surrendered.

## Seeding: Users Keep Channels Alive

A video post, its embed source list, its likes and dislikes, and its comments are all Bitsocial content — text and metadata, addressed by hash. Users who load a channel can seed it back to the network, like BitTorrent. Even if the channel owner's node goes offline, the channel's existing content remains available as long as peers seed it. A video post doesn't get "taken down"; at worst it stops being updated.

## What the Owner Controls vs. What They Don't

| Owner controls | Owner does not control |
|---|---|
| What videos are posted | Whether users seed and re-share existing content |
| The embed source list of each video (updatable any time) | Votes already cast by users |
| Comment moderation and challenge config in their channel | Other channels, or any global rule |
| Their channel's monetization (see [monetization.md](monetization.md)) | Category rankings (decided by voting — see [curation-and-discovery.md](curation-and-discovery.md)) |

There are no global admins and no global rules. Each channel is like the owner's own site: they can do whatever they want with it — and nothing to anyone else's.

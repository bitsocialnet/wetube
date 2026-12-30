# Open Questions

Design decisions not yet made. These are the questions to answer before WeTube moves from vision to spec.

## Accounts and Channel Ownership

- **Decided 2026-12-29:** a Bitsocial account with email and password, through Forge RPC, is the default in every Bitsocial app, WeTube included, because most viewers want one account on all their devices. Watching and subscribing need no account. Commenting and liking ask for one, or for a display name to go on without email, and then the account stays in the browser. This replaces the decision of 2026-12-28, which asked nobody to sign up.
- What happens when a creator loses the account's key but the channel's host still has the channel's key? Can the host hand ownership to a new account, and what proof should it ask for? Whatever the answer, it is also how someone could take a channel over.
- Can a channel have a second owner or a recovery key from the start, so one lost file does not end it?
- When the team hosts a channel by hand, how does the creator receive the channel's key safely, and does the team delete its copy when they leave?
- An export from Google Takeout convinces us that someone controls a YouTube channel, but viewers cannot see that. Is a link from the YouTube channel back to WeTube enough for the reviewed list until verifiers exist?

## Moderation

What is decided is in [moderation.md](moderation.md). Remaining:

- **Unreviewed channels show a note, not a warning page.** A page to click through on every shared link would punish honest creators for the queue's length. Should it become one if abuse arrives by direct link?
- The blocklist ships inside the app, so it changes when the site is redeployed. Desktop and mobile apps need it fetched at runtime. From where, and can the viewer refuse it?
- Should other operators be able to subscribe to a shared blocklist, and who would sign it?
- Adult videos rely on the owner marking them. What happens to a channel that repeatedly does not?
- Comments are moderated only by the channel's owner. Should the app hide comments by people whom many listed channels banned?
- Age checks: some countries require more than a button for adult content. Drop adult videos from the default app instead?

## View Counts

**Decided 2026-12-28: not required before distributing the app.** They return at about 50 active channels.

**Decided 2026-11-11: view providers** that viewers can reorder, turn off or add to, like 5chan's stats providers, with Forge running the default. Providers may also report the embed hosts' own counters. The plan is in [views.md](views.md). Remaining:

- What counts as a view: a fixed watch time (about 30 seconds), a share of the video, or both?
- Which anti-inflation methods the default provider uses, and how it publishes them.
- Should a viewer be able to opt in to signed views, for providers that weight views by account age or reputation?

## Video Post Schema

**Decided: the video post schema should be standardized as a BSIP** (Application category), so all Bitsocial clients render video posts consistently instead of a raw link list. **Decided 2026-11-11:** until then, `link` is the primary source and a `Mirrors:` list in the editable `content` adds more; the BSIP will propose an author-editable `comment.sources` field, not `gallery` or `links` (reasons in [video-sources.md](video-sources.md#the-post-format-now-and-in-the-bsip)). Remaining details for the BSIP draft:
- What metadata does a video post carry — thumbnail (image link or IPFS CID?), duration, resolution/variants per source, subtitles/captions?
- Should the schema distinguish source *types* (web embed, IPFS, WebTorrent) so clients can order fallbacks intelligently, or is a flat ordered list enough?

## Source Health and Trust

- **Decided 2026-12-28:** an import pairs videos by title and the creator confirms the list. No content check.
- Do clients verify that different sources contain the *same* video (e.g. a content hash the embeds should match), or is the owner trusted since it's their channel?
- **Decided 2026-12-29:** viewers report nothing. The owner's own browser checks their channel's sources when they visit it, against the host's oEmbed or API, or by opening the file. Remaining: an owner who doesn't visit hears nothing, and Odysee and other hosts that can't be asked stay unchecked.
- Can viewers propose mirror sources for a video (owner-approved), so the community helps keep videos alive?

## Likes, Dislikes, and Rankings

**Decided: likes/dislikes are plain Bitsocial community votes** (owner's node tallies, seeded with the post). Pubsub voting is reserved for ranking channels in categories. Remaining:

- **For now, 2026-12-28:** likes and dislikes are both shown, as buttons with counts, and publish as public votes signed by the account. YouTube's own like counts are never shown in their place: its developer terms forbid mixing the two.
- Accounts are free, so likes can be farmed. They only reorder the videos of reviewed channels today. At what size does a pass like 5chan's become worth the friction?
- What sybil resistance applies to video votes, given channels choose their own challenge configs?

## Subscriptions and Feeds

- **Confirmed 2026-11-11:** a subscription is a channel address in the account's `subscriptions` list (`useSubscribe` in bitsocial-react-hooks), kept by the browser's Bitsocial account; subscribing publishes nothing, so it works before sign-in.
- A choice of notifications per channel (the bell next to Subscribed) was removed until it does something. It belongs in the account next to `subscriptions`, which is a bitsocial-react-hooks change.
- What does the default "subscriptions feed" aggregation look like purely peer-to-peer, and at what channel count does it need an RPC or indexer to stay fast?
- Notifications for new uploads: pubsub subscription per channel, polling, RPC push?

## Channel Posts and Playlists

**Decided 2026-11-11, for now:** a channel post with a playable source is a video and any other post is a feed post, shown in the Posts tab ([video-sources.md](video-sources.md#videos-and-feed-posts)). Remaining:

- Should the video post BSIP mark videos explicitly, so that a post is a video when it carries `comment.sources`, and a feed post can share a video link without becoming one? Existing posts with only a playable `link` would need to stay videos.
- **Dates of imported videos.** The protocol refuses old timestamps, so an imported video is dated today and its real date goes into the description. The BSIP could carry an original date for clients to show and sort by. Until then a channel with years of videos looks like it posted them all in an hour.
- Titles cannot be edited after publishing, only the description and mirrors. Is that acceptable to creators, who change titles all the time on YouTube, or a pkc-js request?
- The WeTube channel configuration sets `requirePostLink`, which rejects text-only posts. Drop it so owners can post text, as on YouTube, or keep it and allow only image and link posts?
- Channel playlists: a post that lists video CIDs (a third kind of post), metadata the owner edits on the community, or something else? Channels have no Playlists tab until this is decided.
- Subscriber counts: Bitsocial has no count of a channel's subscribers, since subscribing is local and publishes nothing, so no index can count them. **Direction 2026-11-18, following [bitsocial-graph's decision](https://github.com/bitsocialnet/bitsocial-graph/blob/master/DECISION.md):** not Bitsocial Chain and not reports to a provider. Once the profile and follow BSIP exists, a subscription becomes a public follow in the viewer's signed, expiring profile state, and the subscriber count is the channel's follower count from a graph provider (Forge running the default) that names its ruleset, time and coverage. Unsubscribing drops the follow from the newest list and expired profiles stop counting, so dead accounts fall off by themselves; an unsigned "subscribed" report could never be reliably taken back. Private subscriptions stay local and uncounted. Paid members are a separate count that anyone can read from Bitsocial Chain once memberships exist. Until then the channel page shows no count. Remaining: whether a provider may meanwhile return the subscriber count of a channel's YouTube or PeerTube mirror, labeled by host as [views.md](views.md#counts-from-the-embed-hosts) does for views, taking the mirror from the channel's verified claim ([proposed](curation-and-discovery.md#channel-identity-and-impersonation)); and which identifier a follow of a channel targets, which waits on bitsocial-graph's stable profile id.
- Video counts: the channel page counts videos only when the community's preloaded page holds every post. Larger channels need a count from the index, or a per-kind count in community stats once videos are marked explicitly.

## Discovery Beyond Categories

**Decided 2026-12-28: until there are about 50 channels, the reviewed list is a file edited by hand,** and voting waits ([curation-and-discovery.md](curation-and-discovery.md#today-one-reviewed-list)).

**Decided 2026-11-11: categories are community lists (BSIP-15) for reviewed membership, fetched at runtime, with channels ranked live by pubsub voting (BSIP-18); WeTube uses no BSIP-19 directories.** See [curation-and-discovery.md](curation-and-discovery.md#categories-community-lists-ranked-by-users).

**Decided: search and recommendations come from switchable providers, separate from the node RPC** (bitsocial-algorithms' decision), with a Forge-run WeTube index as the default; viewers can switch or turn them off — see [curation-and-discovery.md](curation-and-discovery.md#search-related-videos-and-feeds-come-from-providers). Remaining:

- Naming and public face of the index: a WeTube Archive site like 5archive, or an API only?
- Which signals the default algorithm uses, given that view counts and watch time come from opt-in providers.

## Monetization Details

- Memberships/subscriptions on Bitsocial Chain: gated content (members-only videos via token-gated challenge?), badges, recurring payments?
- Superchat-style paid comments during premieres/live?
- Standard revenue-sharing splits between creator ↔ client ↔ RPC when an RPC-served view generates ad revenue — protocol convention or pure bilateral deals?
- Privacy: tipping links wallet history to social identity; Bitsocial Chain's design notes call for room for privacy systems (stealth addresses, shielded pools). What does WeTube default to?

## Live Streaming

- Undecided, but the lean is: **live streams would be embedded the same way as videos, if possible** — a "live" post whose source list points at live embeds (owner's own RTMP/HLS endpoints, third-party live hosts, WebRTC/peer-to-peer experiments), then flips to VOD mirror sources after the stream ends. Whether that's feasible in v1, and whether live chat maps onto community comments over pubsub, needs investigation.

## Naming and Branding

- Channel identity: encourage `.bso` names (`alice.bso`) as the canonical channel handle from day one?
- Verification/impersonation: **Proposed 2026-11-18:** `.bso` ownership is not enough. Channels prove outside identities (YouTube, domains, X) by cross-linking, verifier providers check the proofs, and visibility and the tip button follow verification ([curation-and-discovery.md](curation-and-discovery.md#channel-identity-and-impersonation)). Remaining:
  - The exact format of the claim statement in a YouTube description or a DNS record, so that a link to someone else's channel can never read as a claim, and whether it is signed. Which outside identities does the default verifier support first?
  - How verifiers publish their results (a BSIP, so every Bitsocial client shows the same checks?), how often they recheck, since a creator can remove the statement later, and how old a stored result can be and still show, dated, when no verifier answers.
  - How a verifier tells an outside account that was terminated, which keeps its dated confirmation, apart from one whose owner removed the statement, on each outside service.
  - Hijacked outside accounts: an attacker who takes over a creator's YouTube account can replace the creator's statement with one claiming their own channel, and keeps that confirmation if YouTube then terminates the account. Should a confirmation outlive its account only after it has held for some time, or can the creator contest it with an older one?
  - How the client marks an unverified channel whose name or avatar copies a verified one, and whether default search and feeds leave such copies out instead of only ranking them lower.
  - **Decided 2026-12-28:** imports run in the creator's browser from their own export and copy no files. Remaining: how a channel keeps up with new YouTube uploads. A feed of the creator's own channel would need a server, and YouTube's terms limit what it may keep.
  - Whether providers detect reuploads by their content, which overlaps with the content-hash question in [Source Health and Trust](#source-health-and-trust).

## Upstream Questions

Found while building the interactions; they belong in other repositories.

- **bitsocial-react-hooks:** `useReplies({ flat: true })` under a comment seems to add all of the account's deeper replies in the same post to every thread, so WeTube loads nested replies instead. Needs a reproduction, then an issue.
- **bitsocial-react-hooks:** the publishing hooks send the options of the render they came from, and the edit and moderation hooks have no way to abandon a publication. WeTube wraps them in `src/hooks/use-rendered-action.ts`. A direct `publish(options)` would remove the wrapper from every client.
- **pkc-js:** an empty `content` in a comment edit is ignored, so clearing a description writes a bare `Mirrors:` line.
- **pkc-js:** a channel's node merges an edit sent by an owner on another node into the stored settings, so an owner without the node cannot remove a picture or banner link: WeTube says the change was saved, and the old one stays. Neither leaving a field out nor an empty link works; `null` may need to mean "remove". Seen on 0.0.198, 2026-12-31.

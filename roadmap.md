# Roadmap

What is built, what is next, and where each decision is written down. Update this file in the same change that finishes or reshapes an item. What stands before the first users and before an announcement is in [launch.md](launch.md).

## Built

- [x] Web client: home grid, channel pages at `/@<address>`, watch page with comments, likes and more videos from the channel (2026-11-10).
- [x] Multiple sources per video: `link` plus a `Mirrors:` list in `content`, parsed in `src/lib/video-sources.ts` ([video-sources.md](video-sources.md)).
- [x] Real fallback: a file falls through on its load error; YouTube, Vimeo and PeerTube sources are checked against the host's oEmbed or API and skipped when gone, with a notice naming the host that failed (2026-11-11).
- [x] Open Movies demo channel: the Blender open movies with mirrors on YouTube, Vimeo, Blender's PeerTube, the Internet Archive and IPFS. Its Sintel post's main link is a YouTube video that does not exist, recreating Sintel's 2014 takedown, and the owner reordered its mirrors with an edit after posting. Only the owner can post ([how-it-works.md](how-it-works.md#the-channel-configuration)).
- [x] YouTube-style shell: compact sidebar, on phones a bar at the bottom of the screen, Filters (upload date, source, mirrored, sort) and chips on the home page, search, account menu with theme, language, bug reporting, source and version. The sidebar also opens the bug report form. Only what works is shown: a section, tab or button appears once it does something (2026-12-28).
- [x] IBM Plex Sans, the typeface of the mockups, served by the app itself, and tabs named after the video or channel (2026-12-28).
- [x] Shared agent workflow of the Bitsocial clients (`AGENTS.md`, skills, playbooks, `agent:verify`).
- [x] Watch page laid out like YouTube's: channel row with Subscribe, Share (copies the link) and Watch later, a description with the like count that expands to the video's sources and when the owner last changed them, and a related column with "All" and "From <channel>" chips (2026-11-11). A button that names the host the video plays from opens a dialog that lists each source as playing, online, offline or not checked, and switches between them (2026-11-15).
- [x] Header and sidebar like YouTube's: no sidebar on the watch page (the menu button opens it as a drawer), Watch later (kept in the browser), comment sort (top, newest) and a footer in the full sidebar (2026-11-11). The notification bell, fed by `useNotifications()`, appears once the account has written something (2026-12-28).
- [x] Channel page laid out like YouTube's: the channel's banner if it has one, avatar, name, address, the video count when it is known, a one-line description that opens an About dialog, Subscribe (unsubscribing asks first), and Home, Videos and Posts tabs with an in-channel search. Posts are the channel's non-video posts and open on a page of their own with comments. Subscribing saves to the browser's Bitsocial account (2026-11-11).
- [x] Interface in 35 languages, the same set as 5chan and Seedit: i18next with English bundled and the other locales in `public/translations/`, the browser's language by default and a Language menu in the account menu; relative times and counts use the browser's `Intl` data, and Arabic, Persian, Hebrew and Urdu get a right-to-left layout. Translations go through the `translate` skill (2026-11-11).
- [x] Subscriptions shows the active browser account’s channels and their newest videos, with a button to load new arrivals. Feeds offer a retry when peers fail permanently and indicate unavailable sorts.
- [x] Cards show the number of distinct playback sources, or the host when there is only one, and let viewers save or remove a video from Watch later. Unavailable entries can also be removed.
- [x] Playback that starts by itself and keeps going (2026-12-28): a video starts when its page opens (a setting turns that off), a YouTube source that reports an error is skipped at once instead of only when its oEmbed answers 404, a file that stalls is replaced by the next source at the same second, `ipfs://` sources try three gateways that serve video and the viewer's own first, and a video resumes where it was left. Home keeps its order between visits.
- [x] Comments, replies, likes and dislikes, with the channel's spam check in a dialog (text, image or web page). Edit and delete your own; hide a person (2026-12-28).
- [x] Channels from the app, on a node the viewer connects in the settings: create one with the [WeTube configuration](how-it-works.md#the-channel-configuration), publish a video with its mirrors, change mirrors and description later, delete, customize name, description, picture, banner and adult mark, pin and remove comments, ban (2026-12-28). An account that owns a channel hosted elsewhere publishes to it without a node.
- [x] Import from the creator's own Google Takeout (`videos.csv`) and from a PeerTube channel, matched by title so one becomes the other's mirror ([video-sources.md](video-sources.md#importing-a-channel)). The browser does all of it; no file is copied (2026-12-28).
- [x] History, Liked videos and Settings: account name, backup and restore, autoplay, IPFS gateway, history, adult videos, hidden people and channels, own node (2026-12-28). History and Watch later stay in the browser.
- [x] Moderation in the default app: a reviewed channel list for home, search and related videos, a note on unreviewed channels, an adult gate, a public blocklist, and a Report window ([moderation.md](moderation.md)) (2026-12-28).
- [x] Related videos ranked in the browser by shared title words and channel, with the reason on each match (2026-12-28).

## Next

In order. The first two need people more than code.

- [ ] **Five-creator pilot**, imported by hand ([launch.md](launch.md#before-the-first-five-creators)).
- [ ] **Reports and legal setup** ([launch.md](launch.md#legal-and-moderation)).
- [ ] **Channels without a node**, through Forge RPC once it is public. Signing up with email is in the app and waits for the same thing. The Create page already asks how to host the channel; this becomes its first choice. What WeTube needs from it is in [launch.md](launch.md#accounts-and-hosting-without-a-node). An older design is on the `codex/feature/host-on-forge` branch: its account linking predates the shared account client, so start from that instead of finishing the branch.
- [x] **Channel key backup.** The owner of a channel on their own node downloads its file, which holds the posts, settings and private key, from the channel page. Restoring it means moving that file into another node's `communities` folder; the app explains the steps (2026-12-29).
- [ ] **Video post BSIP.** Standardize sources, thumbnail, duration, captions and the original publishing date, proposing an author-editable `comment.sources` ([video-sources.md](video-sources.md#the-post-format-now-and-in-the-bsip)). Then a pkc-js issue for the field; the pkc-js maintainers decide.
- [x] **PeerTube playback.** PeerTube videos play in WeTube's own player, from the stream and files their server's API lists. The embed remains for live streams and as a last resort ([video-sources.md](video-sources.md#source-types-and-availability)) (2026-12-30).
- [x] **Source health for creators.** An owner's channel page lists the videos with a dead source or only one, with a button to add mirrors. The owner's browser checks the newest 100 on each visit, and older ones when asked. Odysee and other hosts that can't be asked are never reported (2026-12-29).
- [ ] **Bug reports with context** ([#16](https://github.com/bitsocialnet/wetube/issues/16)): the source that failed and why, in a playback report.
- [ ] **IPFS playback.** `ipfs://` sources go through public gateways, which refuse video at will and cannot find content that a Bitsocial node provides only to Bitsocial's HTTP routers. Fetch them in the browser through pkc-js's libp2p node, or through a gateway that uses those routers.
- [ ] **Seeding.** Add WeTube channels to the Bitsocial seeder's list so their posts stay available when the owner's node is offline.
- [ ] **Text posts.** A new channel requires a link on every post, so owners cannot post text ([open-questions.md](open-questions.md#channel-posts-and-playlists)).

## When there are about 50 active channels

Each of these needs many channels to be useful, and most need a service someone runs.

- [ ] **Categories.** One community list (BSIP-15) per category for membership, fetched at runtime from `bitsocialnet/lists` so updates need no release; channels ranked live by pubsub voting (BSIP-18); votes for unlisted channels count as nominations ([curation-and-discovery.md](curation-and-discovery.md#categories-community-lists-ranked-by-users)). The chips become categories. Until then the list is edited by hand.
- [ ] **View counts.** View providers as planned in [views.md](views.md). No longer required before distribution (decided 2026-12-28).
- [ ] **WeTube index (Forge).** A bitsocial-indexer instance, like 5archive and Seedit Archive, crawling the listed channels: search across channels, related-video candidates, view counts, and server-rendered video pages for search engines. Not part of Forge RPC ([curation-and-discovery.md](curation-and-discovery.md#search-related-videos-and-feeds-come-from-providers)).
- [ ] **Provider settings.** Hosting, search, recommendation and view providers as separate lists with on/off and custom entries. A list appears in the settings when its first provider works, not before. Video hosting comes first.
- [ ] **Channel page gaps.** A Playlists tab, subscriber counts (follower counts from graph providers once follows exist), and video counts for channels larger than one page.
- [ ] **Durations** on cards and the duration filter, once video posts carry a duration.

## Later

- [ ] Subscriptions, history and Watch later that follow the account across devices, with a Bitsocial profile ([BSIP-14](https://bsips.bitsocial.net/bsip-14)).
- [ ] Notifications of new videos, per channel, which belong in the account next to its subscriptions (a bitsocial-react-hooks change).
- [ ] A second recommendation provider and a local algorithm, to test switching ([bitsocial-algorithms](https://github.com/bitsocialnet/bitsocial-algorithms)).
- [ ] Monetization on Bitsocial Chain: tips, revenue sharing, memberships ([monetization.md](monetization.md)).
- [ ] Live streams as posts whose sources point at live embeds ([open-questions.md](open-questions.md#live-streaming)).
- [ ] Mobile apps.

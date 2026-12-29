# Launch

What stands between the app in this repository and its first users, and between those and a Hacker News post. Written 2026-12-28. Update it when something here is done, and delete it when nothing is left.

## The bet

**A channel you can't lose.** YouTube can drop a video or a whole channel. On WeTube the channel belongs to a key, each video lists every place it is hosted, and the page, comments and subscribers stay when one place disappears.

Say it that way. "Nobody can delete your videos" is not true: each host can delete its own copy, and a video with one source is as fragile as that source.

WeTube starts as the backup a creator owns, not as the place they move to. The first niche is **Linux, self-hosting and repair**:

- the creators already believe the argument, several have lost videos or strikes over it, and many already mirror to PeerTube or Odysee, so their second source exists;
- the viewers run ad blockers, know what a key is, and forgive a preview;
- freely licensed material fills the gaps: conference talks, and films and tutorials from open-source projects;
- a new video on a familiar channel every few days is a reason to come back. Open Movies is a demo of the player, and nobody returns for it.

What to expect: for creators who publish on both, YouTube brings 120 to 145 times the views of PeerTube. WeTube will not bring them an audience for a long time. The offer is insurance that costs ten minutes.

## Works today

Checked on 2026-12-28 in Chrome with two accounts; playback, dialogs and pages also in Firefox and WebKit.

- Watching without an account, on desktop and phone.
- Moving on from a dead source. Six real YouTube links that no longer embed moved to the mirror in under half a second, and the mirror was playing 1.1 to 3.4 seconds after the page opened.
- Creating a channel on a node you run, publishing, editing mirrors and description, deleting.
- Comments, replies, likes, pinning, removing, banning and notifications, between two accounts on a private test node.
- Importing: 494 videos of a PeerTube channel listed in about three seconds, matched by title with a YouTube export, and a few of them published. Leaving the page stops the import, and starting again skips what the channel has. The YouTube export was a sample file in Google's format, not a real one.
- The deployed site, in Chromium: home, playback, moving on from a dead source, and creating a channel and publishing a video on a node on the same computer. The node address must include the key the node prints when it starts (`ws://localhost:9138/<auth-key>`), and Chrome asks for access to the local network.
- Accounts, backup and restore, switching between accounts, history, watch later, liked videos, hidden people and channels, adult gate, reports.

**Not checked:**

- a comment or like from a browser straight to a channel on the public network, which publishes for real. Everything until then is the same code 5chan and Seedit use;
- publishing to a channel hosted on someone else's node, which the pilot depends on;
- a node on the same computer from the deployed site in other browsers. WebKit, Safari's engine, refused `ws://localhost`, so Safari probably needs a `wss://` address. Firefox did not answer in an unattended test, where nobody could accept a permission prompt;
- the spam blocker's window inside WeTube;
- a real Google Takeout file. One from a non-English account is refused with an explanation, since its column names differ;
- a real phone. Phone sizes were checked in a desktop browser.

## Before the first five creators

A pilot run by hand. It needs no new service.

1. [x] **Decide the domain.** Decided 2026-12-29: [wetube.me](https://wetube.me), bought at Cloudflare and served by Vercel; `www` redirects to it. Accounts and history are kept per address, so share only this one: [wetube-sooty.vercel.app](https://wetube-sooty.vercel.app), the address of the first deploy, still works but keeps its own. Any other address needs adding to Forge Images' bot check and to [bug-report-images.ts](src/lib/bug-report-images.ts), or bug reports there cannot upload screenshots.
2. [ ] **Decide whether the team hosts channels by hand.** The Create page offers it, with a link to the Telegram group. If the answer is no, remove that half of [hosting-choices.tsx](src/views/create/hosting-choices.tsx). If it is yes, someone creates the channel on the team's node with the creator's address as `owner`, using [the channel configuration](how-it-works.md#the-channel-configuration), and must agree on how the creator gets a copy of the channel's key.
3. [ ] **Run the unchecked items above,** starting with one comment on the demo channel.
4. [ ] **Replace the demo's fake takedown.** Sintel's first link is an invented YouTube address. Upload the film to a YouTube channel the team controls, publish it, then remove it, and post Sintel again. A post's link cannot change, so this needs the demo channel's key.
5. [ ] **Confirm the report addresses** in [operator.ts](src/data/operator.ts) exist and someone reads them.
6. [ ] **Find five creators** in the niche. Import their channels with them, from their own export. Never create a channel for someone who did not ask.

Done when five creators have channels with a mirror on most videos, and at least three published again without being reminded.

## Before the public arrives

### Accounts and hosting without a node

Email sign-up and channels without a node come from Forge RPC, which is not public yet. The sign-up is in the app, with the same flow and the same account as Seedit and Bitsocial Forum; until Forge RPC opens it fails, and viewers without a node of their own have to choose **Continue without email** before they comment or like. WeTube needs from Forge RPC:

- [ ] `wetube.me` on the sign-up form's bot check: in the Turnstile widget and in `FORGE_TURNSTILE_HOSTNAMES`;
- [ ] channels created with WeTube's configuration, at a key of their own rather than the account's;
- [ ] a way to download the channel's key, offered right after creating it;
- [ ] channels that are not stopped after 30 idle days: a backup is idle by design;
- [x] the sign-up code as a shared package: [`@bitsocial/account-client`](https://github.com/bitsocialnet/account-client).

### Legal and moderation

Research, not legal advice. Someone qualified has to confirm it for the company that operates the site.

- [ ] A registered DMCA agent and a policy for repeat infringers.
- [ ] A report form that works without an email program, and a 48-hour process for intimate images.
- [ ] A written procedure for child abuse material, and the account it is reported through.
- [ ] Terms of use, a privacy policy, and the contact points EU law asks for.
- [ ] Two people who read reports, so appeals reach someone else.
- [ ] A lawyer's answer to four questions:
  1. YouTube's developer terms forbid a client that substitutes for YouTube without adding significant value of its own. Do mirrors, ownership and comments count?
  2. Does playing the next mirror after a takedown make the app liable for the mirror?
  3. Does the site need a representative in the EU and the UK?
  4. Is whoever hosts a channel's node a hosting provider for its text and links?

### Content

- [ ] 20 channels in the niche on the home page, most with mirrors, and something new every day.
- [ ] Seedit's general video community off the home page, or in a tab of its own. It is there because the page would be empty without it.

## Before Hacker News

A Show HN post is worth one try. On top of everything above:

- [ ] Someone can go from the front page to a published video without installing anything.
- [ ] Creators outside the team are using it and one of them is willing to say so in the thread.
- [ ] Measured with real visitors: how often a video plays, and how long it takes.
- [ ] Every question below has an answer that survives a follow-up.
- [ ] The day is covered: people to answer, and someone to handle reports.

### The questions to expect

| Question | Answer today |
|---|---|
| Isn't this YouTube embeds with extra steps? | A video plays from the first place that works. Convincing only once most videos have a mirror that is not YouTube |
| What if YouTube blocks your embeds? | Videos with mirrors keep playing. The rest do not |
| How do you handle abuse material and piracy? | The home page is reviewed, blocklist and reports exist ([moderation.md](moderation.md)). **The people and the legal setup do not yet** |
| How is it different from PeerTube? | A PeerTube admin can delete your channel. Here no server owns it, and PeerTube works as a mirror |
| Who pays for the video? | The creator, or whoever hosts it. 300 videos of 15 minutes in 1080p are about 280 GB, near $5 a month at Cloudflare R2 prices |
| Why would a creator come without money or viewers? | As insurance. Do not claim more |
| What if I lose my key? | Restore the backup: the app asks owners who run their own node to download one, and it runs on any node. Without a backup, or a host that has a copy, the channel is lost. **Recovery does not exist** |
| You run the default list, the default host and the domain. Is that decentralized? | Channels, comments and votes do not depend on us, and anyone can run the app or a node. **Until someone else does, it is a promise** |
| If anyone can continue without email, what about spam? | Each channel chooses its check. Accounts are free, so likes can be farmed. They can only reorder videos of reviewed channels |
| Where are the view counts? | Nobody can count peer-to-peer views honestly without a server. [The plan](views.md) is optional counters you choose |

## Can wait

View counts (once about 50 channels are active), recommendations beyond related videos, search across all channels, categories by vote, playlists, uploads, transcoding, captions, tips, memberships, live, and mobile apps. Each is in [roadmap.md](roadmap.md) with its reasons.

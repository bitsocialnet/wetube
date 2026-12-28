# View Counts

**Decided 2026-12-28: view counts are not required before distributing the app.** With few viewers they would read "3 views" under every video, which argues against staying, and an honest counter is a service someone has to run. They return when about 50 channels are active. Until then cards show how many places a video plays from.

Views are one of the numbers people judge a video by, so WeTube will need them as it grows. They are also the one YouTube primitive with no peer-to-peer equivalent: a view is passive, nobody signs it, and a counter needs someone to keep it. This document is the plan.

## View Providers

WeTube counts views the way 5chan loads its home page stats and uploads media: through **providers**, services listed in a setting that viewers can reorder, turn off, or add to. Any operator can run one. The client ships with a default list, and no single counter is forced on anyone.

| | Stats providers (5chan) | View providers (WeTube) |
|---|---|---|
| What they serve | Popular threads and board stats | View counts per video |
| Default | `stats.bitsocial.net` | A Forge-run provider |
| Without any | The client loads boards over P2P | No view counts; everything else works |

### Counting

- After real playback, about 30 seconds or half of a short video, the client reports the video's post CID to each enabled provider.
- The report carries no account signature by default, so a view does not tie a viewer's watch history to their Bitsocial identity.
- Viewers can turn reporting off and still see counts.

### Filtering fake views

Each provider decides what counts, with per-IP limits, bot heuristics and its own anti-abuse methods. The number it returns is its estimate, as YouTube's is YouTube's own filtered estimate. Providers compete on how trustworthy their numbers are.

### Showing counts

- A batch endpoint returns counts for many CIDs at once, enough for a grid of videos.
- The client shows the first enabled provider's number and names the provider (for example in a tooltip).
- It never adds providers' counts together: one view reported to two providers would count twice.

### Counts from the embed hosts

A video's sources live on hosts that count views themselves. A provider can fetch those counters (YouTube's view count, PeerTube's `views`) and return them separately, so a card can read "1.2K on WeTube · 48K on YouTube". That is honest about where each number comes from and useful to creators who mirror their videos.

### Privacy

A provider learns which videos an IP address watches. Providers should keep totals only, never per-viewer logs, and say so. The setting lets viewers choose a provider they trust or none.

## Who Runs Providers

Bitsocial Forge runs the default provider as part of its WeTube index, which also serves search and related videos ([curation-and-discovery.md](curation-and-discovery.md#search-related-videos-and-feeds-come-from-providers)). Paid creator analytics built on it (watch time, retention, audience by country, all aggregated) are a Forge product. The provider API should become a BSIP so that other operators can run compatible providers and clients can list them.

## Why Not Bitsocial Chain

Counting views on Bitsocial Chain would make the counter tamper-evident, not honest. The hard part of a view count is deciding which reports are real, and a chain does not help with that:

- Keys and addresses are free, so a fake view intent costs only its fee. Gas becomes the price of inflating a count, not a filter.
- Every node derives the same state, so the filtering rules would become consensus, and the signals that catch fake views (IP addresses, timing, playback behavior) are invisible to a chain.
- Intents are public and permanent, so the chain would hold every viewer's watch history. Bitsocial Chain's design names reconstructing a user's social graph and finances from the economic layer as the threat to avoid, and keeps the chain to small economic state, never social content.
- A view is the most frequent and least valuable event in the app. It must not need a wallet, a fee or a confirmation.

Views meet the chain through money. If ads or revenue sharing ever pay per view, whoever served the impression counts it and the chain settles the split; a provider can post a hash of each period's totals so a disputed payout can be checked against them.

## Until Then

WeTube hides view counts until a provider supplies them. Cards show the number of distinct playback sources listed for each video and when it was posted.

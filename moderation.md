# Moderation

No one can delete a WeTube channel for everyone. That does not mean every copy of the app has to show it. This document says what the default app shows, who is responsible for what, and what happens to a report.

## What the default app shows

| Where | What appears |
|---|---|
| Home, search, related videos | Videos from [reviewed channels](src/data/channels.ts) only |
| Subscriptions | Whatever the viewer subscribed to |
| A channel or video opened by its address | Shown, with the note "Nobody has reviewed this channel for WeTube" when it is not on the list |
| Videos marked as adult, and all videos of a channel marked as adult | Left out of every list, except on the pages of an adult channel the viewer chose to open. History and Watch later show a line with a remove button in their place. Opening one asks first. WeTube waits up to five seconds for the mark of a channel nobody has reviewed. After that, or when the channel cannot be loaded, its videos count as unmarked until the mark arrives. A reviewed channel's videos never wait. A setting shows them everywhere. A channel's mark is the protocol's `features.safeForWork: false`, the one Seedit reads too |
| Channels and videos on the [blocklist](src/data/blocklist.ts) | Not shown, not even by address. The page gives the reason |

An unreviewed channel is not a bad channel. Most channels are unreviewed because nobody has asked.

## Who is responsible for what

| Who | Can do | Cannot do |
|---|---|---|
| **Channel owner** | Decides what the channel publishes, marks single videos or the whole channel as adult, removes comments, bans people, sets the spam check | Remove anything from another channel |
| **Node operator** (whoever hosts the channel) | Stop hosting the channel | Post as the owner without the owner's key |
| **Video host** (YouTube, PeerTube, the Internet Archive…) | Delete the video file. Only the host can | Delete the page, the comments or the subscribers |
| **App operator** (whoever runs a copy of WeTube) | Decides the reviewed list, the blocklist and the defaults of that copy | Delete a channel, or decide for another copy |
| **Viewer** | Hides channels, people and videos, and subscribes to unreviewed channels | |

WeTube stores no video. The Report button under every video therefore offers three things: tell the people who run this app, tell the site that hosts the file, or hide it for yourself.

## Getting a channel listed

Open a [listing request](https://github.com/bitsocialnet/wetube/issues/new?template=list-a-channel.yml). A person checks that:

1. the channel's owner made the videos or may share them;
2. the owner is who the channel says it is. A public page of theirs that links to the channel settles it;
3. adult videos are marked;
4. nothing on the channel would belong on the blocklist;
5. the videos play, and ideally have at least one mirror.

Views, quality, politics and competition with Bitsocial are not reasons to refuse. A channel that stops meeting the list leaves the list, and its page keeps working.

While there are fewer than about 50 channels, the list is a file edited by hand. After that it becomes [community lists ranked by votes](curation-and-discovery.md#categories-community-lists-ranked-by-users), and a person still decides who is in.

## The blocklist

Five reasons, and no others:

| Reason | Meaning |
|---|---|
| `illegal` | Content that is illegal to publish, sexual abuse of children first of all |
| `copyright` | A valid takedown notice, not successfully countered |
| `privacy` | Intimate images shared without consent, or private details published to harm someone |
| `malware` | Links that attack the viewer |
| `spam` | Channels made to flood the network or to pose as someone else |

An entry holds the channel's address or the video's CID, the reason and the date. A channel with a name needs two entries, one for the name and one for the public key. A video's CID can be written in several ways, and one entry blocks them all. An owner can still post the same video again, which makes a new CID, so block the channel when that happens. The file is public, so anyone can see what this copy hides and object. Entries for abuse material hold only the identifier and `illegal`, never a description or a link.

**Appeals:** write to the address in the Report window. Someone other than the person who added the entry should answer.

## What the operator does with a report

These are the targets for the people who run the default copy. They need [names and tools](launch.md#legal-and-moderation) before the public arrives.

| Report | Target | Steps |
|---|---|---|
| Sexual abuse of children | As soon as it is read | Block it. Do not download, copy or forward it. Report it to the authorities the law requires, and to the host |
| Intimate images without consent | 48 hours | Block the video and known copies, tell the reporter, point them to the host |
| Copyright | 2 working days | Check that the notice is complete, block, tell the channel, accept a counter-notice |
| Anything else | A week | Decide against the five reasons above and answer |

A blocklist change is a code change, so it reaches viewers when the site is redeployed and they load it again. Installed copies would keep an old list. That is acceptable for a website and has to be solved before there are desktop or mobile apps ([open-questions.md](open-questions.md#moderation)).

## Running your own copy

Change three files: [operator.ts](src/data/operator.ts) (where reports go), [channels.ts](src/data/channels.ts) (what the home page shows) and [blocklist.ts](src/data/blocklist.ts). You are then the operator in the table above, with the same duties under your own country's law.

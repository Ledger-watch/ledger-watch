# Ledger Watch

[![tests](https://github.com/Ledger-watch/ledger-watch/actions/workflows/test.yml/badge.svg)](https://github.com/Ledger-watch/ledger-watch/actions/workflows/test.yml)

> **Status: read-only, not audited.** Ledger Watch never asks for keys and can't move money. A flag means "look closer", never "fraud". Its checks have been attacked on purpose and fixed, but no outside auditor has reviewed it.

Open red-flag checks for XRP Ledger wallets. Paste in the wallets an organization says it uses, and Ledger Watch reads their public history and points out patterns worth a closer look.

## Why this exists

Putting money on a public ledger only helps if someone actually reads it. Most people can't read raw transactions, and most watchdogs don't have tools built for a ledger. Ledger Watch is a starting point: a free, single-page tool that turns a wallet's history into plain-language notes, so donors, journalists, auditors, board members, or anyone curious can ask better questions.

It is meant to be run independently of the organizations it checks. A watchdog shouldn't be run by the people it watches.

## What it checks

| Check | Why it matters |
|---|---|
| Same funding source | Wallets that look unrelated but were activated by the same account may be run by the same people. |
| Money leaves fast to exchange-like accounts | Most of a payment going out within a day to accounts that need destination tags is a classic cash-out pattern. |
| Brand-new wallet, big money | A wallet only days old handling large sums deserves a look, especially a new vendor. |
| Money going in circles | Payments that loop between the checked wallets can inflate activity or hide where money ends up. |
| Too many round numbers | Real invoices are rarely all round. |
| Amounts that barely vary | Real deliveries vary; near-identical payments can mean billing on autopilot. |
| One counterparty gets most of the money | Not wrong by itself, but worth knowing who that is. |
| First digits don't look natural | Benford's law, a standard audit signal (needs 100+ payments). |

**Anyone can send money to any wallet,** so a stranger could try to make an honest wallet look bad by sending it money. Checks that react to incoming money (quick exit, new wallet with big money, Benford) only count money from wallets you're checking, or money large enough to matter; outside money is shown as a note. Tip: include the paying organization's own wallet in the list, so its payments to a new vendor count fully.

**One signal alone is only a note.** A wallet is marked "needs review" only when several signals add up. A flag is a reason to ask a question, never an accusation. A clean report means nothing in the money trail stood out; it doesn't prove a program is honest. The other half of fraud detection is the physical world: inspections, invoices, identity checks and people who go and look.

## Look up any account

Wallets are one kind of account. Deeds, treasuries, escrows, token issuers, NFT makers, price feeds, credentials and trading pools are accounts too, built by anyone from the ledger's own features. The **Look up any account** tab reads one account from one validated ledger, asks a second server to confirm who controls it (keys, signing group, settings, balance, and who else may act for it), and says, in plain words:

- **Who can move it:** its own key, a second key, a signing group (and how many must agree), or someone it lets act for it. "Nobody" only when that is really true.
- **What it holds or has promised:** locked-up money and when it can be released or taken back, checks, payment channels, token lines (and which are frozen), tokens it issues and whether it can take them back, credentials, identity records, price feeds and NFTs.
- **What changed lately:** new keys, a new signing group, its own key switched off, someone given power to act for it, settings, a deleted account.

It flags what's worth a closer look:

| Flag | Why it matters |
|---|---|
| Who can move it changed in the last 30 days | Deed and treasury takeovers start with a quiet change of keys. |
| A signing group, but one key can still act alone | The group looks like several people must agree; they don't. |
| One member of the group counts enough to act alone | A group in name only. |
| Someone else may act for it | Fine if expected; a takeover if not. |
| Its token balances are frozen, or the issuer froze everything | The tokens can't be sent. |
| NFTs their maker can destroy | A setting chosen when the NFT was made. |
| Money locked behind a secret with no way back | Lost secret, locked for good. |
| The website it names doesn't list it back | Anyone can type any website into their account. |
| Its recent history is buried under other accounts' transactions | Anyone can aim transactions at an account for the fee. That is one way to hide a change of keys. |
| Two servers gave different answers | One server can say anything. The page asks a second one and compares keys, signing group, settings and balance. |

**Watch an account** to keep a copy in your browser only. Next time, the page tells you what changed since you last looked: keys, the signing group, who may act for it, settings, and what it owns. Balance swings alone don't count. Share a lookup with a link ending in `#acct:` and the address.

Text from the ledger (websites, links, names) is shown, never opened, and stripped of characters that reverse or hide text.

## How to use it

**Try it now:** [ledger-watch.github.io/ledger-watch](https://ledger-watch.github.io/ledger-watch/). Press the demo button to see a sample report, or paste real wallet addresses.


There are five ways in, all on the one page:

| Tab | What it does |
|---|---|
| **Check wallets** | Paste wallet addresses and run the checks. |
| **Find by website** | Type an organization's website. Ledger Watch reads the wallet list the site publishes (`/.well-known/xrp-ledger.toml`), asks the ledger what each wallet says about itself, and shows which are **confirmed both ways** (the site lists the wallet and the wallet names the site) and which only the website vouches for. |
| **Directory** | A searchable list of organizations whose own websites list their wallets ([`directory.json`](directory.json)), each with a "re-confirm now" button. Being listed isn't an endorsement. |
| **Scan a QR code** | Point the camera at a donation or payment code, or pick a photo. It shows which wallet the code pays and checks it. It never opens links from a code. |
| **Community feed** | Checks that came out as "needs review," posted so others can look closer, with votes and discussion. See [FEED.md](FEED.md). |

Everything runs in your browser. It reads public data from the XRPL server you choose (and, for an account lookup, a second public server that confirms the answer), a website's own wallet file when you search by website, and the feed from GitHub. It never asks for keys and posts nothing by itself: sharing to the feed opens GitHub's form, and only you can submit it. Camera pictures stay on your device. No install and no tracking; you need a GitHub account only to post, vote or comment.

**The feed shows findings, never verdicts.** Posts use the tool's own neutral wording, only checks where a wallet's signs add up to "needs review" can be posted, labels you typed are left out, and a wallet's owner can answer from the wallet itself in a way nobody can fake ([how](FEED.md#replying-as-the-wallet-owner)).

## How it's been tested

`npm install && npm test` runs:

- **The attack suite:** 147 attacks, all blocked. Crafted wallet histories that try to slip past it, break it, frame an honest wallet, or slip web code into the report: peel chains, dust floods, hopping between assets, spoofed flags, splitting payments to stay under limits (structuring), padding, and special-name tricks. Plus the feed, website search, directory and QR codes: booby-trapped posts and wallet files, fake owner replies, look-alike websites, redirects to another site, codes that carry links or two wallets, and busy servers. Plus account lookups: a change of keys buried under a flood of other accounts' transactions, and a server that gives a different answer from a second one.
- **46 honest checks:** normal activity isn't flagged, real warning signs still are, and each way in works.
- **Live runs:** the public page is driven in a real browser against XRPL Mainnet, real websites and real QR pictures before each release.

It has also been checked against random histories, timed against floods of data (a large check went from 23 seconds to under a fifth of a second), and compared result-for-result against its earlier version after every speed-up.

## Where this can go next

- An alert when a wallet's settings change: control handed to a new key, or protections switched off.
- Follow the money: start from a known thief's address, trace each hop, and flag when funds reach an exchange or a bridge.
- Saved watchlists and alerts when a watched wallet changes.
- Mirrors of public budgets and spending, checked automatically.
- More organizations in the directory, and requests checked automatically.
- Running as an independent nonprofit watchdog.

## Part of XRPL Building Blocks

Ledger Watch works on any XRPL wallets. It pairs with [XRPL Building Blocks](https://github.com/Ledger-building-blocks/xrpl-building-blocks), open add-ons for organizations that want their money to be easy to check.

**Status:** this is the core. Ideas, issues and forks are welcome.

## How this was built

This project was built with AI assistance: the code, tests and attack rounds were written with Anthropic's Claude, directed and reviewed by the maintainer. Every claim in this README is backed by a test you can run yourself with `npm test`. That's the point: you shouldn't have to trust who wrote it, only what the tests show.

## License

Apache-2.0. See `LICENSE`.

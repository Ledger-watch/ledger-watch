# Ledger Watch

[![tests](https://github.com/Ledger-watch/ledger-watch/actions/workflows/test.yml/badge.svg)](https://github.com/Ledger-watch/ledger-watch/actions/workflows/test.yml)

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

## How to use it

**Try it now:** [ledger-watch.github.io/ledger-watch](https://ledger-watch.github.io/ledger-watch/). Press the demo button to see a sample report, or paste real wallet addresses.


Open `index.html` in a browser. Choose a public XRPL server (Testnet or Mainnet), paste the wallets, and press check. Everything runs in your browser: it reads public data from the server you choose, and nothing is stored or sent anywhere else. No install, no account, no tracking.

## How it's been tested

`npm install && npm test` runs:

- **The attack suite:** 19 attacks, all blocked. Crafted wallet histories that try to slip past it, break it, frame an honest wallet, or slip web code into the report: peel chains, dust floods, hopping between assets, spoofed flags, splitting payments to stay under limits (structuring), padding, and special-name tricks.
- **7 honest checks:** normal activity isn't flagged, and real warning signs still are.

It has also been checked against random histories, timed against floods of data (a large check went from 23 seconds to under a fifth of a second), and compared result-for-result against its earlier version after every speed-up.

## Where this can go next

- Mirrors of public budgets and spending, checked automatically.
- More checks: vote-buying patterns, AMM and DEX wash trading, token-issuer behavior.
- Saved watchlists and alerts when a watched wallet changes.
- A shared, reviewed record of confirmed findings, with a right of reply for every organization named.
- Running as an independent nonprofit watchdog.

## Part of XRPL Building Blocks

Ledger Watch works on any XRPL wallets. It pairs with [XRPL Building Blocks](https://github.com/Ledger-building-blocks/xrpl-building-blocks), open add-ons for organizations that want their money to be easy to check.

**Status:** this is the core. Ideas, issues and forks are welcome.

## How this was built

This project was built with AI assistance: the code, tests and attack rounds were written with Anthropic's Claude, directed and reviewed by the maintainer. Every claim in this README is backed by a test you can run yourself with `npm test`. That's the point: you shouldn't have to trust who wrote it, only what the tests show.

## License

Apache-2.0. See `LICENSE`.

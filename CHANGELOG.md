# Changelog

Every fix here was found by a round of deliberate attacks against the code, run after the previous round's fixes. Holes are listed only after they're fixed, and each fix comes with a test that proves it.

## Round 84 (December 2026): the first outside review by a second AI

A second AI (not the one that wrote this page) read it cold, wrote its own attacks and ran them. Ten worked. All ten are fixed here: 34 attacks, 26 of which got through before the fixes; 11 honest checks.

| What was tried | What blocks it |
|---|---|
| Cash out 90 of 100 XRP within the hour, after first receiving 20,000 units of your own worthless token from another wallet of yours. The page weighed the suspicious payments against everything the wallet had received, in ALL currencies added together, so the exit looked small and the flag dropped to a note | Each currency is compared only with what came in in that same currency |
| Use a server that answers in the newer shape, where a payment's time sits in a different field. Every payment got time 0, and the checks that depend on age and timing ("brand-new wallet, big money" among them) went quiet | Either form of the time is read, for payments and for when a wallet was created |
| Pass money around a circle of 6 wallets. The search stopped at 5, so the circle never closed | Circles of up to 8 wallets are followed, within a work budget; if the budget runs out the report says the search was cut short |
| Answer every history request with an empty page and "there is more". Nothing was read, so no limit was ever reached, and the page never came back | An empty page, or the same "more" marker twice, ends the read, and the report says the server got stuck |
| Delete the guard that keeps a stranger from framing an honest wallet: no test noticed | The guard now has its own tests, both ways (a stranger's timed payments stay a note; a real exit is not softened) |
| Take over an account, change its key, then send hundreds of cheap transactions of your own so the change falls out of what the page reads. Round 80 covered a flood sent by strangers; this one, sent by the owner, left only a small note | If the reader stops before it has seen 30 days back, the answer carries a "look closer" flag, whoever sent the transactions |
| Run a server that leaves out the entry saying someone else may act for the account. The second server was only asked about keys and settings, and the page still said "Confirmed by" | The second server is also asked who may act for the account and what they may do; a difference is flagged, and if it can't answer the page says that part was not confirmed. The page also says plainly that what the account owns was read from one server |
| Give someone who may act for a watched account the right to send payments. The watch list compared only who, not what they may do, and said nothing changed | The watch list records each person's rights too |
| Type an address with one wrong letter into the main box. It was accepted, read as an empty wallet, and reported as "nothing stood out" | The main box checks the address the same way every other way in does, and counts mistyped lines |
| Report a token payment whose amount is not a number, or is 1e999. The first switched off "new wallet, big money" for that currency; the second counted as endless money | An amount that is not a plain, real number is not counted |

Not fixed yet, from the same review: an account's own flood of transactions can still push its key change past what the page reads (the page says how far it read, but not that this is why); the second-server check compares who can sign and the balance, not everything the account owns.

## Round 80 (December 2026): floods and second opinions

Two things learned from attacking the XRPL add-ons were matched up here. 14 attacks; 11 got through before the fixes. 5 honest checks.

| What was tried | What blocks it |
|---|---|
| Change an account's keys, then bury the change under hundreds of credentials, escrows or NFT offers aimed at the account by other accounts. Measured on Testnet: these land in any account's history, whatever settings it has, for the fee alone. The page already kept tiny payments from doing this; anything else still did | Other accounts' transactions that aren't payments no longer use up the reading budget, in the account lookup and in the wallet check. Only the latest 100 of them are kept for the "recent changes" list |
| Make the flood bigger than the page will ever read | A "look closer" flag: its recent history is buried under other accounts' transactions, with how many and how far back the page got. Who can move the account right now is read directly and stays right |
| A server that hides a second key, shows an old signing group, says the account's own key is off when it isn't, or says there is no such account | The account lookup asks a second, different server the same question at the same ledger and compares keys, signing group, settings and balance. If they differ: a "look closer" flag naming what differs. If they agree: a "Confirmed by" line |
| No second server can be reached, or it answers from another ledger, an unvalidated one or about another account | That is never counted as confirmation. The page says only one server was asked |

## Round 79 (December 2026): look up any account

New: a tab that reads any account, not only wallets: deeds, treasuries, escrows, token issuers, NFTs, credentials, price feeds and pools, whoever built them. It says who can move the account, what it holds or has promised and what changed lately, and lets you watch an account for changes, in your browser only. 36 attacks, all blocked; 10 honest checks. Each of 27 guards was switched off in turn, and a test caught every one.

| What was tried | What blocks it |
|---|---|
| A signing group shown while the account's own key, or a second key, can still act alone | Flagged: the group is optional |
| One group member who counts enough to act alone | Flagged |
| An issuer that looks "black-holed" but kept a working key, or lets someone act for it | "Nobody" is shown only when no key, group or helper can sign |
| A change of keys hidden under 1,500 tiny payments sent afterwards | Tiny incoming payments don't use up the reading budget; a change in the last 30 days is flagged |
| A failed key change, or another account's transaction, reported as this account's change | Only successful transactions sent by this account count |
| A deleted account shown as "never opened" | Its deletion is found in its history and flagged |
| Frozen, deep-frozen and locked token balances shown as normal | Flagged, on the right side of each line |
| A website, identity link, credential name, price feed name, NFT link or object type carrying HTML, a link or reversed text | Shown as plain text, never opened; reversing and hidden characters are removed |
| A website the account names, but which doesn't list it back, shown as confirmed | Only a site that lists the account back confirms it |
| An answer from an unvalidated ledger, about a different account, or with what it owns read from a different ledger | Refused |
| A signer swapped for a stranger, a second key added, or a helper given power between two looks, shown as "no change" | Each is reported; balance swings alone are not |
| A tampered watch list in the browser | Anything that isn't a valid address is dropped; nothing from it is shown as HTML |

## Round 78 (December 2026): easier ways in, and the community feed

New: search by website, a directory of organizations, QR code scanning, and a community feed where checks that need review can be posted, voted on and discussed. Everything these show comes from someone else (a website's file, a post, a code, the ledger), so the round attacked each of them. They were built with the earlier rounds' lessons in place, and all 33 attacks were blocked on the first run; each guard was then switched off in turn to prove its test catches it.

| What was tried | What blocks it |
|---|---|
| Web code in post titles, usernames, findings, wallet-file descriptions, directory entries, QR codes and owner replies | Everything is shown as plain text; only links to this repository's own posts and to the explorer are made |
| A fake "owner's reply" sent to the flagged wallet by someone else, a reply meant for another post, or one in a failed transaction | Only successful transactions sent from the flagged wallet, naming the post's number, count |
| A website file that redirects to another site, lists wallets outside its accounts list, lists test wallets as real, or is huge | Redirects to a different site are refused, only the accounts list for the chosen network is read, and size is capped |
| A wallet that names a different (look-alike) site shown as confirmed | "Confirmed both ways" needs an exact match; look-alike letters get a warning; internal addresses are refused |
| A wallet-file description using #exchange to slip its own wallets out of the checks | Labels from outside can't carry tags |
| QR codes carrying links, two wallets, or an address buried in other text | Links are never opened or made tappable; two wallets get a warning; addresses must stand alone and pass their checksum |
| Posting made-up sample data, single notes, or the private labels someone typed | Only live checks with a wallet that "needs review" can be posted, in the tool's wording, without typed labels |
| Posts moderators removed, made-up vote counts, 300-wallet posts | Removed posts aren't shown, counts are bounded, re-runs are capped at 25 real addresses |

## Live test (December 2026): busy public servers

A full run of the live page against XRPL Mainnet, with real exchange wallets, found that the default server stopped the whole check within seconds: public servers limit how fast one visitor can read, and the page gave up at the first "slow down". Now it waits as long as the server asks (at most 30 seconds a time, up to 6 tries) and carries on, while real errors are still reported straight away. The faster server is now the default, and the status line says which lines were skipped (marked #exchange or #recurring, or not an address). 4 attacks in `test/busy-server.test.js`; 2 got through before the fix.

## Round 76 (December 2026): the build and publish setup

A new automatic check (`test/setup-check.test.js`) runs with every test: exact dependency versions, a lockfile with an integrity hash for every package from the npm registry only, no install scripts, and a read-only test workflow with no secrets and no third-party actions. 7 kinds of tampering are caught; before this round, none of them would have been noticed.

## Rounds 71 and 72 (December 2026): framing and booby-trapped text

| Round | What was tried | Got through before the fix | What blocks it now |
|---|---|---|---|
| 71 | Framing an honest organization: a stranger times tiny payments before its supplier payouts, sends a new wallet a large sum, or sends 150 odd amounts, so it looks like quick exits, a suspicious new wallet and unnatural amounts | 4 of 4 | Checks that react to incoming money only count money from checked wallets or money large enough to matter; outside money is shown as a note. Benford's law now looks only at outgoing amounts |
| 72 | Web code smuggled into the report: a server that returns HTML or a javascript: link as a transaction "hash", a token named `<svg onload=…>` | 3 of 4 | Only a real 64-character hash becomes a link; everything else is shown as escaped text |

## 0.1.0 — first release (December 2026)

Rounds that targeted Ledger Watch:

| Round | What was tried | Got through before the fix | What blocks it now |
|---|---|---|---|
| 43 | 6 ways to slip money past the checks: peel chains, dust floods, hopping between assets, spoofed flags, splitting payments to stay under limits (structuring) | 5 | Payments that create their payee are tracked; dust doesn't use up the reading budget, and cut-off history is reported; asset-swap loops count; only exchanges you tag yourself are exempt |
| 59 | Tokens and fields with "magic" names (`__proto__`, `constructor`) to crash a check or hide a wallet | yes | Every lookup table keyed by outside text has no built-in names |
| 61 | Huge crafted histories to make a check hang | 1 | The checks now run in a single pass: a large check went from 23 seconds to under a fifth of a second, with the same answers on 400 random histories |

A simulation of 500 honest organizations marked 0 for review.

Future rounds are added at the top of this file.

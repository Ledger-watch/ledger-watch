# Changelog

Every fix here was found by a round of deliberate attacks against the code, run after the previous round's fixes. Holes are listed only after they're fixed, and each fix comes with a test that proves it.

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

# Changelog

Every fix here was found by a round of deliberate attacks against the code, run after the previous round's fixes. Holes are listed only after they're fixed, and each fix comes with a test that proves it.

## 0.1.0 — first release (December 2026)

Rounds that targeted Ledger Watch:

| Round | What was tried | Got through before the fix | What blocks it now |
|---|---|---|---|
| 43 | 6 ways to slip money past the checks: peel chains, dust floods, hopping between assets, spoofed flags, splitting payments to stay under limits (structuring) | 5 | Payments that create their payee are tracked; dust doesn't use up the reading budget, and cut-off history is reported; asset-swap loops count; only exchanges you tag yourself are exempt |
| 59 | Tokens and fields with "magic" names (`__proto__`, `constructor`) to crash a check or hide a wallet | yes | Every lookup table keyed by outside text has no built-in names |
| 61 | Huge crafted histories to make a check hang | 1 | The checks now run in a single pass: a large check went from 23 seconds to under a fifth of a second, with the same answers on 400 random histories |

A simulation of 500 honest organizations marked 0 for review.

Future rounds are added at the top of this file.

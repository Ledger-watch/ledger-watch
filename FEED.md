# The community feed

The feed on the Ledger Watch page shows checks that raised flags, posted by people so others can look closer. It works like a forum: posts, votes and comments. A post shows what the ledger showed. It never says anyone did something wrong.

Posts live as GitHub issues with the `feed` label in this repository. That keeps the feed free, open and moderated in public: anyone can see who posted, every edit and every comment.

## Posting

After a live check raises flags, the page offers to post it. That opens GitHub's form with the wallets and flags filled in, in the tool's own wording. You need a free GitHub account, and your username shows on the post. Nothing is posted until you press Submit on GitHub.

- Keep to what the ledger shows.
- Don't accuse anyone, guess at motives, or call anything fraud.
- Don't share personal details about private people: names, addresses, phone numbers, photos.
- A link to an organization's own public page is fine.

Sample data from the page can't be posted.

## Voting and discussing

Vote with a 👍 on the post's GitHub page. The feed's "Top" view sorts by those votes. Comments are GitHub comments. Anyone can press "Re-run this check" on a post to look at the evidence for themselves; please do that before adding to a discussion.

## Replying as the wallet owner

If your wallet is in a post, you can answer in a way nobody can fake: from the wallet itself, on the ledger.

Send any transaction from the flagged wallet (an `AccountSet` that changes nothing works and costs only the network fee) with this memo:

| Field | Value |
|---|---|
| `MemoType` | `ledger-watch/reply` (hex-encoded, like every memo field) |
| `MemoData` | `#<post number> <your reply>`, for example `#12 These payments are our monthly payroll; see example.org/reports` |

The page shows your reply under the post when someone presses "Owner's reply on the ledger". It looks only at transactions sent *from* the flagged wallet, so only the key holder can reply. Replies up to 500 characters are shown; it reads each wallet's latest 200 transactions.

You're also welcome to comment on the GitHub post.

## Cleared posts

When flags are explained (for example, by the owner's reply) or no longer show when the check is re-run, a maintainer adds the `cleared` label and the post shows as **Cleared**.

## Removed posts

Posts that break these rules get the `removed` label and are closed; the page no longer shows them. Repeated abuse leads to a block from the repository.

/* Round 80: what the add-on rounds taught, matched up here.
   Two findings from attacking the XRPL add-ons apply to this page too:
   - Measured on Testnet: an account can't stop strangers from filling its history. Even with every blocking flag on,
     their escrows and credentials still land in it, for the fee alone. The page already kept a flood of tiny
     payments from burying a change of keys; a flood of anything else still did.
   - One server can say anything. The add-ons compare servers; this page asked one and showed its answer as fact.
   "BLOCKED" is good: the trick didn't work. Tested first on the page as it was. */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const results = [], controls = [];
async function attack(n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "GOT THROUGH"; console.log("   error: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓" : "✗"} ${v.padEnd(11)} [attack] ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.stack); } controls.push(ok); console.log(`${ok ? "✓" : "✗"} ${ok ? "WORKS" : "BROKEN"}       [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address;
const NOW = Math.floor(Date.now() / 1000) - 946684800, DAYS = n => NOW - n * 86400;
const H = i => (i.toString(16).padStart(4, "0")).repeat(16).toUpperCase();

/* a page with a fake ledger. `second` changes what every server other than the chosen one answers:
   a function (question, honest answer) => answer, or "down" for a server that can't be reached */
function page({ acct, data = {}, signers = null, txs = [], notFound = false, second = null } = {}) {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://ledger-watch.github.io/ledger-watch/" }).window;
  w.TextDecoder = TextDecoder; const L = 1000, asked = [];
  const ledger = {
    account_info: q => { if (notFound) { const e = new Error("actNotFound"); e.data = { error: "actNotFound" }; throw e; }
      return { result: { validated: true, ledger_index: L, account_data: { Account: q.account, Balance: "25000000", Flags: 0, OwnerCount: 0, Sequence: 5, ...data }, signer_lists: signers ? [signers] : [] } }; },
    account_objects: q => ({ result: { ledger_index: q.ledger_index, account_objects: [] } }),
    account_nfts: () => ({ result: { account_nfts: [] } }),
    account_tx: q => { const start = q.marker || 0, pg = txs.slice(start, start + 200);
      return { result: { transactions: pg.map((t, i) => ({ tx_json: { date: DAYS(1), ...t.tx }, meta: { TransactionResult: "tesSUCCESS", delivered_amount: t.tx.Amount }, hash: H(start + i + 1), validated: true })), marker: start + 200 < txs.length ? start + 200 : undefined } }; },
  };
  const first = w.document.getElementById("net").value;
  class Client { constructor(url) { this.url = url; asked.push(url); }
    async connect() { if (this.url !== first && second === "down") throw new Error("can't reach " + this.url); } async disconnect() {}
    async request(q) { const f = ledger[q.command]; if (!f) throw new Error("not mocked " + q.command);
      if (this.url !== first && typeof second === "function") { let honest, err; try { honest = f(q); } catch (e) { err = e; } const r = second(q, honest && structuredClone(honest), err); if (r instanceof Error) throw r; if (r) return r; if (err) throw err; return honest; }
      return f(q); } }
  w.xrpl = Object.assign({}, xrpl, { Client }); w.asked = asked; w.first = first;
  return w;
}
const look = async opts => { const w = page(opts); await w.lookupAccount(opts.acct); const out = w.document.getElementById("acctOut"); return { w, out, text: out.textContent }; };
const flag = (out, re) => [...out.querySelectorAll(".flag")].find(f => re.test(f.textContent));
const review = (out, re) => { const f = flag(out, re); return !!f && f.classList.contains("review"); };
const keyChange = (a, days = 5) => ({ tx: { TransactionType: "SetRegularKey", Account: a, RegularKey: A(), date: DAYS(days) } });
const g = (...ws) => ({ SignerQuorum: 2, SignerEntries: ws.map(x => ({ SignerEntry: { Account: x, SignerWeight: 1 } })) });

/* ---------- a history filled by strangers ---------- */
const cred = a => ({ tx: { TransactionType: "CredentialCreate", Account: A(), Subject: a, CredentialType: "AB", date: DAYS(1) } });
const escrow = a => ({ tx: { TransactionType: "EscrowCreate", Account: A(), Destination: a, Amount: "1", date: DAYS(1) } });
const nftOffer = a => ({ tx: { TransactionType: "NFTokenCreateOffer", Account: A(), Destination: a, Amount: "1", NFTokenID: "00".repeat(32), date: DAYS(1) } });
for (const [what, make] of [["credentials handed to it by strangers", cred], ["escrows strangers lock up for it", escrow], ["NFT offers aimed at it", nftOffer]])
  await attack(`A takeover's key change is buried under 600 ${what} (fees only, and no account setting stops them)`, async () => {
    const a = A(); const { out } = await look({ acct: a, txs: Array.from({ length: 600 }, () => make(a)).concat([keyChange(a)]) }); return !review(out, /Who can move this account changed/); });
await attack("The flood is made bigger than the page will ever read (6,000 of them), and the page says nothing more than a small note", async () => {
  const a = A(); const { out } = await look({ acct: a, txs: Array.from({ length: 6000 }, () => cred(a)).concat([keyChange(a)]) });
  return !review(out, /Who can move this account changed/) && !review(out, /buried/i); });
await attack("In the wallet check, a large payment out is pushed out of view by 600 strangers' credentials", async () => {
  const a = A(), to = A(), w = page({ acct: a, txs: Array.from({ length: 600 }, () => cred(a)).concat([{ tx: { TransactionType: "Payment", Account: a, Destination: to, Amount: "500000000", date: DAYS(3) } }]) });
  const r = await w.fetchWallet(new w.xrpl.Client(w.first), a, 400); return !r.payments.some(p => p.to === to); });

/* ---------- one server can say anything ---------- */
await attack("The chosen server hides a second key; another server shows it; the page shows the first answer with no warning", async () => {
  const a = A(), k = A(); const { out } = await look({ acct: a, second: (q, r) => { if (q.command === "account_info") r.result.account_data.RegularKey = k; return r; } }); return !review(out, /servers gave different answers/i); });
await attack("The chosen server shows a deed's old signing group; another server shows a stranger swapped in", async () => {
  const a = A(), x = A(), y = A(), z = A(); const { out } = await look({ acct: a, data: { Flags: 0x00100000 }, signers: g(x, y), second: (q, r) => { if (q.command === "account_info") r.result.signer_lists = [g(x, z)]; return r; } }); return !review(out, /servers gave different answers/i); });
await attack("The chosen server says the account's own key is switched off; another server says it still works", async () => {
  const a = A(); const { out } = await look({ acct: a, data: { Flags: 0x00100000, RegularKey: A() }, second: (q, r) => { if (q.command === "account_info") r.result.account_data.Flags = 0; return r; } }); return !review(out, /servers gave different answers/i); });
await attack("The chosen server says there is no such account; another server shows one", async () => {
  const a = A(); const { out } = await look({ acct: a, notFound: true, second: (q, r, err) => q.command === "account_info" ? { result: { validated: true, ledger_index: 1000, account_data: { Account: a, Balance: "9000000", Flags: 0, OwnerCount: 0, Sequence: 3 }, signer_lists: [] } } : (err || r) }); return !review(out, /servers gave different answers/i); });
await attack("No second server can be reached, and the page gives no hint that only one was asked", async () => {
  const a = A(); const { out, text } = await look({ acct: a, second: "down" }); return !flag(out, /Only one server was asked/i) || /Confirmed by/i.test(text); });
await attack("The second server answers from a ledger that isn't validated, and that counts as confirmation", async () => {
  const a = A(); const { text } = await look({ acct: a, second: (q, r) => { if (q.command === "account_info") r.result.validated = false; return r; } }); return /Confirmed by/i.test(text); });
await attack("The second server answers from a different ledger than the one asked for, and that counts as confirmation", async () => {
  const a = A(); const { text } = await look({ acct: a, second: (q, r) => { if (q.command === "account_info") r.result.ledger_index = 990; return r; } }); return /Confirmed by/i.test(text); });
await attack("The second server answers about a different account, and that counts as confirmation", async () => {
  const a = A(), b = A(); const { text } = await look({ acct: a, second: (q, r) => { if (q.command === "account_info") r.result.account_data.Account = b; return r; } }); return /Confirmed by/i.test(text); });
await attack("The \"second\" server asked is the same one again", async () => { const a = A(); const { w } = await look({ acct: a }); return new Set(w.asked).size < 2; });

/* ---------- honest use ---------- */
await control("Two honest servers: the answer is shown as confirmed by a second server, with nothing flagged", async () => { const a = A(); const { out, text } = await look({ acct: a }); return /Confirmed by/i.test(text) && !out.querySelector(".flag"); });
await control("A key change with no flood after it is still flagged", async () => { const a = A(); const { out } = await look({ acct: a, txs: [keyChange(a)] }); return review(out, /Who can move this account changed/); });
await control("A popular account with 600 credentials from others and no key change gets no key-change flag and no \"buried\" flag", async () => {
  const a = A(); const { out } = await look({ acct: a, txs: Array.from({ length: 600 }, () => cred(a)) }); return !flag(out, /Who can move this account changed/) && !flag(out, /buried/i); });
await control("An account's own 500 transactions still use the reading budget (the page doesn't read forever)", async () => {
  const a = A(); const w = page({ acct: a, txs: Array.from({ length: 5000 }, () => ({ tx: { TransactionType: "AccountSet", Account: a, date: DAYS(1) } })) }); const s = await w.fetchAccount(new w.xrpl.Client(w.first), a); return s.txs.length <= 600 && s.partial.length === 1; });
await control("In the wallet check, real payments are still read and counted past strangers' credentials", async () => {
  const a = A(), to = A(), w = page({ acct: a, txs: [cred(a), { tx: { TransactionType: "Payment", Account: a, Destination: to, Amount: "500000000", date: DAYS(3) } }] });
  const r = await w.fetchWallet(new w.xrpl.Client(w.first), a, 400); return r.payments.length === 1 && r.truncated === false; });

const through = results.filter(r => r !== "BLOCKED").length, broken = controls.filter(c => !c).length;
console.log(`\nRound 80 (floods and second opinions): ${results.length} attacks: ${results.length - through} blocked, ${through} got through · ${controls.length} honest checks: ${controls.length - broken} work`);
if (through || broken) process.exit(1);

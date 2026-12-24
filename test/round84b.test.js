/* Round 84, second part: the rest of the outside review (Dec 24-25, 2026), from its full report.
   - Whoever holds the key could change it and then bury the change under hundreds of cheap transactions of their own.
     Round 80 covered a flood sent by strangers; a flood sent by the owner raised only a small note.
   - The second server was asked about keys and settings but never about who else may act for the account, so the
     first server could leave that out and the page still said "Confirmed by".
   - The watch list didn't notice when someone who may act for an account was given more to do.
   - The main box accepted a mistyped address and reported "nothing stood out" about a wallet that doesn't exist.
   - Token amounts that aren't numbers switched a check off, or counted as endless money.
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
function page({ acct, data = {}, signers = null, txs = [], notFound = false, second = null, objects = [] } = {}) {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://ledger-watch.github.io/ledger-watch/" }).window;
  w.TextDecoder = TextDecoder; const L = 1000, asked = [];
  const ledger = {
    account_info: q => { if (notFound) { const e = new Error("actNotFound"); e.data = { error: "actNotFound" }; throw e; }
      return { result: { validated: true, ledger_index: L, account_data: { Account: q.account, Balance: "25000000", Flags: 0, OwnerCount: 0, Sequence: 5, ...data }, signer_lists: signers ? [signers] : [] } }; },
    account_objects: q => ({ result: { ledger_index: q.ledger_index, validated: true, account_objects: objects.filter(o => !q.type || o.LedgerEntryType.toLowerCase() === q.type) } }),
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


const delegate = (acct, to, perms) => ({ LedgerEntryType: "Delegate", Account: acct, Authorize: to, Permissions: perms.map(p => ({ Permission: { PermissionValue: p } })) });
const own = a => ({ tx: { TransactionType: "AccountSet", Account: a, date: DAYS(1) } });

/* ---------- the owner's own flood ---------- */
for (const nOwn of [450, 3000])
  await attack(`A takeover changes the key, then sends ${nOwn.toLocaleString("en-US")} cheap transactions of its own so the change is never read`, async () => {
    const a = A(); const { out } = await look({ acct: a, txs: Array.from({ length: nOwn }, () => own(a)).concat([keyChange(a, 2)]) });
    return !review(out, /Who can move this account changed/) && !review(out, /too long to read in full|buried/i); });
await control("A quiet account with a recent key change still gets the plain key-change flag, and no 'too long' flag", async () => {
  const a = A(); const { out } = await look({ acct: a, txs: [own(a), keyChange(a, 2), own(a)] }); return review(out, /Who can move this account changed/) && !flag(out, /too long to read in full/); });
await control("An account with 450 transactions spread over two years is not flagged as cut short", async () => {
  const a = A(); const { out } = await look({ acct: a, txs: Array.from({ length: 450 }, (_, i) => ({ tx: { TransactionType: "AccountSet", Account: a, date: DAYS(1 + Math.floor(i * 1.6)) } })) }); return !flag(out, /too long to read in full/); });

/* ---------- the second opinion and who may act for the account ---------- */
await attack("The chosen server leaves out the entry that lets someone else act for the account; the page still says 'Confirmed by' with nothing about it", async () => {
  const a = A(), d = delegate(a, A(), ["Payment"]);
  // the first server hides the Delegate; the second one tells the truth
  const { out, text } = await look({ acct: a, objects: [], second: (q, honest) => { if (q.command === "account_objects") honest.result.account_objects = q.type && q.type !== "delegate" ? [] : [d]; return honest; } });
  return /Confirmed by/.test(text) && !review(out, /different answers/i); });
await attack("The chosen server shows someone who may act for it but hides that they may send payments", async () => {
  const a = A(), who = A();
  const { out, text } = await look({ acct: a, objects: [delegate(a, who, ["TrustSet"])], second: (q, honest) => { if (q.command === "account_objects") honest.result.account_objects = [delegate(a, who, ["TrustSet", "Payment"])]; return honest; } });
  return /Confirmed by/.test(text) && !review(out, /different answers/i); });
await attack("The second server can't answer about who may act for it, and the page still claims that part was confirmed", async () => {
  const a = A(); const { text } = await look({ acct: a, second: (q) => q.command === "account_objects" ? new Error("unknown type") : null });
  return /Confirmed by/.test(text) && !/could not confirm who else may act for it/.test(text); });
await control("Two honest servers that agree, including on who may act for it: confirmed, and it says so", async () => {
  const a = A(), d = delegate(a, A(), ["Payment"]); const { out, text } = await look({ acct: a, objects: [d] });
  return /Confirmed by/.test(text) && /same list of who else may act for it/.test(text) && !flag(out, /different answers/i) && review(out, /may act for it/); });

/* ---------- the watch list ---------- */
{ const w = page({}), a = A(), who = A();
  const snap = perms => ({ exists: true, address: a, data: { Account: a, Flags: 0, Balance: "1" }, signers: null, objects: [delegate(a, who, perms)], nfts: [] });
  await attack("Someone who may act for a watched account is quietly given the right to send payments; the watch list says nothing changed", async () =>
    w.diffPrints(w.fingerprintOf(snap([])), w.fingerprintOf(snap(["Payment"]))).length === 0);
  await attack("Their rights are swapped (trust lines out, payments in) and the count of rights stays the same", async () =>
    w.diffPrints(w.fingerprintOf(snap(["TrustSet"])), w.fingerprintOf(snap(["Payment"]))).length === 0);
  await control("Nothing changed: the watch list stays quiet, whatever order the rights are listed in", async () =>
    w.diffPrints(w.fingerprintOf(snap(["Payment", "TrustSet"])), w.fingerprintOf(snap(["TrustSet", "Payment"]))).length === 0); }

/* ---------- a mistyped address ---------- */
{ const w = page({}), good = A(), typo = good.slice(0, -1) + (good.endsWith("a") ? "b" : "a");
  await attack("An address with one wrong letter is accepted by the main box as a wallet to check", async () => w.parseAddrs(typo + "\n").addrs.length > 0);
  await attack("The same typo with a label and a tag after it", async () => { const r = w.parseAddrs(typo + " Food bank #disaster\n"); return r.addrs.length > 0 || r.tags.disaster.size > 0; });
  await control("A correct address, with a label, is still accepted", async () => { const r = w.parseAddrs(good + " Food bank\n"); return r.addrs.length === 1 && r.labels[good] === "Food bank"; }); }

/* ---------- token amounts that aren't numbers ---------- */
{ const w = page({}), me = A(), from = A(), iss = A();
  const pay = value => w.normPayment({ TransactionType: "Payment", Account: from, Destination: me, Amount: { currency: "USD", issuer: iss, value: "1" }, date: DAYS(1) }, { TransactionResult: "tesSUCCESS", delivered_amount: { currency: "USD", issuer: iss, value } }, "H1");
  for (const [what, v] of [["the words not-a-number", "not-a-number"], ["1e999 (endless)", "1e999"], ["a negative number", "-500"], ["nothing at all", ""]])
    await attack(`A server reports a token payment whose amount is ${what}, and it is counted`, async () => { const p = pay(v); return !!p && !(Number.isFinite(p.value) && p.value > 0); });
  await control("A normal token payment is still read", async () => { const p = pay("250.5"); return !!p && p.value === 250.5 && p.cur === "USD"; }); }

const got = results.filter(r => r !== "BLOCKED").length;
console.log(`\n${results.length} round-84 (second part) attacks: ${results.length - got} blocked, ${got} got through · ${controls.length} honest checks: ${controls.filter(Boolean).length} work`);
process.exit(got || controls.includes(false) ? 1 : 0);

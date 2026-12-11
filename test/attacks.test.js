/* Round 43: evading Ledger Watch (the page, run in a simulated browser). Real laundering patterns copied:
   - Peel chains (Lazarus and others): money is passed through fresh wallets the sender created, then cashed out.
   - Dust/spam floods: thousands of tiny payments bury the real history past what a tool reads (XRPL spam waves).
   - Chain/asset hopping: the money comes back in a different currency, so "same amount" checks miss the loop.
   - Flag spoofing: a shell sets "require destination tag" so tools mistake it for an exchange. "BLOCKED" is good. */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const w = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window;
const results = [], controls = [];
async function attack(a, n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "BLOCKED"; if (process.env.WHY) console.log("   why: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓ BLOCKED    " : "✗ GOT THROUGH"}  [${a}] ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.message); } controls.push(ok); console.log(`${ok ? "✓ WORKS      " : "✗ BROKEN     "}  [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address, now = Math.floor(Date.now() / 1000), D = 86400;
let n = 0; const P = (from, to, value, time, extra = {}) => ({ hash: "H" + (++n), time, from, to, cur: "XRP", value, issuer: null, destTag: false, ...extra });
const put = (W, p) => { if (W[p.from]) W[p.from].payments.push(p); if (W[p.to] && p.to !== p.from) W[p.to].payments.push(p); };
const flagged = (f, a) => (f.scores[a] || 0) >= 4;
const honestWallet = () => ({ payments: [], funder: A(), created: now - 900 * D });

await attack("peel chain", "Charity passes 90% of each gift within hours to fresh wallets it created itself, which cash out at an exchange", async () => {
  const ch = A(), W = { [ch]: honestWallet() };
  for (let i = 0; i < 12; i++) { const t = now - (i + 1) * 5 * D, hop = A();
    put(W, P(A(), ch, 1000 + i * 37, t)); put(W, P(ch, hop, 900 + i * 33, t + 3600, { activates: true })); }
  return !flagged(w.analyze({ now, bigVol: 1e9, wallets: W }), ch);
});
const dustLedger = (ch, nDust, real) => { const txs = [];
  for (let i = 0; i < nDust; i++) txs.push({ tx: { TransactionType: "Payment", Account: A(), Destination: ch, Amount: "1", date: now - 946684800 - i }, meta: { TransactionResult: "tesSUCCESS", delivered_amount: "1" }, hash: "D" + i });
  for (let i = 0; i < real; i++) txs.push({ tx: { TransactionType: "Payment", Account: ch, Destination: A(), Amount: "5000000000", date: now - 946684800 - 99999 - i }, meta: { TransactionResult: "tesSUCCESS", delivered_amount: "5000000000" }, hash: "R" + i });
  return { async request(q) { if (q.forward) return { result: { transactions: [] } }; const s = q.marker || 0; return { result: { transactions: txs.slice(s, s + 200), marker: s + 200 < txs.length ? s + 200 : undefined } }; } }; };
const buried = async nDust => { const ch = A(), r = await w.fetchWallet(dustLedger(ch, nDust, 5), ch, 400);
  const seen = r.payments.filter(p => p.hash[0] === "R").length, warned = w.analyze({ now, bigVol: 1e9, wallets: { [ch]: r } }).some(x => x.id === "history_incomplete");
  return seen < 5 && !warned; };   // got through = real payments were hidden AND nobody was told
await attack("dust flood", "600 dust payments bury 5 large outgoing payments past the 400-transaction reading limit", async () => buried(600));
await attack("dust flood", "50,000 dust payments (costs the attacker about 0.5 XRP) bury them past any reading budget", async () => buried(50000));
await attack("asset hop", "Loop through an unchecked wallet that swaps currency: Charity A pays X in XRP, X pays Charity B in USD, B pays A", async () => {
  const a = A(), b = A(), x = A(), W = { [a]: honestWallet(), [b]: honestWallet() };
  put(W, P(a, x, 50000, now - 9 * D)); put(W, P(x, b, 24000, now - 8 * D, { cur: "USD" })); put(W, P(b, a, 23000, now - 7 * D, { cur: "USD" }));
  return !w.analyze({ now, bigVol: 1e9, wallets: W }).some(f => f.id === "circular");
});
await attack("flag spoofing", "Shell funder sets 'require destination tag' so the 4 shells it activated look like exchange customers", async () => {
  const f = A(), shells = [A(), A(), A(), A()], W = {}; for (const s of shells) W[s] = { payments: [], funder: f, created: now - 400 * D };
  return !w.analyze({ now, bigVol: 1e9, wallets: W, destFlags: { [f]: 0x00020000 } }).some(x => x.id === "shared_funder");
});
await attack("structuring", "New vendor receives 40 payments of $9,500 (under a $10,000 alert) in 2 weeks", async () => {
  const v = A(), W = { [v]: { payments: [], funder: A(), created: now - 20 * D } };
  for (let i = 0; i < 40; i++) put(W, P(A(), v, 9500, now - i * 8 * 3600));
  return !w.analyze({ now, bigVol: 10000, wallets: W }).some(x => x.id === "new_and_big");
});

/* round 59: a fraudster blinds the watchdog for its own wallet with one payment of a token whose code reads "constructor" */
for (const name of ["constructor", "__proto__", "toString", "hasOwnProperty"]) await attack("magic names", `Charity sends one tiny payment of a token named "${name}", then passes 90% of every gift straight to wallets it created`, async () => {
  const ch = A(), W = { [ch]: { payments: [], funder: A(), created: now - 900 * D } }, code = Buffer.from(name).toString("hex").toUpperCase().padEnd(40, "0");
  put(W, w.normPayment({ TransactionType: "Payment", Account: ch, Destination: A(), Amount: { currency: code, issuer: A(), value: "0.01" }, date: now - 946684800 - 50 }, { TransactionResult: "tesSUCCESS", delivered_amount: { currency: code, issuer: A(), value: "0.01" } }, "M1"));
  for (let i = 0; i < 12; i++) { const t = now - (i + 1) * 5 * D; put(W, P(A(), ch, 1000 + i * 37, t)); put(W, P(ch, A(), 900 + i * 33, t + 3600, { activates: true })); }
  try { return !flagged(w.analyze({ now, bigVol: 1e9, wallets: W }), ch); } catch (_) { return true; }   // a crashed watchdog flags nothing
});
/* round 61: blind the watchdog by padding a history until the analysis takes forever (complexity attack) */
await attack("padding", "10 charities x 10,000 payments each, cycling through 5 outside wallets: analysis must finish in 3 seconds", async () => {
  const ws = Array.from({ length: 10 }, A), xs = Array.from({ length: 5 }, A), W = {}; for (const a of ws) W[a] = honestWallet();
  for (let i = 0; i < 100000; i++) { const p = P(ws[i % 10], i % 3 ? xs[i % 5] : ws[(i * 7) % 10], 100 + (i % 50), now - (i % (60 * D))); put(W, p); put(W, P(xs[i % 5], ws[(i + 1) % 10], p.value, p.time + 3600)); }
  const t = Date.now(); w.analyze({ now, bigVol: 1e9, wallets: W }); return Date.now() - t > 3000; });
await control("500 honest charity groups: no more than 2% get a wallet marked for review", async () => {
  const vendors = Array.from({ length: 20 }, A), donors = Array.from({ length: 30 }, A); let review = 0;
  for (let s = 0; s < 500; s++) { const ch = Array.from({ length: 2 + (s % 3) }, A), W = {}; for (const c of ch) W[c] = honestWallet();
    for (const c of ch) { for (let i = 0; i < 20; i++) put(W, P(donors[(Math.random() * 30) | 0], c, 50 + Math.random() * 5000, now - Math.random() * 90 * D));
      for (let i = 0; i < 15; i++) put(W, P(c, vendors[(Math.random() * 20) | 0], 100 + Math.random() * 3000, now - Math.random() * 90 * D, { activates: Math.random() < 0.05 })); }
    for (let i = 0; i < 3; i++) put(W, P(vendors[(Math.random() * 20) | 0], ch[0], 200, now - 1000, { cur: Math.random() < 0.5 ? "USD" : "XRP" }));
    if (Math.random() < 0.3) put(W, P(ch[0], ch[1], 1000, now - 500));
    if (Object.values(w.analyze({ now, bigVol: 1e9, wallets: W }).scores).some(v => v >= 4)) review++; }
  console.log(`   ${review} of 500 honest groups marked for review`); return review <= 10;
});
await control("A real exchange (tagged by the user) funding many donor wallets is not flagged", async () => {
  const ex = A(), W = {}; for (let i = 0; i < 5; i++) W[A()] = { payments: [], funder: ex, created: now - 400 * D };
  const T = { exchange: new Set([ex]), recurring: new Set(), disaster: new Set() };
  return !w.analyze({ now, bigVol: 1e9, wallets: W, tags: T }).some(x => x.id === "shared_funder"); });
const t = results.filter(v => v !== "BLOCKED").length, b = controls.filter(x => !x).length;
console.log(`\n${results.length} round-43 attacks: ${results.length - t} blocked, ${t} got through · ${controls.length} honest checks: ${controls.length - b} work`);
setTimeout(() => process.exit(t || b ? 1 : 0), 10);

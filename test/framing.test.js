/* Round 71: framing an honest organization in Ledger Watch. Anyone can SEND money to any wallet, so a check that
   reacts to incoming payments can be steered by a stranger. Real incidents copied:
   - "Dusting" and poisoning: unsolicited tiny transfers sent to make a wallet look linked to something it isn't
     (Tornado Cash dusting of celebrity wallets, Aug 2022, after the sanctions).
   - Sending funds to a target so a compliance screen flags the target. "BLOCKED" is good: no "needs review". */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const w = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window;
const results = [], controls = [];
async function attack(a, n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "BLOCKED"; if (process.env.WHY) console.log("   why: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓ BLOCKED    " : "✗ GOT THROUGH"}  [${a}] ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.message); } controls.push(ok); console.log(`${ok ? "✓ WORKS      " : "✗ BROKEN     "}  [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address, now = Math.floor(Date.now() / 1000), D = 86400;
let n = 0; const P = (from, to, value, time, extra = {}) => ({ hash: "H" + (++n), time, from, to, cur: "XRP", value, issuer: null, destTag: false, ...extra });
const put = (W, p) => { if (W[p.from]) W[p.from].payments.push(p); if (W[p.to] && p.to !== p.from) W[p.to].payments.push(p); };
const review = (f, a) => (f.scores[a] || 0) >= 4;
/* an honest organization: donations come in from many donors; every week it pays its supplier, who banks at an
   exchange (so the payments carry destination tags) */
function honestOrg(ageDays = 600) { const org = A(), W = { [org]: { payments: [], funder: A(), created: now - ageDays * D } }, supplier = A();
  for (let wk = 1; wk <= 12; wk++) { for (let d = 0; d < 5; d++) put(W, P(A(), org, 300 + ((wk * 37 + d * 101) % 900), now - wk * 7 * D - d * D - 3600));
    put(W, P(org, supplier, 1800 + ((wk * 53) % 700), now - wk * 7 * D + 2 * D, { destTag: true })); }
  return { org, W }; }

await attack("framing", "A stranger sends 1 XRP to the organization an hour before each weekly supplier payment, so it looks like money in, straight out", async () => {
  const { org, W } = honestOrg(); const stranger = A();
  for (const p of [...W[org].payments].filter(p => p.from === org)) put(W, P(stranger, org, 1, p.time - 3600));
  const f = w.analyze({ now, bigVol: 1e9, wallets: W }); return f.some(x => x.id === "quick_exit"); });
await attack("framing", "A stranger sends a new organization wallet 50,000 XRP, so it looks like a brand-new wallet handling big money", async () => {
  const { org, W } = honestOrg(10); put(W, P(A(), org, 50000, now - D));
  const f = w.analyze({ now, bigVol: 20000, wallets: W }); return f.some(x => x.id === "new_and_big"); });
await attack("framing", "A stranger sends 150 payments that all start with the digit 9, so the wallet's amounts fail Benford's law", async () => {
  const { org, W } = honestOrg(); const s = A(); for (let i = 0; i < 150; i++) put(W, P(s, org, 9 + (i % 10) / 10, now - i * 3000));
  return w.analyze({ now, bigVol: 1e9, wallets: W }).some(x => x.id === "benford"); });
await attack("framing", "All three at once: the honest organization ends up marked 'needs review'", async () => {
  const { org, W } = honestOrg(10); const s = A();
  for (const p of [...W[org].payments].filter(p => p.from === org)) put(W, P(s, org, 1, p.time - 3600));
  put(W, P(A(), org, 50000, now - D)); for (let i = 0; i < 150; i++) put(W, P(s, org, 9 + (i % 10) / 10, now - i * 3000));
  return review(w.analyze({ now, bigVol: 20000, wallets: W }), org); });

await control("Real quick exit still caught: a checked charity pays a checked vendor, who sends it straight to an exchange", () => {
  const ch = A(), v = A(), ex = A(), W = { [ch]: { payments: [], funder: A(), created: now - 900 * D }, [v]: { payments: [], funder: A(), created: now - 900 * D } };
  for (let i = 0; i < 6; i++) { const t = now - (i + 1) * 9 * D; put(W, P(ch, v, 5000 + i * 77, t)); put(W, P(v, ex, 4800 + i * 70, t + 3600, { destTag: true })); }
  const f = w.analyze({ now, bigVol: 1e9, wallets: W }); return f.some(x => x.id === "quick_exit" && x.wallets.includes(v)); });
await control("Real new-vendor signal still caught: a checked charity pays a 5-day-old checked vendor 50,000 XRP", () => {
  const ch = A(), v = A(), W = { [ch]: { payments: [], funder: A(), created: now - 900 * D }, [v]: { payments: [], funder: A(), created: now - 5 * D } };
  put(W, P(ch, v, 50000, now - D)); return w.analyze({ now, bigVol: 20000, wallets: W }).some(x => x.id === "new_and_big"); });
await control("The outside money is still mentioned as a note, so a person can look", () => {
  const { org, W } = honestOrg(10); put(W, P(A(), org, 50000, now - D)); return w.analyze({ now, bigVol: 20000, wallets: W }).some(x => x.id === "new_and_big_outside"); });
const t = results.filter(v => v !== "BLOCKED").length, b = controls.filter(x => !x).length;
console.log(`\n${results.length} round-71 attacks: ${results.length - t} blocked, ${t} got through · ${controls.length} honest checks: ${controls.length - b} work`);
if (t || b) process.exitCode = 1;

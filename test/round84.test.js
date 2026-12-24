/* Round 84: the first outside review by a second AI (Dec 24, 2026). It read this page cold and ten of its attacks worked.
   The ones fixed and tested here:
   - The quick-exit check weighed a suspicious payment against everything the wallet had received, added up across ALL
     currencies. A wallet owner could first receive 20,000 units of their own worthless token and make cashing out 90
     of 100 XRP in an hour look small: the flag dropped from "needs review" to a note.
   - Payment times were read only from one field. A server answering in the newer shape gives the time in another, so
     every payment got time 0 and the checks that depend on age and timing went quiet.
   - The search for money going in circles stopped at 5 wallets; a 6-wallet circle never closed.
   - A server that answers "there is more" with empty pages kept the reader going for ever.
   The review also found the outsider-framing guard could be deleted without any test noticing.
   "BLOCKED" is good: the trick didn't work. Tested first on the page as it was. */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const w = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window;
const results = [], controls = [];
async function attack(a, n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "GOT THROUGH"; console.log("   error: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓ BLOCKED    " : "✗ GOT THROUGH"}  [${a}] ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.message); } controls.push(ok); console.log(`${ok ? "✓ WORKS      " : "✗ BROKEN     "}  [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address, now = Math.floor(Date.now() / 1000), D = 86400, EPOCH = 946684800;
let n = 0; const P = (from, to, value, time, extra = {}) => ({ hash: "H" + (++n), time, from, to, cur: "XRP", value, issuer: null, destTag: false, ...extra });
const put = (W, p) => { if (W[p.from]) W[p.from].payments.push(p); if (W[p.to] && p.to !== p.from) W[p.to].payments.push(p); };
const wallet = (ageDays = 600) => ({ payments: [], funder: A(), created: now - ageDays * D });
const flag = (f, id, a) => f.find(x => x.id === id && (!a || x.wallets.includes(a)));

/* ---------- cashing out, hidden behind a pile of worthless tokens ---------- */
/* a checked wallet receives 100 XRP from a donor nobody is checking and sends 90 on to an exchange within the hour */
function exit({ junk = 0, junkCur = "JNK", fromChecked = false } = {}) { const me = A(), donor = A(), other = A(), W = { [me]: wallet() }; if (fromChecked) W[donor] = wallet();
  for (let i = 0; i < 3; i++) { const t = now - (10 + i * 9) * D; put(W, P(donor, me, 100, t)); put(W, P(me, A(), 90, t + 3600, { destTag: true })); }
  if (junk) put(W, P(other, me, junk, now - 60 * D, { cur: junkCur, issuer: other }));
  return { me, W }; }
await attack("quick exit", "The owner first receives 20,000 units of their own worthless token, so the XRP they cash out looks like a small part of what came in", async () => { const { me, W } = exit({ junk: 20000 });
  const f = w.analyze({ now, bigVol: 1e9, wallets: W }); return !flag(f, "quick_exit", me); });
await attack("quick exit", "The same with a million units of the token", async () => { const { me, W } = exit({ junk: 1e6 }); return !flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "quick_exit", me); });
await attack("quick exit", "The same, with the token named to look like dollars", async () => { const { me, W } = exit({ junk: 50000, junkCur: "USD" }); return !flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "quick_exit", me); });
await control("Without the trick, the same cash-out is flagged for review material (not softened)", async () => { const { me, W } = exit(); const f = w.analyze({ now, bigVol: 1e9, wallets: W }); return !!flag(f, "quick_exit", me) && !flag(f, "quick_exit_outside", me); });
/* the guard itself: an honest organization that a stranger tries to frame must still only get a note */
function honestOrg() { const org = A(), W = { [org]: wallet() }, supplier = A();
  for (let wk = 1; wk <= 12; wk++) { for (let d = 0; d < 5; d++) put(W, P(A(), org, 300 + ((wk * 37 + d * 101) % 900), now - wk * 7 * D - d * D - 3600));
    put(W, P(org, supplier, 1800 + ((wk * 53) % 700), now - wk * 7 * D + 2 * D, { destTag: true })); }
  return { org, W, supplier }; }
await attack("framing guard", "A stranger sends 250 XRP an hour before each weekly supplier payment: the honest organization is marked as cashing out", async () => { const { org, W } = honestOrg(), s = A();
  for (const p of [...W[org].payments].filter(p => p.from === org)) put(W, P(s, org, 250, p.time - 3600));
  const f = w.analyze({ now, bigVol: 1e9, wallets: W }); return !!flag(f, "quick_exit", org) || !flag(f, "quick_exit_outside", org); });
await attack("framing guard", "The softened note doesn't say why it was softened", async () => { const { org, W } = honestOrg(), s = A();
  for (const p of [...W[org].payments].filter(p => p.from === org)) put(W, P(s, org, 250, p.time - 3600));
  const x = flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "quick_exit_outside", org); return !(x && x.level === "info" && /accounts nobody is checking/.test(x.detail)); });
await attack("framing guard", "The same timed payments, but from a wallet that IS being checked, are softened too", async () => { const { me, W } = exit({ fromChecked: true }); const f = w.analyze({ now, bigVol: 1e9, wallets: W }); return !flag(f, "quick_exit", me); });
await attack("framing guard", "Payments from outsiders that make up MOST of what the wallet received are softened as 'could be framing'", async () => { const { me, W } = exit(); return !!flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "quick_exit_outside", me); });

/* ---------- when a payment happened ---------- */
const pay = { TransactionType: "Payment", Account: A(), Destination: A(), Amount: "5000000" }, meta = { TransactionResult: "tesSUCCESS", delivered_amount: "5000000" };
await attack("times", "A server answers in the newer shape (time as close_time_iso, no date): every payment gets time 0", async () => w.normPayment(pay, meta, "H", "2026-12-01T12:00:00Z").time !== Math.floor(Date.parse("2026-12-01T12:00:00Z") / 1000));
await attack("times", "With both forms present, the ledger's own date isn't the one used", async () => w.normPayment({ ...pay, date: 800000000 }, meta, "H", "2026-12-01T12:00:00Z").time !== 800000000 + EPOCH);
for (const [label, iso] of [["missing", undefined], ["rubbish", "soon"], ["empty", ""]])
  await attack("times", `A payment whose time is ${label} is given a made-up time instead of 0`, async () => w.normPayment(pay, meta, "H", iso).time !== 0);
await attack("times", "A date given as text is used as a number", async () => w.normPayment({ ...pay, date: "800000000" }, meta, "H").time !== 0);
/* end to end: a brand-new wallet receiving big money from a checked wallet, read from a newer-shape server */
const fakeServer = (entries, { first = entries } = {}) => ({ request: async q => { if (q.command !== "account_tx") throw new Error("not mocked " + q.command); return { result: { transactions: q.forward ? first.slice(-5).reverse() : entries } }; } });
await attack("times", "A week-old wallet that received 50,000 XRP from the organization, read from a newer-shape server: 'brand-new wallet, big money' never fires", async () => {
  const org = A(), vendor = A(), iso = t => new Date(t * 1000).toISOString();
  const e = (from, to, xrp, t) => ({ tx_json: { TransactionType: "Payment", Account: from, Destination: to, DeliverMax: String(xrp * 1e6) }, meta: { TransactionResult: "tesSUCCESS", delivered_amount: String(xrp * 1e6) }, hash: "T" + (++n), close_time_iso: iso(t), validated: true });
  const hist = [e(org, vendor, 50000, now - 2 * D), e(A(), vendor, 20, now - 7 * D)];
  const v = await w.fetchWallet(fakeServer(hist), vendor, 1000); const W = { [vendor]: v, [org]: { payments: v.payments.filter(p => p.from === org), funder: A(), created: now - 900 * D } };
  return !(v.created === now - 7 * D && v.payments[0].time === now - 2 * D && flag(w.analyze({ now, bigVol: 20000, wallets: W }), "new_and_big", vendor)); });

/* ---------- money going in circles ---------- */
const ring = k => { const addrs = Array.from({ length: k }, A), W = Object.fromEntries(addrs.map(a => [a, wallet()])); for (let i = 0; i < k; i++) put(W, P(addrs[i], addrs[(i + 1) % k], 1000 - i * 5, now - 30 * D + i * 3600)); return { addrs, W }; };
for (const k of [6, 7, 8])
  await attack("circles", `Money passed around a circle of ${k} checked wallets and back to the start: never flagged`, async () => { const { addrs, W } = ring(k); const x = flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "circular"); return !(x && x.wallets.length === k && addrs.every(a => x.wallets.includes(a))); });
await control("A circle of 3 is still flagged", async () => { const { W } = ring(3); return !!flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "circular"); });
await control("A chain of 6 wallets that never comes back isn't a circle", async () => { const addrs = Array.from({ length: 6 }, A), W = Object.fromEntries(addrs.map(a => [a, wallet()])); for (let i = 0; i < 5; i++) put(W, P(addrs[i], addrs[i + 1], 1000, now - 30 * D + i * 3600)); return !flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "circular"); });
await attack("circles", "A web of payments so dense that looking for circles makes the page hang", async () => { const addrs = Array.from({ length: 14 }, A), W = Object.fromEntries(addrs.map(a => [a, wallet()]));
  for (const a of addrs) for (const b of addrs) if (a !== b) put(W, P(a, b, 100, now - 20 * D));
  const t0 = Date.now(), f = w.analyze({ now, bigVol: 1e9, wallets: W }); return !(Date.now() - t0 < 20000 && flag(f, "circular") && flag(f, "loop_search_cut")); });
await control("An ordinary set of wallets gets no 'search was cut short' note", async () => { const { W } = ring(6); return !flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "loop_search_cut"); });

/* ---------- a server that never stops saying "there is more" ---------- */
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r("HUNG"), ms))]);
await attack("stuck server", "The server answers every history request with an empty page and 'there is more': the reader never returns", async () => {
  let asks = 0; const c = { request: async q => { asks++; if (asks > 20000) await new Promise(r => setTimeout(r, 50)); return { result: q.forward ? { transactions: [] } : { transactions: [], marker: { ledger: 5, seq: asks } } }; } };
  const r = await within(w.fetchWallet(c, A(), 1000), 8000); return !(r !== "HUNG" && r.truncated === true && r.stuck === true && asks < 10); });
await attack("stuck server", "The server repeats the same 'there is more' marker with the same page for ever", async () => { const me = A(), from = A();
  const page = [{ tx_json: { TransactionType: "AccountSet", Account: from, date: 800000000 }, meta: { TransactionResult: "tesSUCCESS" }, hash: "S1", validated: true }];
  let asks = 0; const c = { request: async q => { asks++; if (asks > 20000) await new Promise(r => setTimeout(r, 50)); return { result: q.forward ? { transactions: [] } : { transactions: page, marker: { ledger: 5, seq: 1 } } }; } };
  const r = await within(w.fetchWallet(c, me, 1000), 8000); return !(r !== "HUNG" && r.truncated === true && asks < 10); });
await attack("stuck server", "A stuck read is reported as a complete history", async () => { const me = A(), W = { [me]: { ...wallet(), truncated: true, stuck: true, read: 0 } };
  const x = flag(w.analyze({ now, bigVol: 1e9, wallets: W }), "history_incomplete", me); return !(x && /kept answering "there is more" without sending anything new/.test(x.detail)); });
await control("An ordinary two-page history is read to the end", async () => { const me = A(), from = A();
  const e = i => ({ tx_json: { TransactionType: "Payment", Account: from, Destination: me, Amount: "5000000", date: 800000000 + i }, meta: { TransactionResult: "tesSUCCESS", delivered_amount: "5000000" }, hash: "E" + i, validated: true });
  const c = { request: async q => ({ result: q.forward ? { transactions: [e(0)] } : q.marker ? { transactions: [e(3), e(4)] } : { transactions: [e(1), e(2)], marker: { ledger: 9, seq: 2 } } }) };
  const r = await w.fetchWallet(c, me, 1000); return r.payments.length === 4 && r.truncated === false && !r.stuck; });

const t = results.filter(v => v !== "BLOCKED").length, b = controls.filter(x => !x).length;
console.log(`\n${results.length} round-84 attacks: ${results.length - t} blocked, ${t} got through · ${controls.length} honest checks: ${controls.length - b} work`);
process.exit(t || b ? 1 : 0);

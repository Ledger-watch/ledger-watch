/* Round 72: booby-trapped text on the ledger. Anything a page shows from the ledger (transaction hashes from the
   server, token names, labels) could carry web code that runs in the reader's browser. Real incidents copied:
   - Stored XSS through on-chain data shown by explorers and wallets (NFT names/metadata with script tags; token
     names crafted to break explorer pages).
   - A malicious server answering with crafted fields (see round 69). "BLOCKED" is good: nothing runs. */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const results = [], controls = [];
async function attack(a, n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "BLOCKED"; if (process.env.WHY) console.log("   why: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓ BLOCKED    " : "✗ GOT THROUGH"}  [${a}] ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.message); } controls.push(ok); console.log(`${ok ? "✓ WORKS      " : "✗ BROKEN     "}  [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address, now = Math.floor(Date.now() / 1000), D = 86400;
/* render a report with a crafted payment and report whether any injected element or handler made it into the page */
function render(mod) {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window;
  const ch = A(), v = A(), W = { [ch]: { payments: [], funder: A(), created: now - 900 * D }, [v]: { payments: [], funder: A(), created: now - 5 * D } };
  for (let i = 0; i < 12; i++) { const p = { hash: "H".repeat(64), time: now - (i + 1) * D, from: ch, to: v, cur: "XRP", value: 50000 + i * 100, issuer: null, destTag: false }; mod(p, i); W[ch].payments.push(p); W[v].payments.push(p); }
  w.report({ now, bigVol: 20000, wallets: W, labels: {} });
  const doc = w.document; return { bad: doc.querySelectorAll("#report img, #report svg, #report script, #report iframe, #report [onerror], #report [onload], #report [onclick], #report [onmouseover]").length > 0, doc };
}
await attack("injection", "The server returns a transaction 'hash' that is really HTML: \"><img src=x onerror=…>", async () => render(p => { p.hash = '"><img src=x onerror="window.pwned=1">'; }).bad);
await attack("injection", "A hash that breaks out of the link with a quote and adds a mouse-over handler", async () => render(p => { p.hash = 'x" onmouseover="window.pwned=1'; }).bad);
await attack("injection", "A token whose 20-byte name decodes to <svg onload=alert()>", async () =>
  render(p => { p.cur = "<svg onload=alert()>"; }).bad);
await attack("injection", "A javascript: link smuggled in as a transaction hash", async () => {
  const { doc } = render(p => { p.hash = "javascript:alert(1)//" + "A".repeat(43); });
  return [...doc.querySelectorAll("#report a")].some(a => /javascript:/i.test(a.getAttribute("href") || "") || /\/transactions\/javascript/i.test(a.getAttribute("href") || "")); });

await control("A real transaction hash still becomes a link to the explorer", () => {
  const { doc } = render(p => { p.hash = "AB".repeat(32); }); return [...doc.querySelectorAll("#report a")].some(a => (a.getAttribute("href") || "").endsWith("/transactions/" + "AB".repeat(32))); });
await control("Labels with quotes and ampersands show as plain text", () => {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window; const a = A();
  w.report({ now, bigVol: 1e9, wallets: { [a]: { payments: [], funder: A(), created: now - 900 * D } }, labels: { [a]: `Tom & Jerry's "Pantry"` } });
  return w.document.querySelector("#report").textContent.includes(`Tom & Jerry's "Pantry"`); });
const t = results.filter(v => v !== "BLOCKED").length, b = controls.filter(x => !x).length;
console.log(`\n${results.length} round-72 attacks: ${results.length - t} blocked, ${t} got through · ${controls.length} honest checks: ${controls.length - b} work`);
if (t || b) process.exitCode = 1;

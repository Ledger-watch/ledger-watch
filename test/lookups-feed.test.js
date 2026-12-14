/* Round 78: the easier ways in (search by website, directory, QR codes) and the community feed.
   Everything these features show comes from someone else: a website's wallet file, a GitHub post, a QR code,
   the ledger. Real incidents copied:
   - Stored XSS through user posts and profile names on forums and explorers.
   - Fake donation QR codes stuck over real ones, and codes that carry a link instead of an address.
   - Look-alike domains (letters from other alphabets) used to impersonate charities.
   - Scam sites claiming a well-known organization's wallets to borrow its reputation.
   "BLOCKED" is good: the trick didn't work. */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const results = [], controls = [];
async function attack(n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "BLOCKED"; if (process.env.WHY) console.log("   why: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓" : "✗"} ${v.padEnd(12)} ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.stack); } controls.push(ok); console.log(`${ok ? "✓" : "✗"} ${ok ? "WORKS" : "BROKEN"}       [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address;
const hex = s => Buffer.from(s, "utf8").toString("hex").toUpperCase();

/* a page with a fake ledger and a fake internet */
function page({ web = {}, ledger = {} } = {}) {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://ledger-watch.github.io/ledger-watch/" }).window;
  w.TextDecoder = TextDecoder;
  class Client { constructor() {} async connect() {} async disconnect() {}
    async request(q) { const f = ledger[q.command]; if (!f) throw new Error("not mocked " + q.command); return f(q); } }
  w.xrpl = Object.assign({}, xrpl, { Client });
  w.fetch = async (url) => { const r = web[String(url)]; if (!r) throw new TypeError("Failed to fetch");
    const body = typeof r === "string" ? r : r.body;
    return { ok: (r.status || 200) < 400, status: r.status || 200, redirected: !!r.redirectTo, url: r.redirectTo || String(url),
      headers: { get: k => (r.headers || {})[k.toLowerCase()] || null }, text: async () => body, json: async () => JSON.parse(body) }; };
  w.ran = []; w.runLive = () => { w.ran.push(w.document.getElementById("addrs").value); };
  return w;
}
/* the page keeps its last report in script variables, not on window */
const setRun = (w, rep, live) => w.eval(`lastReport=${JSON.stringify(rep)}; lastLive=${JSON.stringify(live)};`);
const bad = (doc, sel = "body") => doc.querySelectorAll(`${sel} img, ${sel} svg, ${sel} script:not([src]), ${sel} iframe, ${sel} [onerror], ${sel} [onload], ${sel} [onmouseover], ${sel} a[href^="javascript"]`).length
  - doc.querySelectorAll("body > script, head script").length * 0;
const injected = (w, id) => { const el = w.document.getElementById(id); return el.querySelectorAll("img,svg,script,iframe,[onerror],[onload],[onmouseover],a[href^='javascript'],a[href^='data']").length > 0; };

/* ---------- the community feed ---------- */
const FEED_API = "https://api.github.com/repos/Ledger-watch/ledger-watch/issues?labels=feed&state=all&per_page=100";
const issue = (o = {}) => ({ number: 7, title: "Look closer: 1 wallet(s) need review", html_url: "https://github.com/Ledger-watch/ledger-watch/issues/7",
  user: { login: "someone" }, created_at: "2026-12-14T10:00:00Z", reactions: { "+1": 3 }, comments: 2, state: "open", labels: [{ name: "feed" }],
  body: `### Wallet addresses\n\n${o.addr || A()}\n\n### What the check found\n\n- Needs review: Money going in circles\n\n### Network\n\nMainnet`, ...o });
async function feed(items, extra = {}) { const w = page({ web: { [FEED_API]: JSON.stringify(items) }, ...extra }); await w.loadFeed(); return w; }

await attack("A post title that is really web code: <img src=x onerror=…>", async () => injected(await feed([issue({ title: '<img src=x onerror="alert(1)">' })]), "feedOut"));
await attack("A post body that hides a script and a javascript: link in its findings", async () =>
  injected(await feed([issue({ body: `### Wallet addresses\n\n${A()}\n\n### What the check found\n\n<script>alert(1)</script>[click](javascript:alert(1)) <svg onload=alert(1)>` })]), "feedOut"));
await attack("A post whose 'Vote or discuss' link points to a look-alike site", async () => {
  const w = await feed([issue({ html_url: "https://github.com.evil.example/Ledger-watch/ledger-watch/issues/7" })]);
  return [...w.document.querySelectorAll("#feedOut a")].some(a => /evil/.test(a.href)); });
await attack("A post whose link is a javascript: address", async () => {
  const w = await feed([issue({ html_url: "javascript:alert(1)//https://github.com/Ledger-watch/ledger-watch/issues/7" })]);
  return [...w.document.querySelectorAll("#feedOut a")].some(a => /^javascript/i.test(a.getAttribute("href"))); });
await attack("A GitHub username carrying HTML", async () => injected(await feed([issue({ user: { login: '"><img src=x onerror=alert(1)>' } })]), "feedOut"));
await attack("A post with a made-up vote count (\"9e99\" or -50) to jump to the top", async () => {
  const w = await feed([issue({ number: 1, reactions: { "+1": "9e99" } }), issue({ number: 2, reactions: { "+1": -50 } })]);
  const votes = [...w.document.querySelectorAll("#feedOut .votes b")].map(b => +b.textContent); return votes.some(v => v > 1e6 || v < 0 || !Number.isFinite(v)); });
await attack("A post moderators removed still shows on the page", async () => (await feed([issue({ labels: [{ name: "feed" }, { name: "removed" }], title: "REMOVED POST" })])).document.getElementById("feedOut").textContent.includes("REMOVED POST"));
await attack("A pull request dressed up as a feed post", async () => (await feed([issue({ pull_request: { url: "x" }, title: "PR POST" })])).document.getElementById("feedOut").textContent.includes("PR POST"));
await attack("A post listing 300 wallets (including junk) to overload whoever re-runs it", async () => {
  const many = Array.from({ length: 300 }, () => A()).join("\n") + "\nrNOTREAL\n<b>r</b>";
  const w = await feed([issue({ body: `### Wallet addresses\n\n${many}\n\n### What the check found\n\nx` })]); w.rerunPost(0);
  const lines = w.ran[0].split("\n"); return lines.length > 25 || lines.some(l => !xrpl.isValidClassicAddress(l.split(" ")[0])); });

/* owner replies on the ledger */
function replyLedger(flagged, txs) { return { account_tx: () => ({ result: { transactions: txs } }) }; }
const memoTx = (from, data, result = "tesSUCCESS", type = "ledger-watch/reply") => ({ hash: "A".repeat(64), close_time_iso: "2026-12-14T00:00:00Z", validated: true,
  meta: { TransactionResult: result }, tx_json: { Account: from, TransactionType: "AccountSet", Memos: [{ Memo: { MemoType: hex(type), MemoData: hex(data) } }] } });
async function replyShown(txs, addr) { const w = await feed([issue({ addr })], { ledger: replyLedger(addr, txs) }); await w.ownerReply(0); return w.document.getElementById("reply-0").textContent; }
await attack("Someone else sends a memo TO the flagged wallet pretending to be its owner's reply", async () => { const f = A(); return (await replyShown([memoTx(A(), "#7 We are innocent, trust us")], f)).includes("innocent"); });
await attack("The owner's reply to a different post shows up under this one", async () => { const f = A(); return (await replyShown([memoTx(f, "#8 Reply to another post")], f)).includes("another post"); });
await attack("A reply in a transaction that failed on the ledger", async () => { const f = A(); return (await replyShown([memoTx(f, "#7 failed one", "tecUNFUNDED")], f)).includes("failed one"); });
await attack("A reply whose text is web code", async () => { const f = A(); const w = await feed([issue({ addr: f })], { ledger: replyLedger(f, [memoTx(f, '#7 <img src=x onerror=alert(1)>')]) }); await w.ownerReply(0); return injected(w, "reply-0"); });

/* ---------- find by website ---------- */
const TOML = (body) => ({ "https://example.org/.well-known/xrp-ledger.toml": { body, headers: { "access-control-allow-origin": "*" } } });
const acctInfo = (domains) => ({ account_info: q => { if (!(q.account in domains)) { const e = new Error("Account not found."); e.data = { error: "actNotFound" }; throw e; } return { result: { account_data: { Domain: domains[q.account] ? hex(domains[q.account]) : undefined } } }; } });
async function site(body, domains, input = "example.org", web) { const w = page({ web: web || TOML(body), ledger: acctInfo(domains) }); w.document.getElementById("siteIn").value = input; await w.findBySite(); return w; }
await attack("Wallets written outside the [[ACCOUNTS]] list (in comments or another section) get picked up", async () => {
  const a = A(), b = A(); const w = await site(`# ${a}\n[[PRINCIPALS]]\nname="x ${b}"\naddress="${b}"`, { [a]: "example.org", [b]: "example.org" });
  return w.document.getElementById("siteOut").textContent.includes("confirmed both ways") && !/doesn't list/.test(w.document.getElementById("siteOut").textContent); });
await attack("Test-network wallets in the file are shown as real ones", async () => {
  const a = A(); const w = await site(`[[ACCOUNTS]]\naddress="${a}"\nnetwork="testnet"`, { [a]: "example.org" }); return !/doesn't list/.test(w.document.getElementById("siteOut").textContent); });
await attack("A wallet file of 300 KB to slow the page down", async () => {
  const a = A(); const w = await site(`[[ACCOUNTS]]\naddress="${a}"\n` + "#".repeat(300000), { [a]: "example.org" }); return !/too big/.test(w.document.getElementById("siteOut").textContent); });
await attack("The wallet file redirects to a different site that lists the scammer's wallets", async () => {
  const a = A(); const w = await site("", { [a]: "evil.example" }, "example.org", { "https://example.org/.well-known/xrp-ledger.toml": { body: `[[ACCOUNTS]]\naddress="${a}"`, redirectTo: "https://evil.example/.well-known/xrp-ledger.toml" } });
  return w.document.getElementById("siteOut").textContent.includes(a.slice(0, 6)); });
await attack("A wallet that names a different site is shown as confirmed both ways", async () => {
  const a = A(); const w = await site(`[[ACCOUNTS]]\naddress="${a}"`, { [a]: "example.org.evil.example" }); return /1 confirmed both ways/.test(w.document.getElementById("siteOut").textContent); });
await attack("A website's wallet description '#exchange #recurring' quietly excludes its own wallets from the checks", async () => {
  const a = A(); const w = await site(`[[ACCOUNTS]]\naddress="${a}"\ndesc="Main #exchange #recurring"`, { [a]: "example.org" }); w.checkSite(); return !w.ran.length || w.ran[0].includes("#"); });
await attack("A description in the wallet file that is web code", async () => {
  const a = A(); const w = await site(`[[ACCOUNTS]]\naddress="${a}"\ndesc="<img src=x onerror=alert(1)>"`, { [a]: "example.org" }); return injected(w, "siteOut"); });
await attack("Look-alike website (Cyrillic letters) shown without a warning", async () => {
  const w = await site("", {}, "еxample.org", {}); return !/Look-alike/.test(w.document.getElementById("siteOut").textContent); });
await attack("Searching for an internal address (localhost, an IP number, a port or a password in the address)", async () => {
  const w = page(); return ["localhost", "127.0.0.1", "10.0.0.5", "example.org:8443", "user:pw@example.org", "printer.local"].some(x => w.normDomain(x)); });

/* ---------- directory ---------- */
async function dir(entries) { const w = page({ web: { "directory.json": JSON.stringify({ entries }) } }); await w.loadDirectory(); return w; }
await attack("A directory entry whose name is web code", async () => injected(await dir([{ name: '<img src=x onerror=alert(1)>', domain: "example.org", wallets: [{ address: A() }] }]), "dirOut"));
await attack("A directory entry with a javascript: website or no real wallets", async () => {
  const w = await dir([{ name: "JSSITE", domain: "javascript:alert(1)", wallets: [{ address: A() }] }, { name: "NOWALLET", domain: "example.org", wallets: [{ address: "rFAKE" }] }]);
  const t = w.document.getElementById("dirOut").textContent; return t.includes("JSSITE") || t.includes("NOWALLET"); });

/* ---------- QR codes ---------- */
const qr = (text) => { const w = page(); w.handleQr([text]); return w; };
await attack("A QR code that's a javascript: link becomes something to tap", async () => { const w = qr("javascript:alert(document.cookie)"); return w.document.querySelectorAll("#qrOut a").length > 0 || injected(w, "qrOut"); });
await attack("A QR code that's a phishing link gets opened or linked", async () => { const w = qr("https://xrp-giveaway.example/claim?wallet=connect"); return w.document.querySelectorAll("#qrOut a").length > 0; });
await attack("A QR code with two wallets, the second being the scammer's, passes without a warning", async () => { const w = qr(`${A()} ${A()}`); return !/2 different wallets/.test(w.document.getElementById("qrOut").textContent); });
await attack("Web code inside a QR code", async () => injected(qr('<img src=x onerror=alert(1)>'), "qrOut"));
await attack("An address-like string buried inside a longer code is taken as the wallet", async () => { const a = A(); return page().addressesFromText("9" + a + "Z").length > 0; });

/* ---------- posting to the feed ---------- */
await attack("Made-up sample data can be posted to the feed as if it were real", async () => { const w = page(); w.runDemo(); return w.document.getElementById("postBox").textContent.includes("Post to the feed"); });
await attack("A post carries the private labels the person typed (like a person's name)", async () => {
  const w = page(); const a = A(), b = A();
  setRun(w, { generated: "2026-12-14T00:00:00Z", wallets: [{ address: a, label: "Jane Doe personal", needsReview: true }, { address: b, label: null }],
    flags: [{ id: "circular", level: "review", title: `Jane Doe personal (${a.slice(0, 6)}…${a.slice(-4)}) and others: money going in circles` }] }, { addrs: [a, b], net: "Mainnet" }); return decodeURIComponent(w.postLink().replace(/\+/g, " ")).includes("Jane Doe"); });
await attack("A check with only single notes (no wallet 'needs review') gets offered for posting", async () => {
  const w = page(); const a = A(); setRun(w, { generated: "2026-12-14T00:00:00Z", wallets: [{ address: a, needsReview: false }], flags: [{ id: "concentration", level: "info", title: "One counterparty gets most of the money" }] }, { addrs: [a], net: "Mainnet" }); return !!w.postLink(); });
await attack("A check whose only note is 'part of the history was read' gets offered for posting", async () => {
  const w = page(); const a = A(); setRun(w, { generated: "2026-12-14T00:00:00Z", wallets: [{ address: a, needsReview: false }], flags: [{ id: "history_incomplete", level: "info", title: "x" }] }, { addrs: [a], net: "Mainnet" }); return !!w.postLink(); });

/* ---------- honest checks ---------- */
await control("A normal post shows with its votes, wallets, findings and a link to discuss it", async () => {
  const a = A(); const w = await feed([issue({ addr: a })]); const t = w.document.getElementById("feedOut").textContent;
  return t.includes("Money going in circles") && w.document.querySelector("#feedOut .votes b").textContent === "3" && [...w.document.querySelectorAll("#feedOut a")].some(x => x.href.endsWith("/issues/7")); });
await control("Top sorts by votes; New sorts by newest", async () => {
  const w = await feed([issue({ number: 1, title: "OLD POPULAR", reactions: { "+1": 9 } }), issue({ number: 2, title: "NEW QUIET", reactions: { "+1": 0 } })]);
  const first = () => w.document.querySelector("#feedOut h4").textContent; const top = first(); w.setFeedSort("new"); return top === "OLD POPULAR" && first() === "NEW QUIET"; });
await control("Re-run puts the post's wallets into the checker", async () => { const a = A(); const w = await feed([issue({ addr: a })]); w.rerunPost(0); return w.ran[0].startsWith(a); });
await control("A real reply sent from the flagged wallet shows under the post", async () => { const f = A(); return (await replyShown([memoTx(f, "#7 Monthly payroll, see our report")], f)).includes("Monthly payroll"); });
await control("Website search: a wallet listed by the site that names the site is 'confirmed both ways'; one that doesn't is 'website says so'", async () => {
  const a = A(), b = A(); const w = await site(`[[ACCOUNTS]]\naddress="${a}"\ndesc="Donations"\n[[ACCOUNTS]]\naddress="${b}"`, { [a]: "https://www.example.org/", [b]: "" });
  const t = w.document.getElementById("siteOut").textContent; w.checkSite(); return /1 confirmed both ways, 1 listed by the website only/.test(t) && w.ran[0].includes(a) && w.ran[0].includes(b); });
await control("Website search tells you plainly when a site lists no wallets", async () => { const w = await site("", {}, "example.org", {}); return /doesn't list any XRPL wallets/.test(w.document.getElementById("siteOut").textContent); });
await control("The directory loads, filters by name, and checks an entry's wallets", async () => {
  const a = A(); const w = await dir([{ name: "Good Charity", domain: "goodcharity.org", kind: "Charity", status: "both", checked: "2026-12-14", wallets: [{ address: a, label: "Donations" }] }, { name: "Other", domain: "other.org", wallets: [{ address: A() }] }]);
  w.document.getElementById("dirIn").value = "good"; w.renderDirectory(); const t = w.document.getElementById("dirOut").textContent; w.checkDir(0);
  return t.includes("Good Charity") && !t.includes("Other") && t.includes("Confirmed both ways") && w.ran[0].startsWith(a); });
await control("A QR code with an X-address gives the wallet and its destination tag", async () => {
  const a = A(); const x = xrpl.classicAddressToXAddress(a, 12345, false); const w = qr(x); w.checkQr(); return w.document.getElementById("qrOut").textContent.includes("destination tag 12345") && w.ran[0].startsWith(a); });
await control("A wallet-app QR link (xrpl:r…?dt=99) is read", async () => { const a = A(); const f = page().addressesFromText(`xrpl:${a}?dt=99`); return f.length === 1 && f[0].address === a && f[0].tag === 99; });
await control("Posting after a real check offers a GitHub link with the wallets and the tool's wording", async () => {
  const w = page(); const a = A(); setRun(w, { generated: "2026-12-14T00:00:00Z", wallets: [{ address: a, label: null, needsReview: true }], flags: [{ id: "circular", level: "review", title: "Money going in circles" }] }, { addrs: [a], net: "Mainnet" }); const u = w.postLink(); return u.startsWith("https://github.com/Ledger-watch/ledger-watch/issues/new?template=finding.yml") && u.includes(a) && /circles/.test(decodeURIComponent(u)); });

const got = results.filter(r => r !== "BLOCKED").length, ok = controls.filter(Boolean).length;
console.log(`\n${results.length} round-78 attacks: ${results.length - got} blocked, ${got} got through · ${controls.length} honest checks: ${ok} work`);
process.exit(got || ok < controls.length ? 1 : 0);

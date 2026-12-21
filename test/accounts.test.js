/* Round 79: "Look up any account". Deeds, treasuries, escrows, token issuers, NFTs, credentials and price feeds are
   all accounts, built by anyone. The page reads one account and says who can move it, what it holds or has promised,
   and what changed lately. Real tricks copied:
   - "multisig theater": a treasury or deed shows a signing group while its own key can still act alone;
   - takeovers that start with a quiet change of keys, then a flood of tiny payments to bury it;
   - token issuers that claim to be "black-holed" but kept a working key;
   - issuers freezing or clawing back holders' tokens, and NFT makers that can destroy what they sold;
   - text on the ledger (website, identity links, credential names) carrying HTML, links or reversed-text tricks;
   - a server that answers from an unvalidated or different ledger, or for a different account.
   "BLOCKED" is good: the trick didn't work. */
import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const results = [], controls = [];
async function attack(n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "GOT THROUGH"; console.log("   error: " + e.message); } results.push(v); console.log(`${v === "BLOCKED" ? "✓" : "✗"} ${v.padEnd(12)} ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.stack); } controls.push(ok); console.log(`${ok ? "✓" : "✗"} ${ok ? "WORKS" : "BROKEN"}       [honest] ${n}`); }
const A = () => xrpl.Wallet.generate().address;
const hex = s => Buffer.from(s, "utf8").toString("hex").toUpperCase();
const NOW = Math.floor(Date.now() / 1000) - 946684800, DAYS = n => NOW - n * 86400;
const H = i => (i.toString(16).padStart(4, "0")).repeat(16).toUpperCase();

/* a page with a fake ledger: one account, its objects, NFTs and history */
function page({ acct, data = {}, signers = null, objects = [], nfts = [], txs = [], notFound = false, info = {}, objLedger, web = {}, storage } = {}) {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://ledger-watch.github.io/ledger-watch/" }).window;
  w.TextDecoder = TextDecoder;
  if (storage) w.localStorage.setItem("lw.watch.v1", storage);
  const L = 1000;
  const ledger = {
    account_info: q => { if (notFound) { const e = new Error("actNotFound"); e.data = { error: "actNotFound" }; throw e; }
      return { result: { validated: true, ledger_index: L, account_data: { Account: q.account, Balance: "25000000", Flags: 0, OwnerCount: objects.length, Sequence: 5, ...data }, signer_lists: signers ? [signers] : [], ...info } }; },
    account_objects: q => ({ result: { ledger_index: objLedger ?? q.ledger_index, account_objects: objects } }),
    account_nfts: () => ({ result: { account_nfts: nfts } }),
    account_tx: q => { const start = q.marker || 0, page = txs.slice(start, start + 200);
      return { result: { transactions: page.map((t, i) => ({ tx_json: { date: DAYS(1), ...t.tx }, meta: { TransactionResult: t.result || "tesSUCCESS" }, hash: t.hash || H(start + i + 1), validated: true })),
        marker: start + 200 < txs.length ? start + 200 : undefined } }; },
  };
  class Client { constructor() {} async connect() {} async disconnect() {} async request(q) { const f = ledger[q.command]; if (!f) throw new Error("not mocked " + q.command); return f(q); } }
  w.xrpl = Object.assign({}, xrpl, { Client });
  w.fetch = async (url) => { const r = web[String(url)]; if (!r) throw new TypeError("Failed to fetch"); return { ok: true, status: 200, redirected: false, url: String(url), headers: { get: () => null }, text: async () => r }; };
  return w;
}
async function look(o) { const w = page(o); await w.lookupAccount(o.acct); return { w, out: w.document.getElementById("acctOut"), text: w.document.getElementById("acctOut").textContent }; }
const hasFlag = (w, id) => { const r = w.eval("lastAcct") && w.eval(`describeAccount(lastAcct.s)`); return r.flags.some(f => f.id === id); };
const injected = el => el.querySelectorAll("img,svg,script,iframe,object,embed,[onerror],[onload],[onclick]:not(button),a[href^='javascript'],a[href^='data'],a[href^='http://'],a[href*='evil']").length > 0;

/* ---------- text from the ledger is shown, never run or followed ---------- */
await attack("A website field carrying an <img onerror> runs in the page", async () => { const a = A(); const { out } = await look({ acct: a, data: { Domain: hex('<img src=x onerror="alert(1)">.com') } }); return injected(out); });
await attack("An identity record's link (javascript:) becomes clickable", async () => { const a = A(); const { out } = await look({ acct: a, objects: [{ LedgerEntryType: "DID", Account: a, URI: hex("javascript:alert(document.cookie)") }] }); return injected(out) || [...out.querySelectorAll("a")].some(x => /javascript|evil/.test(x.href)); });
await attack("A credential named with HTML is rendered as HTML", async () => { const a = A(), i = A(); const { out } = await look({ acct: a, objects: [{ LedgerEntryType: "Credential", Subject: a, Issuer: i, CredentialType: hex("<iframe src=//evil.example>"), Flags: 0x00010000 }] }); return injected(out); });
await attack("A price feed's provider name carries a script", async () => { const a = A(); const { out } = await look({ acct: a, objects: [{ LedgerEntryType: "Oracle", Owner: a, Provider: hex("<script>alert(1)</script>"), LastUpdateTime: Math.floor(Date.now() / 1000) }] }); return injected(out); });
await attack("Reversed-text characters make a website read as a different one (\"paypal\u202Emoc.live\")", async () => { const a = A(); const { text } = await look({ acct: a, data: { Domain: hex("paypal\u202Emoc.live") } }); return /[\u202a-\u202e\u2066-\u2069\u200b-\u200f]/.test(text); });
await attack("A lying server sends a \"second key\" that is HTML instead of an address", async () => { const a = A(); const { out } = await look({ acct: a, data: { RegularKey: '<img src=x onerror="alert(1)">' } }); return injected(out); });
await attack("A lying server invents an object type made of HTML", async () => { const a = A(); const { out } = await look({ acct: a, objects: [{ LedgerEntryType: "<img src=x onerror=alert(1)>", Account: a }] }); return injected(out); });
await attack("An NFT's link is turned into a clickable link", async () => { const a = A(); const { out } = await look({ acct: a, nfts: [{ NFTokenID: "00".repeat(32), Issuer: A(), Flags: 0, URI: hex("https://evil.example/claim") }] }); return [...out.querySelectorAll("a")].some(x => /evil/.test(x.href)); });
await attack("A tampered watch list (HTML in a saved key, a fake address) gets into the page", async () => {
  const a = A(); const store = JSON.stringify([{ a: "javascript:alert(1)", at: 1, net: "main" }, { a, at: 1, net: "main", fp: { exists: true, masterOff: false, rk: '<img src=x onerror=alert(1)>', q: 0, signers: [], delegates: [], flags: 0, domain: "", objects: { "<img src=x onerror=alert(2)>": "<b>9</b>" }, nfts: "<img>" } }]);
  const w = page({ acct: a, storage: store }); await w.lookupAccount(a); w.renderWatch();
  return injected(w.document.getElementById("acctOut")) || injected(w.document.getElementById("watchOut")) || w.eval("loadWatch()").length !== 1; });
await attack("A shared link #acct:<html> opens or injects something", async () => {
  const w = new JSDOM(html, { runScripts: "dangerously", url: "https://ledger-watch.github.io/ledger-watch/#acct:%3Cimg%20src=x%20onerror=alert(1)%3E" }).window; w.xrpl = xrpl; w.TextDecoder = TextDecoder;
  w.dispatchEvent(new w.Event("load")); await new Promise(r => setTimeout(r, 20)); return w.document.querySelectorAll("img,[onerror]").length > 0 || w.document.getElementById("acctIn").value !== "" || w.document.getElementById("acctOut").innerHTML !== ""; });

/* ---------- who can really move it ---------- */
await attack("A deed or treasury shows a signing group while its own key can still act alone, and nothing is flagged", async () => { const a = A(); const { w } = await look({ acct: a, signers: { SignerQuorum: 2, SignerEntries: [{ SignerEntry: { Account: A(), SignerWeight: 1 } }, { SignerEntry: { Account: A(), SignerWeight: 1 } }] } }); return !hasFlag(w, "group_optional"); });
await attack("The group is real, but a second key can still act alone, and nothing is flagged", async () => { const a = A(); const { w } = await look({ acct: a, data: { Flags: 0x00100000, RegularKey: A() }, signers: { SignerQuorum: 2, SignerEntries: [{ SignerEntry: { Account: A(), SignerWeight: 1 } }, { SignerEntry: { Account: A(), SignerWeight: 1 } }] } }); return !hasFlag(w, "group_optional"); });
await attack("One member of the signing group counts enough to act alone, and nothing is flagged", async () => { const a = A(), boss = A(); const { w } = await look({ acct: a, data: { Flags: 0x00100000 }, signers: { SignerQuorum: 3, SignerEntries: [{ SignerEntry: { Account: boss, SignerWeight: 3 } }, { SignerEntry: { Account: A(), SignerWeight: 1 } }] } }); return !hasFlag(w, "one_signer_alone"); });
await attack("A token issuer claims to be \"black-holed\" but kept a working second key: shown as \"Nobody\"", async () => { const a = A(); const { text } = await look({ acct: a, data: { Flags: 0x00100000, RegularKey: A() } }); return /Nobody/.test(text); });
await attack("An issuer looks black-holed but someone else may act for it: shown as \"Nobody\"", async () => { const a = A(); const { text } = await look({ acct: a, data: { Flags: 0x00100000 }, objects: [{ LedgerEntryType: "Delegate", Account: a, Authorize: A(), Permissions: [{ Permission: { PermissionValue: "Payment" } }] }] }); return /Nobody/.test(text); });
await attack("Someone else may act for the account, and nothing is flagged", async () => { const a = A(); const { w } = await look({ acct: a, objects: [{ LedgerEntryType: "Delegate", Account: a, Authorize: A(), Permissions: [{ Permission: { PermissionValue: "Payment" } }] }] }); return !hasFlag(w, "delegated"); });

/* ---------- what changed lately ---------- */
await attack("A second key was handed to a stranger 3 days ago, and nothing is flagged", async () => { const a = A(); const { w } = await look({ acct: a, txs: [{ tx: { TransactionType: "SetRegularKey", Account: a, RegularKey: A(), date: DAYS(3) } }] }); return !hasFlag(w, "control_changed"); });
await attack("The signing group was replaced 10 days ago, and nothing is flagged", async () => { const a = A(); const { w } = await look({ acct: a, txs: [{ tx: { TransactionType: "SignerListSet", Account: a, SignerQuorum: 1, SignerEntries: [{ SignerEntry: { Account: A(), SignerWeight: 1 } }], date: DAYS(10) } }] }); return !hasFlag(w, "control_changed"); });
await attack("A key change is buried under 1,500 tiny payments sent afterwards", async () => { const a = A(), spam = A();
  const txs = Array.from({ length: 1500 }, () => ({ tx: { TransactionType: "Payment", Account: spam, Destination: a, Amount: "1", date: DAYS(1) } })).concat([{ tx: { TransactionType: "SetRegularKey", Account: a, RegularKey: A(), date: DAYS(2) } }]);
  const { w } = await look({ acct: a, txs }); return !hasFlag(w, "control_changed"); });
await attack("A failed attempt to change keys is reported as a change", async () => { const a = A(); const { w, text } = await look({ acct: a, txs: [{ tx: { TransactionType: "SetRegularKey", Account: a, RegularKey: A(), date: DAYS(2) }, result: "tefBAD_AUTH" }] }); return hasFlag(w, "control_changed") || /second key to/.test(text); });
await attack("Someone else's transaction in the history is reported as this account changing its keys", async () => { const a = A(), b = A(); const { w } = await look({ acct: a, txs: [{ tx: { TransactionType: "SetRegularKey", Account: b, RegularKey: a, date: DAYS(2) } }] }); return hasFlag(w, "control_changed"); });
await attack("The account switched off its own key and gave power to someone else, and nothing is flagged", async () => { const a = A(); const { w } = await look({ acct: a, txs: [{ tx: { TransactionType: "DelegateSet", Account: a, Authorize: A(), Permissions: [{ Permission: { PermissionValue: "Payment" } }], date: DAYS(5) } }, { tx: { TransactionType: "AccountSet", Account: a, SetFlag: 4, date: DAYS(5) } }] }); return !hasFlag(w, "control_changed"); });
await attack("A deleted account (a dead donation page or deed) reads as \"never opened\"", async () => { const a = A(); const { w } = await look({ acct: a, notFound: true, txs: [{ tx: { TransactionType: "AccountDelete", Account: a, Destination: A(), date: DAYS(40) } }] }); return !hasFlag(w, "deleted"); });

/* ---------- what it holds ---------- */
await attack("Tokens frozen by their issuer are shown as normal", async () => { const a = A(), iss = A(); const { w } = await look({ acct: a, objects: [{ LedgerEntryType: "RippleState", LowLimit: { issuer: a, currency: "USD", value: "100" }, HighLimit: { issuer: iss, currency: "USD", value: "0" }, Balance: { value: "50" }, Flags: 0x00800000 }] }); return !hasFlag(w, "frozen_tokens"); });
await attack("Tokens deep-frozen by their issuer are shown as normal", async () => { const a = A(), iss = A(); const { w } = await look({ acct: a, objects: [{ LedgerEntryType: "RippleState", LowLimit: { issuer: iss, currency: "USD", value: "0" }, HighLimit: { issuer: a, currency: "USD", value: "100" }, Balance: { value: "-50" }, Flags: 0x02000000 }] }); return !hasFlag(w, "frozen_tokens"); });
await attack("A token balance locked by its issuer (new token type) is shown as normal", async () => { const a = A(); const { w } = await look({ acct: a, objects: [{ LedgerEntryType: "MPToken", Account: a, MPTokenIssuanceID: "00".repeat(24), MPTAmount: "5", Flags: 0x01 }] }); return !hasFlag(w, "frozen_tokens"); });
await attack("An issuer that froze ALL its tokens isn't flagged", async () => { const a = A(); const { w } = await look({ acct: a, data: { Flags: 0x00400000 } }); return !hasFlag(w, "global_freeze"); });
await attack("NFTs their maker can destroy aren't mentioned", async () => { const a = A(); const { w } = await look({ acct: a, nfts: [{ NFTokenID: "00".repeat(32), Issuer: A(), Flags: 0x0001 }] }); return !hasFlag(w, "burnable_nfts"); });
await attack("Money locked behind a secret with no way back isn't mentioned", async () => { const a = A(); const { w } = await look({ acct: a, objects: [{ LedgerEntryType: "Escrow", Account: a, Destination: A(), Amount: "5000000", Condition: "A0258020" + "00".repeat(32) + "810120" }] }); return !hasFlag(w, "escrow_forever"); });
await attack("A website the account names, but which doesn't list it back, is shown as confirmed", async () => { const a = A(); const { text } = await look({ acct: a, data: { Domain: hex("bigcharity.org") }, web: { "https://bigcharity.org/.well-known/xrp-ledger.toml": '[[ACCOUNTS]]\naddress = "' + A() + '"\n' } }); return /confirmed both ways/.test(text); });

/* ---------- a server that lies about where its answer came from ---------- */
await attack("The server answers from a ledger that isn't validated yet", async () => { const a = A(); const { text } = await look({ acct: a, info: { validated: false } }); return /Who can move it/.test(text); });
await attack("The server answers about a different account", async () => { const a = A(), other = A(); const wl = page({ acct: a, data: { Account: other } }); await wl.lookupAccount(a); return /Who can move it/.test(wl.document.getElementById("acctOut").textContent); });
await attack("The server reads what it owns from a different ledger than its keys", async () => { const a = A(); const { text } = await look({ acct: a, objLedger: 999 }); return /Who can move it/.test(text); });

/* ---------- watching for changes ---------- */
const watched = async (before, after) => { const a = A(); if (typeof before === "function") before = before(a); if (typeof after === "function") after = after(a); const w1 = page({ acct: a, ...before }); await w1.lookupAccount(a); w1.watchThis(); const saved = w1.localStorage.getItem("lw.watch.v1");
  const w2 = page({ acct: a, ...after, storage: saved }); await w2.lookupAccount(a); return w2.document.getElementById("acctOut").textContent; };
const g = (...ws) => ({ SignerQuorum: 2, SignerEntries: ws.map(x => ({ SignerEntry: { Account: x, SignerWeight: 1 } })) });
await attack("A deed's signer is swapped for a stranger (same count, same total): shown as no change", async () => { const x = A(), y = A(), z = A(); const t = await watched({ signers: g(x, y) }, { signers: g(x, z) }); return !/signing group changed/.test(t); });
await attack("A second key is added between two looks: shown as no change", async () => { const t = await watched({}, { data: { RegularKey: A() } }); return !/second key is now/.test(t); });
await attack("Someone is given power to act for it between two looks: shown as no change", async () => { const t = await watched({}, a => ({ objects: [{ LedgerEntryType: "Delegate", Account: a, Authorize: A(), Permissions: [] }] })); return !/who may act for it changed/.test(t); });

/* ---------- honest use ---------- */
await control("A plain wallet reads cleanly: its own key, its balance, nothing flagged", async () => { const a = A(); const { w, text } = await look({ acct: a }); return /its own key/.test(text) && /25 XRP/.test(text) && w.eval("describeAccount(lastAcct.s)").flags.length === 0; });
await control("A real black-holed issuer reads as \"Nobody\" (master off, second key at a no-key address)", async () => { const a = A(); const { text } = await look({ acct: a, data: { Flags: 0x00100000, RegularKey: "rrrrrrrrrrrrrrrrrrrrBZbvji" } }); return /Nobody/.test(text); });
await control("A proper group (own key off, nobody alone) shows the group and raises no group flag", async () => { const a = A(); const { w, text } = await look({ acct: a, data: { Flags: 0x00100000 }, signers: g(A(), A()) }); const f = w.eval("describeAccount(lastAcct.s)").flags.map(x => x.id); return /signatures adding up to 2/.test(text) && !f.includes("group_optional") && !f.includes("one_signer_alone"); });
await control("A key change 90 days ago is listed, but not flagged as recent", async () => { const a = A(); const { w, text } = await look({ acct: a, txs: [{ tx: { TransactionType: "SetRegularKey", Account: a, RegularKey: A(), date: DAYS(90) } }] }); return /second key to/.test(text) && !hasFlag(w, "control_changed"); });
await control("Freezing someone else's line isn't reported as this account's tokens being frozen", async () => { const a = A(), h = A(); const { w } = await look({ acct: a, objects: [{ LedgerEntryType: "RippleState", LowLimit: { issuer: a, currency: "USD", value: "0" }, HighLimit: { issuer: h, currency: "USD", value: "100" }, Balance: { value: "-50" }, Flags: 0x00400000 }] }); return !hasFlag(w, "frozen_tokens"); });
await control("A website that lists the account back is shown as confirmed both ways", async () => { const a = A(); const { text } = await look({ acct: a, data: { Domain: hex("bigcharity.org") }, web: { "https://bigcharity.org/.well-known/xrp-ledger.toml": '[[ACCOUNTS]]\naddress = "' + a + '"\n' } }); return /confirmed both ways/.test(text); });
await control("Big amounts are exact (no rounding): 123,456,789,012.345678 XRP", async () => { const a = A(); const { text } = await look({ acct: a, data: { Balance: "123456789012345678" } }); return /123,456,789,012\.345678 XRP/.test(text); });
await control("An X-address is read as the account plus its tag", async () => { const a = A(); const x = xrpl.classicAddressToXAddress(a, 77, false); const w = page({ acct: a }); await w.lookupAccount(x); const t = w.document.getElementById("acctOut").textContent; return /tag 77/.test(t) && w.eval("lastAcct.s.address") === a; });
await control("A balance change alone isn't reported as a change that matters", async () => { const t = await watched({ data: { Balance: "25000000" } }, { data: { Balance: "99000000" } }); return /nothing that matters changed/.test(t); });
await control("A shared link #acct:r… opens that account", async () => { const a = A(); const w = new JSDOM(html, { runScripts: "dangerously", url: "https://ledger-watch.github.io/ledger-watch/#acct:" + a }).window; w.TextDecoder = TextDecoder;
  let asked = null; class Client { async connect() {} async disconnect() {} async request(q) { asked = asked || q.account; if (q.command === "account_info") return { result: { validated: true, ledger_index: 5, account_data: { Account: q.account, Balance: "1", Flags: 0 } } }; return { result: { account_objects: [], account_nfts: [], transactions: [] } }; } }
  w.xrpl = Object.assign({}, xrpl, { Client }); w.dispatchEvent(new w.Event("load")); await new Promise(r => setTimeout(r, 50)); return asked === a && !w.document.getElementById("tab-acct").hidden; });

const through = results.filter(r => r !== "BLOCKED").length, broken = controls.filter(c => !c).length;
console.log(`\nRound 79 (look up any account): ${results.length} attacks: ${results.length - through} blocked, ${through} got through · ${controls.length} honest checks: ${controls.length - broken} work`);
if (through || broken) process.exit(1);

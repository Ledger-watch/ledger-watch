/* Re-checks every directory entry against its own website and the ledger, and rewrites directory.json with the result.
   Run by a maintainer before adding or refreshing entries:  node scripts/verify-directory.mjs
   An entry stays only if its website's /.well-known/xrp-ledger.toml lists at least one of its wallets.
   "both" means the website lists the wallet AND the wallet's Domain field names the website. */
import fs from "fs";
import xrpl from "xrpl";

const FILE = new URL("../directory.json", import.meta.url);
const SERVER = process.env.XRPL_SERVER || "wss://s1.ripple.com";
const dir = JSON.parse(fs.readFileSync(FILE, "utf8"));
const today = new Date().toISOString().slice(0, 10);

function hexToText(h) { try { return Buffer.from(String(h || ""), "hex").toString("utf8"); } catch { return ""; } }
function bare(d) { return String(d || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/\.$/, "").replace(/^www\./, ""); }
function tomlAddresses(txt) {
  const out = []; let sec = "";
  for (const raw of String(txt).slice(0, 262144).split(/\r?\n/)) {
    const l = raw.trim(); const h = l.match(/^(\[\[?)\s*([A-Za-z_]+)\s*\]\]?/);
    if (h) { sec = h[2].toUpperCase(); continue; }
    const m = sec === "ACCOUNTS" && l.match(/^address\s*=\s*"([^"]+)"/i); if (m && xrpl.isValidClassicAddress(m[1])) out.push(m[1]);
  }
  return out;
}
async function toml(domain) {
  for (const host of [domain, "www." + domain]) {
    try {
      const r = await fetch(`https://${host}/.well-known/xrp-ledger.toml`, { redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (r.ok && bare(new URL(r.url).hostname) === domain) return { listed: tomlAddresses(await r.text()), cors: r.headers.get("access-control-allow-origin") === "*" };
    } catch { /* try the next */ }
  }
  return { listed: [], cors: false };
}

const c = new xrpl.Client(SERVER, { timeout: 30000 }); await c.connect();
const kept = [];
for (const e of dir.entries) {
  const domain = bare(e.domain), t = await toml(domain);
  const wallets = e.wallets.filter(w => t.listed.includes(w.address));
  if (!wallets.length) { console.log(`DROP  ${domain}: its website no longer lists these wallets`); continue; }
  let both = 0;
  for (const w of wallets) {
    try { const r = await c.request({ command: "account_info", account: w.address, ledger_index: "validated" }); if (bare(hexToText(r.result.account_data.Domain)) === domain) both++; } catch { /* not on the ledger */ }
  }
  const status = both === wallets.length ? "both" : "site";
  kept.push({ ...e, domain, wallets, status, checked: today });
  console.log(`KEEP  ${domain}: ${wallets.length} wallet(s), ${both} confirmed both ways${t.cors ? "" : " (its file can't be read from other pages, so the live website search won't find it)"}`);
}
await c.disconnect();
fs.writeFileSync(FILE, JSON.stringify({ about: dir.about, updated: today, entries: kept }, null, 2) + "\n");

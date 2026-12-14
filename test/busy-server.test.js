/* Busy public servers. Public XRPL servers limit how fast one visitor can read ("rate limit: units quota
   exhausted, retry in ~9000ms"). Found in a live test: with the default settings, three busy wallets used up
   the limit in 4 seconds and the whole check stopped with an error. "BLOCKED" is good: the page waits and
   carries on instead of failing, and it still gives up on real errors. */
import fs from "fs"; import { JSDOM } from "jsdom";
const PAGE = process.env.LW_PAGE || new URL("../index.html", import.meta.url);
const html = fs.readFileSync(PAGE, "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const results = [], controls = [];
async function attack(n, fn) { let v; try { v = (await fn()) ? "GOT THROUGH" : "BLOCKED"; } catch (e) { v = "BLOCKED"; } results.push(v); console.log(`${v === "BLOCKED" ? "✓" : "✗"} ${v.padEnd(12)} [busy] ${n}`); }
async function control(n, fn) { let ok = false; try { ok = !!(await fn()); } catch (e) { console.log("   why: " + e.message); } controls.push(ok); console.log(`${ok ? "✓" : "✗"} ${ok ? "WORKS" : "BROKEN"}       [honest] ${n}`); }
const page = () => new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window;
/* a fake server that refuses the first `busy` reads with a rate-limit message */
function server(busy, msg = "rate limit: units quota (2000 per 10s) exhausted, retry in ~5ms") {
  let calls = 0; return { calls: () => calls, request: async () => { calls++; if (calls <= busy) throw new Error(msg); return { result: { transactions: [] } }; } };
}

await attack("The server says 'rate limit' on the first two reads, and the whole check stops", async () => {
  const w = page(), s = server(2); try { await w.fetchWallet(s, "r" + "1".repeat(30), 50); } catch { return true; } return false;
});
await attack("The server says it's too busy (tooBusy), and the check stops", async () => {
  const w = page(), s = server(1, "tooBusy"); try { await w.fetchWallet(s, "r" + "1".repeat(30), 50); } catch { return true; } return false;
});
await attack("A server that never stops saying 'rate limit' keeps the page waiting forever", async () => {
  const w = page(), s = server(1e9); try { await w.req(s, {}); } catch { return s.calls() > 6; } return true;
});
await attack("The server asks for a 10-minute wait, and the page freezes that long", async () => {
  const w = page(); const t = Date.now(); let left = 0;
  const realST = w.setTimeout; w.setTimeout = (f, ms) => { left = ms; return realST(f, 0); };
  await w.req(server(1, "rate limit: retry in ~600000ms"), {}); return left > 30000 || Date.now() - t > 5000;
});
await control("A real error (account not found) is reported straight away, not retried", async () => {
  const w = page(), s = server(1e9, "actNotFound"); try { await w.req(s, {}); } catch (e) { return s.calls() === 1 && /actNotFound/.test(e.message); } return false;
});
await control("After a short wait the server answers and the check carries on", async () => {
  const w = page(), s = server(2); const r = await w.req(s, { command: "account_tx" }); return s.calls() === 3 && Array.isArray(r.result.transactions);
});

const got = results.filter(r => r !== "BLOCKED").length, ok = controls.filter(Boolean).length;
console.log(`\n${results.length} busy-server attacks: ${results.length - got} blocked, ${got} got through · ${controls.length} honest checks: ${ok} work`);
process.exit(got || ok < controls.length ? 1 : 0);

import fs from "fs"; import { JSDOM } from "jsdom"; import * as xrpl from "xrpl";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const w = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" }).window;
const A = () => xrpl.Wallet.generate().address, now = Math.floor(Date.now() / 1000);
const vendors = Array.from({ length: 20 }, A), donors = Array.from({ length: 30 }, A);
let loops = 0, review = 0; const N = 500;
for (let s = 0; s < N; s++) {
  const ch = Array.from({ length: 2 + (s % 3) }, A), W = {};
  for (const c of ch) W[c] = { payments: [], funder: A(), created: now - 500 * 86400 };
  const add = (f, t, v, tm) => { const p = { hash: "H" + Math.random(), time: tm, from: f, to: t, cur: "XRP", value: v, issuer: null, destTag: false }; if (W[f]) W[f].payments.push(p); if (W[t] && t !== f) W[t].payments.push(p); };
  for (const c of ch) {
    for (let i = 0; i < 20; i++) add(donors[(Math.random() * 30) | 0], c, 50 + Math.random() * 5000, now - Math.random() * 90 * 86400);
    for (let i = 0; i < 15; i++) add(c, vendors[(Math.random() * 20) | 0], 100 + Math.random() * 3000, now - Math.random() * 90 * 86400);
  }
  // some vendors also donate to charities (local businesses), and one-way grants between charities
  for (let i = 0; i < 3; i++) add(vendors[(Math.random() * 20) | 0], ch[(Math.random() * ch.length) | 0], 200, now - 1000);
  if (Math.random() < 0.3) add(ch[0], ch[1], 1000, now - 500);
  const f = w.analyze({ now, bigVol: 1e9, labels: {}, wallets: W });
  if (f.some(x => x.id === "circular")) loops++;
  if (Object.values(f.scores).some(v => v >= 4)) review++;
}
console.log(`${N} honest groups: ${loops} with a loop note, ${review} with a wallet needing review`);

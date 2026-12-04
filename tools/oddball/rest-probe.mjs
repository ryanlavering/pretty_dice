// Rest-stability probe (docs/design/oddball-dice-design.md, "Owner pass 4"): logs every die at every finishRoll (first settle and re-throws) with its lowest face's support margin, speeds, sleep state and contact count.
// Usage: node tools/oddball/rest-probe.mjs [--throws 300] [--seed 11] [--pages 4] [ids...]   (default d7)
import { ensureServer, stopServer, launch, base } from './engine-measure.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args.splice(i, 2)[1] : d; };
const throws = opt('--throws', 300), seed = opt('--seed', 11), pages = opt('--pages', 4), ids = args.length ? args : ['d7'];
await ensureServer(); const browser = await launch();
try {
  for (const id of ids) {
    const per = Math.ceil(throws / pages), all = [], first = [];
    await Promise.all(Array.from({ length: pages }, async (_, k) => {
      const page = await browser.newPage({ viewport: { width: 700, height: 500 } });
      await page.addInitScript(() => { window.__restLog = true; });
      await page.goto(`${base}/index.html?libs=local&oddball&lite&fair=0&seed=${seed * 100 + k}&shape=custom&notation=1${id}${process.env.NOSTAB ? "&nostab" : ""}${process.env.XQ ? "&" + process.env.XQ : ""}`);
      await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90_000 });
      for (let t = 0; t < per; t++) {
        const r = await page.evaluate(() => { const pd = window.__pd, n0 = pd.restLog.length; pd.simRoll({ rerolls: 0 }); return pd.restLog.slice(n0).filter(x => x.kick == null); });
        all.push(...r); first.push(r[0]);
      }
      await page.close();
    }));
    const neg = a => a.filter(x => x.margin < 0), pct = (a, f) => (100 * a.filter(f).length / a.length).toFixed(1);
    console.log(`  first settles: at a wall ${pct(first, x => x.wall)}%, leaning (flat<0.99 or negative margin) ${pct(first, x => x.flat < .99 || x.margin < -0.004)}%, leaning at a wall ${pct(first, x => x.wall && (x.flat < .99 || x.margin < -0.004))}%, leaning away from a wall ${pct(first, x => !x.wall && (x.flat < .99 || x.margin < -0.004))}%`);
    console.log(`  first settles: void ${pct(first, x => x.void)}%, void and at a wall ${pct(first, x => x.void && x.wall)}%, void away from a wall ${pct(first, x => x.void && !x.wall)}%, at a wall ${pct(first, x => x.wall)}%`);
    console.log(`${id}: first settles ${first.length}, negative margin ${pct(first, x => x.margin < 0)}%, void ${pct(first, x => x.void)}%; all settles ${all.length}, negative margin ${pct(all, x => x.margin < 0)}%`);
    const ng = neg(all), q = (a, p) => a.length ? a.sort((x, y) => x - y)[Math.floor(p * (a.length - 1))] : NaN;
    const stat = (n, f) => `${n} p10 ${q(ng.map(f), .1).toFixed(3)} med ${q(ng.map(f), .5).toFixed(3)} p90 ${q(ng.map(f), .9).toFixed(3)}`;
    console.log('  negative-margin settles:', ng.length, '| margin', stat('', x => x.margin), '| v', stat('', x => x.v), '| w', stat('', x => x.w), '| flat', stat('', x => x.flat), '| contacts', stat('', x => x.contacts), '| asleep', pct(ng, x => x.sleep === 2) + '%', '| t', stat('', x => x.t));
  }
} finally { await browser.close(); stopServer(); }

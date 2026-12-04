// Shared fixture: a deterministic Pretty Dice page.
// - ?seed=N makes the app's own RNG (looks, throws) reproducible; Math.random is seeded too, for three.js ids and audio.
// - Each test gets a fresh browser context (empty localStorage) and loads ?libs=local (no network).
// - Any pageerror, console.error or alert/confirm dialog fails the test.
import { test as base, expect, chromium } from '@playwright/test';
import { navFor } from './nav.mjs';

export { expect };

const seedMath = seed => {   // init script: seed Math.random too (three.js ids, audio); the app's own RNG comes from ?seed=
  let a = seed >>> 0;
  Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

const watch = page => {
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
  page.on('dialog', d => { errors.push(`${d.type()}: ${d.message()}`); d.dismiss().catch(() => {}); });   // alerts mean something went wrong
  return errors;
};

const ready = async page => {
  await page.waitForFunction(() => window.__ready === true && window.__pd, null, { timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
};

/** Helpers shared by both fixtures. */
const helpers = page => ({
  page,
  nav: navFor(page),
  ready: () => ready(page),
  /** Run fn(pd, arg) in the page, where pd is window.__pd. fn is sent as source, so it cannot close over test variables. */
  run(fn, arg) {
    return page.evaluate(([src, arg]) => (0, eval)(`(${src})`)(window.__pd, arg), [fn.toString(), arg]);
  },
  /** Render one frame with the loop paused and return simple canvas statistics (no baseline needed). */
  canvasStats() {
    return page.evaluate(async () => {
      const pd = window.__pd; pd.pause(); pd.renderOnce();
      const url = pd.canvas.toDataURL('image/png'); pd.resume();
      const img = new Image(); img.src = url; await img.decode();
      const w = 160, h = Math.round(160 * img.height / img.width), c = new OffscreenCanvas(w, h), g = c.getContext('2d');
      g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data; let sum = 0, sum2 = 0, cx = 0, cy = 0, mass = 0;
      const lum = []; for (let i = 0; i < d.length; i += 4) lum.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
      const bg = lum[0];   // top-left corner is background
      lum.forEach((l, i) => { sum += l; sum2 += l * l; const dv = Math.abs(l - bg); if (dv > 12) { mass++; cx += i % w; cy += Math.floor(i / w); } });
      const n = lum.length, mean = sum / n;
      return { width: img.width, height: img.height, mean, std: Math.sqrt(sum2 / n - mean * mean), coverage: mass / n,
        centroid: mass ? [cx / mass / w, cy / mass / h] : null };
    });
  },
});

// PD-178: tests boot the app with ?lite (no MSAA, no shadow pass, no per-frame draw: swiftshader drew ~8 frames/s at ~11 cores, even for pages nobody looked at).
// __pd.renderOnce() still draws, so tests that read pixels work; a spec that needs the real render loop passes open({ lite: false }); PD_NOLITE=1 turns it off everywhere.
const LITE = process.env.PD_NOLITE ? '' : '&lite';
const SHARED_VIEWPORT = { width: 960, height: 600 };
/** Boot (or re-boot) the shared worker page: empty storage, seed 1, paused, and the booted state kept for reset(). */
const bootShared = async (page, again = false) => {
  if (again) await page.evaluate(async () => { localStorage.clear(); sessionStorage.clear(); }).catch(() => {});
  await page.goto(`/index.html?libs=local&multipoop&seed=1&fair=0${LITE}`); await ready(page);
  await page.evaluate(() => { window.__pd.pause(); window.__pdBoot = structuredClone(window.__pd.state); window.__pdGames = localStorage.getItem('prettydice.games'); window.__pdGprefs = structuredClone(window.__pd.gprefs); });
};

export const test = base.extend({
  /** Fresh page per test (empty localStorage). Call app.open() first. */
  app: async ({ page }, use) => {
    const errors = watch(page);
    const app = {
      ...helpers(page),
      errors,
      /** Load the app. query: extra URL params (string). lite: false uses the real render loop (see LITE). secret: false leaves out ?multipoop (PD-162, the code that unlocks Craps). plain: true boots with a saved look without filigree instead of a random one (the seeded Randomize may pick the scroll/deco/beads filigree, which costs 3-6 s of software-rendered canvas work on every rebuild of the dice, e.g. each Story preview rebuild and restore; use it in specs that rebuild dice a lot and do not look at the design). seed: RNG seed. storage: object written to localStorage before the first load. */
      async open({ query = '', seed = 1, storage = null, secret = true, lite = true, plain = false } = {}) {
        if (plain) storage = { 'prettydice.v1': { filigree: 'none' }, ...storage };   // see `plain` below
        await page.addInitScript(seedMath, seed);
        if (storage) await page.addInitScript(storage => {
          if (sessionStorage.getItem('pd-test-seeded')) return;   // only on the first load, so reload tests see what the app saved
          for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
          sessionStorage.setItem('pd-test-seeded', '1');
        }, storage);
        await page.goto(`/index.html?libs=local${secret ? '&multipoop' : ''}&seed=${seed}${lite ? LITE : ''}${query ? '&' + query : ''}${/fair=/.test(query) ? '' : '&fair=0'}`);   // Pass 5b: oddball specs see every approximate die (the 98% default hides unrated ones); a spec passes fair=98 (query) to test the default
        await ready(page);
      },
    };
    await use(app);
    expect(errors, 'page errors / console errors').toEqual([]);
  },

  /** One booted, paused page per worker, for tests that only drive __pd state (physics). Booting dominates test time.
   *  shared.reset(seed) exits any roll, restores every setting the page booted with and reseeds the app RNG,
   *  so each test starts from the same state whatever ran before it. Errors are still checked per test. */
  _sharedPage: [async ({}, use, workerInfo) => {
    // Its own browser process, not the worker's: a fresh page's WebGL context takes ~18 s to create in a browser that also holds
    // the paused shared page (PD-20.7). Many specs mix `shared` and `app` tests, so the projects alone cannot keep them apart.
    const browser = await chromium.launch(workerInfo.project.use.launchOptions);
    const ctx = await browser.newContext({ viewport: SHARED_VIEWPORT, deviceScaleFactor: 1, baseURL: workerInfo.project.use.baseURL });
    const page = await ctx.newPage(), errors = watch(page);
    await page.addInitScript(seedMath, 1);
    await bootShared(page);
    await use({ page, errors });
    await ctx.close(); await browser.close();
  }, { scope: 'worker' }],

  shared: async ({ _sharedPage }, use) => {
    const { page, errors } = _sharedPage; errors.length = 0;
    const shared = {
      ...helpers(page),
      errors,
      /** plain: true drops the filigree from the restored look (see open({ plain }) above): the Story preview and game restore the player's look after every build. */
      async reset(seed = 1, { plain = false } = {}) {
        // 4.1 baseline: a test that reloaded or navigated the shared page (it lost __pdBoot) or left it at another size used to leak
        // into every later test of the worker; boot it again from empty storage and put the viewport back.
        // the Games setup (game, player count, bot seats, options) lives in a module variable saved to localStorage, which pd.state
        // does not cover: a test that changed it (Liar's Dice with a bot, two-player Pig) changed the next game test's setup
        // a test that only changed the Games setup no longer forces a reboot (7 s alone, up to 30+ s under load, where it hung): put the saved
        // setup and the live gprefs object (pd.gprefs, the same object the app reads) back in place
        const booted = await page.evaluate(() => !!(window.__pdBoot && window.__pd && window.__pdGprefs)).catch(() => false);
        if (booted) await page.evaluate(() => {
          const g = window.__pd.gprefs; for (const k of Object.keys(g)) delete g[k]; Object.assign(g, structuredClone(window.__pdGprefs));
          if (window.__pdGames === null) localStorage.removeItem('prettydice.games'); else localStorage.setItem('prettydice.games', window.__pdGames);
        });
        const fresh = booted;
        // the viewport goes back first: a reboot at the previous test's phone size (and Full view) is slower and was seen to hang under load
        const vp = page.viewportSize(); if (!vp || vp.width !== SHARED_VIEWPORT.width || vp.height !== SHARED_VIEWPORT.height) await page.setViewportSize(SHARED_VIEWPORT);
        if (!fresh) await bootShared(page, true);
        // overlays a test left open (the Bag view, a die's card menu, the utility drawer, Full view) covered the next test's controls
        for (let i = 0; i < 3 && await page.locator('#bagsheet:not([hidden])').count(); i++) await page.keyboard.press('Escape');   // the app's own Escape: card menu, then the sheet
        await page.evaluate(() => { const m = document.getElementById('cardmenu'); if (m) m.hidden = true; });   // = closeMenu() (a die's menu on the mat has no Escape)
        if (await page.locator('#drawer.open').count()) await page.keyboard.press('Escape');   // the drawer closes on Escape too
        if (await page.evaluate(() => document.body.classList.contains('full'))) await page.evaluate(() => window.__pd.setFull(false));
        await page.evaluate(async ([seed, plain]) => {
          const pd = window.__pd, boot = structuredClone(window.__pdBoot); if (plain) boot.filigree = 'none'; pd.pause(); if (pd.game) pd.endGame(); if (pd.rolling) pd.exitRoll(true);
          for (const k of Object.keys(pd.state)) if (!(k in boot)) delete pd.state[k];
          Object.assign(pd.state, boot); document.getElementById('dname').value = '';   // every setting back to how the page booted
          pd.resetUiState();   // the remembered tab per room (a test that left Play on Games or Log made the next toPlay() land there; an open Bag set editor hid the set list of the next test)
          pd.reseed(seed); await pd.buildDice(); pd.applyLook();
        }, [seed, plain]);
      },
    };
    await use(shared);
    expect(errors, 'page errors / console errors').toEqual([]);
  },
});

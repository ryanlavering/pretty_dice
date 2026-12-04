// Writes test STLs of a few dice to an output folder and renders a preview PNG of each (three.js in headless chromium) so the numeral relief can be checked by eye.
// Usage: node tools/export/make-test-stls.mjs [outDir=/home/ryan/export-test] [baseUrl=http://127.0.0.1:8124]   (needs the test server: node scripts/serve.mjs 8124)
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const out = process.argv[2] || '/home/ryan/export-test', base = process.argv[3] || 'http://127.0.0.1:8124';
fs.mkdirSync(out, { recursive: true });
const jobs = [
  { id: 'd6', query: 'shape=d6', opts: {} }, { id: 'd20', query: 'shape=d20', opts: {} }, { id: 'd20-tip', query: 'shape=d20', opts: { orient: 'tip', tipFlat: true } },
  { id: 'd7-barrel', query: 'shape=d7', opts: {} },
];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const j of jobs) {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  page.on('pageerror', e => console.error('pageerror', e.message));
  await page.goto(`${base}/index.html?libs=local&seed=3&lite&fair=0&${j.query}`);
  await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90000 });
  await page.evaluate(() => { const s = window.__pd.state; s.panel = 0; s.numRaised = false; s.filigree = 'none'; s.radius = 0.04; s.numSize = 0.65; s.numRot = 0; s.d6Style = 'numbers'; s.numMark = 'underline'; });
  await page.evaluate(() => window.__pd.buildDice());
  const r = await page.evaluate(o => window.__pd.exportSolid({ ...o, stl: true }), j.opts);
  fs.writeFileSync(`${out}/${j.id}.stl`, Buffer.from(r.stl, 'base64'));
  const s = r.stats; console.log(j.id, `${s.dims.map(v => v.toFixed(1)).join('x')} mm, ${s.triangles} tris, vol ${s.volume.toFixed(0)}, cut ${s.cutVolume.toFixed(1)} mm3, ${s.orient}, ${s.ms} ms`, r.warnings.join(' | '));
  // preview: parse the STL in a plain page with three.js
  const pv = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await pv.goto(`${base}/tools/sound-audition.html`);   // any page on the server gives the origin for the module import
  const png = await pv.evaluate(async ([b64, label]) => {
    const THREE = await import('/vendor/three/build/three.module.js');
    const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), dv = new DataView(u8.buffer), n = dv.getUint32(80, true), pos = new Float32Array(n * 9);
    for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) for (let q = 0; q < 3; q++) pos[t * 9 + v * 3 + q] = dv.getFloat32(84 + t * 50 + 12 + v * 12 + q * 4, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
    const view = (cam, w, h, dist = 1.9) => { const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2a2d36);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: .6, metalness: 0, flatShading: true })); sc.add(m);
      sc.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.0)); const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(-30, -60, 80); sc.add(l);
      const bb = new THREE.Box3().setFromBufferAttribute(g.attributes.position), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()).length();
      const cm = new THREE.PerspectiveCamera(30, w / h, 1, 1000); cm.up.set(0, 0, 1); cm.position.copy(c).addScaledVector(cam, sz * dist); cm.lookAt(c); r.render(sc, cm); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(r.domElement, 0, 0); r.dispose(); return cv; };
    const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 620; const x = cv.getContext('2d');
    x.drawImage(view(new THREE.Vector3(0, 0, 1), 600, 560, 1.15), 0, 0); x.drawImage(view(new THREE.Vector3(0.6, -0.8, 0.5).normalize(), 600, 560), 600, 0);
    x.fillStyle = '#2a2d36'; x.fillRect(0, 560, 1200, 60); x.fillStyle = '#fff'; x.font = '20px sans-serif'; x.fillText(label, 14, 596);
    return cv.toDataURL('image/png');
  }, [r.stl, `${j.id}: ${s.dims.map(v => v.toFixed(1)).join(' x ')} mm, ${s.orient === 'tip' ? 'TIP DOWN (supports needed)' + (s.tipFlat ? ', 1 mm flat' : '') : 'FLAT FACE DOWN'}, ${s.triangles} tris. Left: from above, right: oblique`]);
  fs.writeFileSync(`${out}/${j.id}.png`, Buffer.from(png.split(',')[1], 'base64'));
  await pv.close(); await page.close();
}
await browser.close();

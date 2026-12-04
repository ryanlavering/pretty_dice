import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [shape, base='http://127.0.0.1:8124'] = [process.argv[2], process.argv[3]];
const out='/home/ryan/export-test/mirror-check';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await page.goto(`${base}/index.html?libs=local&seed=3&lite&fair=0&shape=${shape}`);
await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90000 });
await page.evaluate(() => { const s = window.__pd.state; s.panel = 0; s.numRaised = false; s.filigree = 'none'; s.radius = 0.04; s.numSize = 0.65; s.numRot = 0; s.d6Style = 'numbers'; s.numMark = 'underline'; });
await page.evaluate(() => window.__pd.buildDice());
const data = await page.evaluate(async () => {
  const pd = window.__pd, d = pd.dice[0], r = await pd.exportSolid({stl:true});
  const k = r.stats.k, P = r.stats.place;
  const faces = d.frames.map((f,i)=>({i, lab:d.labs[i], C:f.C.toArray().map(v=>v*k), n:f.n.toArray(), up:f.up.toArray(), r:f.r*k, cell:d.atlas.cell, col:i%d.atlas.cols,row:Math.floor(i/d.atlas.cols)})).filter(f=>f.lab!=null);
  // expected glyph: atlas cell crop
  const cv = d.atlas.bump.image; 
  return { stl:r.stl, P, faces, k, atlasURL: cv && cv.toDataURL ? cv.toDataURL() : null, cols:d.atlas.cols, rows:d.atlas.rows, cell:d.atlas.cell };
});
console.log(shape, data.faces.length, 'atlas', !!data.atlasURL);
const pv = await browser.newPage({ viewport: { width: 900, height: 700 } });
await pv.goto(`${base}/tools/sound-audition.html`);
const res = await pv.evaluate(async (data) => {
  const THREE = await import('/vendor/three/build/three.module.js');
  const u8 = Uint8Array.from(atob(data.stl), c => c.charCodeAt(0)), dv = new DataView(u8.buffer), n = dv.getUint32(80, true), pos = new Float32Array(n*9);
  for (let t=0;t<n;t++) for (let v=0;v<3;v++) for (let q=0;q<3;q++) pos[t*9+v*3+q]=dv.getFloat32(84+t*50+12+v*12+q*4,true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos,3)); g.computeVertexNormals();
  const M = new THREE.Matrix4().fromArray(data.P.rot); const sh = new THREE.Vector3(...data.P.shift);
  const rend = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); rend.setSize(300,300);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2a2d36);
  sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors:true})));
  sc.add(new THREE.HemisphereLight(0xffffff,0x444455,1.0));
  const out=[];
  let atlas=null; if (data.atlasURL){ atlas=new Image(); atlas.src=data.atlasURL; await atlas.decode(); }
  for (const f of data.faces){
    const C = new THREE.Vector3(...f.C).applyMatrix4(M).add(sh), nn = new THREE.Vector3(...f.n).transformDirection(M), up = new THREE.Vector3(...f.up).transformDirection(M);
    const col = new Float32Array(pos.length); for (let v=0; v<pos.length/3; v++){ const h = new THREE.Vector3(pos[v*3],pos[v*3+1],pos[v*3+2]).sub(C).dot(nn); const t = h > -0.02 ? 1 : h > -0.6 ? 0.1 : 0.5; col[v*3]=col[v*3+1]=col[v*3+2]=t; }
    g.setAttribute('color', new THREE.BufferAttribute(col,3)); const l = {};
    const half = f.r*1.0, cm = new THREE.OrthographicCamera(-half,half,half,-half,.1,200);
    cm.up.copy(up); cm.position.copy(C).addScaledVector(nn,30); cm.lookAt(C); rend.render(sc,cm);
    const c = document.createElement('canvas'); c.width=600; c.height=300; const x=c.getContext('2d'); x.fillStyle='#222'; x.fillRect(0,0,600,300);
    x.drawImage(rend.domElement,0,0);
    if (atlas){ const cw=atlas.width/data.cols, ch=atlas.height/data.rows; x.save(); x.fillStyle='#000'; x.fillRect(300,0,300,300); x.drawImage(atlas, f.col*cw, f.row*ch, cw, ch, 300,0,300,300); x.restore(); }
    x.fillStyle='#0f0'; x.font='16px sans-serif'; x.fillText('STL from outside (left) | app atlas cell (right) face '+f.i+' label '+f.lab, 6, 16);
    out.push([f.i,f.lab,c.toDataURL('image/png')]);
  }
  return out;
}, data);
for (const [i,lab,u] of res) fs.writeFileSync(`${out}/${shape}-f${i}-lab${lab}.png`, Buffer.from(u.split(',')[1],'base64'));
await browser.close();

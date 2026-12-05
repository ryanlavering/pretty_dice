// Solid export (docs/design/stl-3mf-export-design.md, E4/E5): the die as a watertight solid in mm. Rounded convex body (the hull of spheres buildGeometry renders), numerals and the 6/9 mark cut in as true relief
// by ONE boolean subtract. The ink is the atlas's own drawing (faceink.js drawFaceInk) re-drawn at print resolution, vectorized (export-vectorize.js), and extruded into cutters.
import * as THREE from 'three';
import { drawFaceInk } from './faceink.js';
import { PIPS, PIP_R, PIP_GAP } from './atlas.js';
import { vectorize } from './export-vectorize.js';
import { stlBytes, validateMesh } from './export-stl.js';

/** Default size (mm) by shape family. d6/d8 are across flats, d20 across flats (a common 20 mm commercial d20 is smaller than this; 22 prints numerals ~3 mm tall), read-down shapes use the standing height. Oddballs: size from the smallest face (auto). */
export const SIZE_DEFAULTS={d2:25, d4:18, d6:16, d8:16, d10:17, 'd%':17, d12:18, d20:22};
export const PRESETS={pla:{label:'PLA (FDM 0.4 mm nozzle)', depth:.6, grow:.1}, resin:{label:'Resin (SLA)', depth:.6, grow:0}};
export const defaultSizeMm=name=>SIZE_DEFAULTS[name]||null;

let MF=null;
/** The manifold-3d module, loaded on the first export only. The glue comes from the import map ('manifold-3d': CDN, vendor/ or a data: URL in the offline build); the wasm bytes from the embedded #manifold-wasm block (offline/artifact builds) or vendor/CDN. */
export function getManifold(){
  return MF||(MF=(async()=>{
    const mod=await import('manifold-3d');
    let wasmBinary; const el=typeof document!=='undefined'&&document.getElementById('manifold-wasm');
    if(el){ const bin=atob(el.textContent.trim()); wasmBinary=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) wasmBinary[i]=bin.charCodeAt(i); }
    else { let last; for(const u of ['./vendor/manifold-3d/manifold.wasm','https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.wasm']){ try{ const r=await fetch(u); if(r.ok){ wasmBinary=new Uint8Array(await r.arrayBuffer()); break; } }catch(e){ last=e; } } if(!wasmBinary) throw new Error('Cannot load the 3D export engine (manifold wasm)'+(last?': '+last.message:'')); }
    let w; try{ w=await mod.default({wasmBinary,locateFile:f=>f}); }catch(e){   // locateFile: the glue never builds a URL from import.meta.url (a data: URL in the offline build)
      if(/Content Security|CompileError|unsafe-eval/i.test(String(e&&e.message||e))) throw new Error('This page\'s security policy blocks WebAssembly, which the 3D export engine needs. Use the offline file or run the app locally to export.'); throw e; }
    w.setup(); return w;
  })().catch(e=>{ MF=null; throw e; }));
}

const SPHERE_N=24;
const sphereSamples=(c,R)=>{ const out=[]; for(let i=0;i<=SPHERE_N/2;i++){ const th=Math.PI*i/(SPHERE_N/2), st=Math.sin(th), ct=Math.cos(th); const m=(i===0||i===SPHERE_N/2)?1:SPHERE_N;
  for(let j=0;j<m;j++){ const ph=2*Math.PI*j/SPHERE_N; out.push([c[0]+R*st*Math.cos(ph),c[1]+R*st*Math.sin(ph),c[2]+R*ct]); } } return out; };

/** entry: a live die (main.js dice[i]): {frames, atlas, labs, name, faces}. o: {size (mm), depth (mm), pxPerMm, orient:'flat'|'tip', tipFlat:bool}. Returns {stl, mesh, stats, warnings, filename}. */
export async function exportSolid(entry, o={}){
  const t0=performance.now(), warnings=[], garbage=[], T=x=>(garbage.push(x),x);
  const {Manifold,CrossSection}=await getManifold();
  try{
    const {frames,atlas,labs}=entry, nF=frames.length, R=frames[0].R||0, ppm0=o.pxPerMm||24;
    // 1. body points (object units): spheres at the shrunk vertices plus the exact face corners, or the plain vertices
    const SV=new Map(); frames.forEach(f=>f.idx.forEach((v,k)=>{ if(!SV.has(v)) SV.set(v,f.pts[k].clone().addScaledVector(f.n,-R)); }));
    const raw=[]; if(R>0){ for(const c of SV.values()) raw.push(...sphereSamples([c.x,c.y,c.z],R)); frames.forEach(f=>f.pts.forEach(p=>raw.push([p.x,p.y,p.z]))); } else for(const c of SV.values()) raw.push([c.x,c.y,c.z]);
    const numbered=[...Array(nF).keys()].filter(i=>labs[i]!=null);
    const support=(n)=>{ let m=-Infinity; for(const p of raw) m=Math.max(m,p[0]*n.x+p[1]*n.y+p[2]*n.z); return m; };
    const restHeight=numbered.reduce((a,i)=>a+frames[i].C.dot(frames[i].n)+support(frames[i].n.clone().negate()),0)/Math.max(1,numbered.length);
    const minR=Math.min(...numbered.map(i=>frames[i].r));
    let size=o.size??entry.sizeMm??null, auto=false, ext=0; for(const a of raw) for(const b of raw) ext=Math.max(ext,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));   // ext: longest span of the body
    const given=!!size;
    if(!size){ const def=SIZE_DEFAULTS[entry.name]; if(def) size=def; else { size=Math.min(50,Math.max(16,3.0*restHeight/minR)); auto=true; }
      if(ext>0&&entry.name!=='d2') size=Math.min(size,34*restHeight/ext); }   // a default size also keeps the longest span (barrel length) to 34 mm
    if(entry.name==='d2'&&ext>0) size=size*restHeight/ext;   // the coin's size is its DIAMETER (the rest height is its thickness)
    const k=size/restHeight, inradiusMm=minR*k;
    if(auto&&inradiusMm<2.5) warnings.push(`Smallest face inradius is ${inradiusMm.toFixed(1)} mm at ${size.toFixed(0)} mm: numerals will be small for FDM`);
    else if(inradiusMm<3) warnings.push(`Smallest face inradius is ${inradiusMm.toFixed(1)} mm: numerals are small for FDM (3 mm or more prints well)`);
    const body=T(Manifold.hull(raw.map(p=>[p[0]*k,p[1]*k,p[2]*k])));
    const bodyVolume=body.volume();
    // 2. cutters
    const cutters=[]; let clipLoss=0, inkArea=0, clamped=false; const depth0=o.depth??PRESETS.pla.depth, grow=Math.max(0,Math.min(.5,o.grow??PRESETS.pla.grow));
    if(entry.panelOn) warnings.push('Face panels are not in this export yet: faces print flat');
    for(const i of numbered){
      const f=frames[i], inf=atlas.info[i]||{}, r=f.r*k, depth=Math.min(depth0,.25*r); if(depth<depth0-1e-9) clamped=true;
      let ppm=ppm0, s=ppm*0, S=0; { const px=f.opx*k; s=ppm*px; S=Math.ceil(atlas.cell*s); if(S>2048){ ppm*=2048/S; s=ppm*px; S=Math.ceil(atlas.cell*s); } }
      const cv=document.createElement('canvas'); cv.width=cv.height=S; const g=cv.getContext('2d',{willReadFrequently:true}); g.fillStyle='#000'; g.fillRect(0,0,S,S);
      g.translate(S/2,S/2); g.scale(s,s); g.fillStyle='#fff';
      if(atlas.layout==='pips'){ for(const [px_,py_] of PIPS[labs[i]]||[]){ g.beginPath(); g.arc(px_*PIP_GAP,-py_*PIP_GAP,PIP_R,0,7); g.fill(); } }
      else if(inf.items) drawFaceInk(g,0,0,inf.items,'#fff',atlas.cell);
      const id=g.getImageData(0,0,S,S).data, gray=new Uint8Array(S*S); for(let q=0;q<S*S;q++) gray[q]=id[q*4];
      const rings=vectorize(gray,S,S,{tol:.02*ppm}).map(rg=>rg.map(([x,y])=>[(x-S/2)/ppm,-(y-S/2)/ppm]));
      if(!rings.length) continue;
      let ink=T(new CrossSection(rings,'EvenOdd')); if(grow>0) ink=T(ink.offset(grow,'Miter',2.5)); inkArea+=ink.area();   // grow: printed numerals come out thinner than the glyph, so the cutter is inflated by this many mm per side
      const poly=f.pts.map(p=>{ const d=p.clone().sub(f.C); return [d.dot(f.right)*k,d.dot(f.up)*k]; });
      const keepIn=T(T(new CrossSection([poly],'NonZero')).offset(atlas.decals?R*k:-.2,'Round'));   // straddling numerals run on over the rounded edge: like the screen (planar projection onto the face), the cutter reaches out one corner radius and only bites where the round still stands above the cut floor
      const clip=T(ink.intersect(keepIn)); clipLoss+=ink.area()-clip.area(); if(clip.isEmpty()) continue;
      const M=[f.right.x,f.right.y,f.right.z,0, f.up.x,f.up.y,f.up.z,0, f.n.x,f.n.y,f.n.z,0, f.C.x*k,f.C.y*k,f.C.z*k,1];
      cutters.push(T(T(T(clip.extrude(depth+.5)).translate([0,0,-depth])).transform(M)));
    }
    if(clamped) warnings.push('Depth was reduced on small faces (limit: a quarter of the face inradius)');
    if(inkArea>0&&clipLoss/inkArea>.02) warnings.push(`${(100*clipLoss/inkArea).toFixed(0)}% of the numeral area lay outside the flat face and was not cut (rounded edge or straddling numeral)`);
    if(atlas.decals&&atlas.decals.length) warnings.push('Numerals that straddle an edge are cut as planar pieces on each face, so the cut fades out over the rounded edge');
    let die=body, cutVolume=0, numMan=null;
    if(cutters.length){ const all=T(Manifold.compose(cutters)); die=T(body.subtract(all)); cutVolume=bodyVolume-die.volume(); if(o.numeralBody) numMan=T(body.intersect(all)); }   // numeralBody: the removed material, for a second filament
    else warnings.push('No numerals were found to cut');
    // 3. orientation: flat face down (default) or tip down; then on the build plate (min z = 0), centred in x and y
    const orient=o.orient==='tip'?'tip':'flat'; let down, note='';
    const mm=raw.map(p=>new THREE.Vector3(p[0]*k,p[1]*k,p[2]*k));
    if(orient==='tip'){ let best=mm[0]; for(const p of mm) if(p.lengthSq()>best.lengthSq()+1e-9) best=p; down=best.clone().normalize();
      if(/barrel|sphere|coin|d2$/.test(entry.name)) note='This shape has no clear tip; the point farthest from the centre was put down (the lowest-contact orientation).'; else note='Tip down: needs supports.'; }
    else { const ar=i=>{ const f=frames[i]; let a=0; for(let q=1;q<f.pts.length-1;q++) a+=new THREE.Vector3().subVectors(f.pts[q],f.pts[0]).cross(new THREE.Vector3().subVectors(f.pts[q+1],f.pts[0])).length(); return a; };
      const void_=[...Array(nF).keys()].filter(i=>labs[i]==null); let b=-1, ba=-1; for(const i of (void_.length?void_:[...Array(nF).keys()])){ const a=ar(i); if(a>=ba-1e-9){ ba=a; b=i; } }
      down=frames[b].n.clone(); note='Flat face down (no supports needed).'; }
    const q=new THREE.Quaternion().setFromUnitVectors(down,new THREE.Vector3(0,0,-1)), Mx=new THREE.Matrix4().makeRotationFromQuaternion(q);
    let placed=T(die.transform(Array.from(Mx.elements))); let bb=placed.boundingBox();
    const shift=[-(bb.min[0]+bb.max[0])/2,-(bb.min[1]+bb.max[1])/2,-bb.min[2]]; placed=T(placed.translate(shift));
    let tipFlatDia=0, tipH=0;
    if(orient==='tip'&&o.tipFlat){ let lo=0, hi=size/3; const dia=h=>{ const cs=T(placed.slice(h)); return 2*Math.sqrt(Math.max(0,cs.area())/Math.PI); };
      for(let it=0;it<16;it++){ const mid=(lo+hi)/2; if(dia(mid)<1) lo=mid; else hi=mid; }
      const h=(lo+hi)/2; placed=T(T(placed.trimByPlane([0,0,1],h)).translate([0,0,-h])); tipFlatDia=dia(0.0005)||1; tipH=h; }
    // 4. mesh, validation, stats
    const toMesh=m=>{ const gm=m.getMesh(), np=gm.numProp, nv=gm.vertProperties.length/np, pos=new Float32Array(nv*3);
      for(let v=0;v<nv;v++){ pos[v*3]=gm.vertProperties[v*np]; pos[v*3+1]=gm.vertProperties[v*np+1]; pos[v*3+2]=gm.vertProperties[v*np+2]; } return {pos,tri:Uint32Array.from(gm.triVerts)}; };
    const mesh=toMesh(placed), pos=mesh.pos, nv=pos.length/3, val=validateMesh(mesh);
    let numMesh=null, numVal=null;
    if(numMan&&!numMan.isEmpty()){ let nm=T(T(numMan.transform(Array.from(Mx.elements))).translate(shift)); if(tipH) nm=T(T(nm.trimByPlane([0,0,1],tipH)).translate([0,0,-tipH])); numMesh=toMesh(nm); numVal=validateMesh(numMesh); if(!numVal.watertight) throw new Error('Numeral body is not watertight'); }
    let bottomArea=0; for(let t=0;t<mesh.tri.length/3;t++){ const a=mesh.tri[t*3]*3,b=mesh.tri[t*3+1]*3,c=mesh.tri[t*3+2]*3; if(pos[a+2]<1e-3&&pos[b+2]<1e-3&&pos[c+2]<1e-3){ const cr=(pos[b]-pos[a])*(pos[c+1]-pos[a+1])-(pos[b+1]-pos[a+1])*(pos[c]-pos[a]); if(cr<0) bottomArea+=-cr/2; } }
    let lowest=0; for(let v=0;v<nv;v++) if(pos[v*3+2]<1e-3) lowest++;
    if(!val.watertight) throw new Error(`Export is not watertight (${val.open} open edges, ${val.nan} NaN)`);
    if(!(val.volume>0)) throw new Error('Export has no volume');
    const name=String(entry.name||'die').replace(/[^\w%~.-]+/g,'-').replace(/%/g,'pct'), filename=`pretty-dice-${name}-${size.toFixed(0)}mm${orient==='tip'?'-tip':''}.stl`;
    const stl=stlBytes(mesh,`Pretty Dice ${entry.name} ${size.toFixed(1)}mm units=mm ${orient==='tip'?'tip down':'flat down'}`);
    const bbs=val.bbox, stats={name:entry.name, sizeMm:size, autoSize:auto, restHeight, k, depthMm:Math.min(depth0,.25*minR*k), orient, orientNote:note, tipFlat:!!(orient==='tip'&&o.tipFlat), tipFlatDia,
      triangles:val.triangles, vertices:val.vertices, bytes:stl.length, watertight:val.watertight, volume:val.volume, bodyVolume, cutVolume, bbox:bbs, dims:[bbs[1][0]-bbs[0][0],bbs[1][1]-bbs[0][1],bbs[1][2]-bbs[0][2]],
      minZ:bbs[0][2], bottomArea, lowestVertexCount:lowest, inradiusMm, cutters:cutters.length, place:{rot:Array.from(Mx.elements),shift,tipFlatCut:!!(orient==='tip'&&o.tipFlat)}, clipLoss, ms:Math.round(performance.now()-t0), faces:nF};
    if(numMesh){ stats.numeralVolume=numVal.volume; stats.numeralTriangles=numVal.triangles; }
    return {stl, mesh, numMesh, stats, warnings, filename, note};
  } finally { for(const g of garbage){ try{ g.delete(); }catch{} } }
}

// Polyhedra: vertex sets, convex hull with merged coplanar faces, the SHAPES table and opposite-face label assignment (4.1 factoring step S2).
import * as THREE from 'three';
import { PHI, V, range, signs } from './util.js';
import { makeOddballs, hullFast, parseRoundId, roundSeed, ROUND_MIN, hasRound } from './oddball.js';

/* ---------- polyhedra: vertex sets -> hull -> merged coplanar faces ---------- */
export const trapezohedron = n => {           // d10 (n=5), d14 (n=7)
  const H=1, c=Math.cos(Math.PI/n), t=H*(1-c)/(1+c), v=[V(0,H,0),V(0,-H,0)];
  for(let k=0;k<2*n;k++){const a=k*Math.PI/n; v.push(V(Math.cos(a),k%2?-t:t,Math.sin(a)));}
  return v;
};
export const dipyramid = (n,h) => { const v=[V(0,h,0),V(0,-h,0)]; for(let k=0;k<n;k++){const a=2*Math.PI*k/n; v.push(V(Math.cos(a),0,Math.sin(a)));} return v; };
export const ODDBALLS = makeOddballs(hull, trapezohedron, dipyramid);   // oddball dice (src/oddball.js); hull is hoisted
const ODDBALL_SHAPES = Object.fromEntries(ODDBALLS.map(o=>[o.id,Object.defineProperties({},{...Object.getOwnPropertyDescriptors(o),group:{value:'oddball',enumerable:true,writable:true,configurable:true}})]));   // copy with the getters intact (sphere dice size their label list lazily, isohedra pick their read direction lazily)
export const SHAPES = {
  d4:  {label:'d4',  verts:()=>[V(1,1,1),V(1,-1,-1),V(-1,1,-1),V(-1,-1,1)], labels:range(1,4)},
  d6:  {label:'d6',  verts:()=>signs(1,1,1), labels:range(1,6)},
  d8:  {label:'d8',  verts:()=>[V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),V(0,0,1),V(0,0,-1)], labels:range(1,8)},
  d10: {label:'d10', verts:()=>trapezohedron(5), labels:range(0,9)},
  d100:{label:'d%',  pair:true},
  d12: {label:'d12', verts:()=>{const i=1/PHI,o=signs(1,1,1);
        for(const a of [1,-1])for(const b of [1,-1]){o.push(V(0,a*i,b*PHI),V(a*i,b*PHI,0),V(b*PHI,0,a*i));} return o;}, labels:range(1,12)},
  d20: {label:'d20', verts:()=>{const o=[];
        for(const a of [1,-1])for(const b of [1,-1]){o.push(V(0,a,b*PHI),V(a,b*PHI,0),V(b*PHI,0,a));} return o;}, labels:range(1,20)},
  d14: {label:'d14', verts:()=>trapezohedron(7), labels:range(1,14)},
  d16: {label:'d16', verts:()=>dipyramid(8,0.9), labels:range(1,16)},
  set7:{label:'Standard 7', set:true},
  custom:{label:'Custom', set:true},
  'd12~rhombic':{id:'d12~rhombic', sides:12, read:'up', label:'d12 rhombic dodecahedron', variantOf:'d12', variant:'rhombic', family:'isohedra', group:'oddball', verts:()=>{const o=signs(1,1,1); for(const s of [2,-2]) o.push(V(s,0,0),V(0,s,0),V(0,0,s)); return o;}, labels:range(1,12)},
  ...ODDBALL_SHAPES,   // oddball dice (docs/design/oddball-dice-design.md): always registered; reached only through the More dice control or typed notation
};
Object.defineProperty(SHAPES,'rd12',{value:SHAPES['d12~rhombic'],enumerable:false});   // old id: saved looks, bags and ?shape=rd12 keep loading
export const SHAPE_ALIASES={rd12:'d12~rhombic',dreidel:'d4~dreidel',dreidelround:'d4~dreidelround'};
/** Register a rounded die on demand (docs/design/oddball-dice-design.md, "Owner pass 5a"): 'd48~round=40', 'd24~triakis=74'. Returns the id when it is a valid roundness id (100 canonicalises to the plain die), else null. */
export function registerRound(id){ const r=parseRoundId(id); if(!r||!hasRound(r.base)||r.pct<ROUND_MIN[r.base]||r.pct>99) return null; if(SHAPES[id]) return id;
  const b=SHAPES[r.base]; if(!b) return null; const o=ODDBALLS.roundSolid(id,r.base,roundSeed(b.seed,r.base,r.pct)); SHAPES[id]=Object.defineProperties({},{...Object.getOwnPropertyDescriptors(o),group:{value:'oddball',enumerable:true,writable:true,configurable:true}}); return id; }
export const canonShape=id=>{ if(typeof id==='string'&&id.includes('=')) registerRound(id); return SHAPE_ALIASES[id]||id; };   // one declarator per export: scripts/build-static.py only bundles the first name of a multi-declarator export

export function hull(verts){
  if(verts.length>90) return hullFast(verts);   // oddball truncated spheres: the O(n^4) loop below is for the small standard solids
  const eps=1e-4, n=verts.length, out=[], seen=new Set();
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
    const nr=new THREE.Vector3().subVectors(verts[j],verts[i]).cross(new THREE.Vector3().subVectors(verts[k],verts[i]));
    if(nr.lengthSq()<1e-12) continue; nr.normalize();
    let d=nr.dot(verts[i]), pos=0, neg=0;
    for(const v of verts){const s=nr.dot(v)-d; if(s>eps)pos++; else if(s<-eps)neg++;}
    if(pos&&neg) continue;
    if(pos){nr.negate(); d=-d;}
    const idx=[]; verts.forEach((v,m)=>{if(Math.abs(nr.dot(v)-d)<=eps) idx.push(m);});
    const key=idx.join(','); if(seen.has(key)) continue; seen.add(key);
    const c=new THREE.Vector3(); idx.forEach(m=>c.add(verts[m])); c.multiplyScalar(1/idx.length);
    const e1=new THREE.Vector3().subVectors(verts[idx[0]],c).normalize(), e2=new THREE.Vector3().crossVectors(nr,e1);
    idx.sort((a,b)=>{const pa=new THREE.Vector3().subVectors(verts[a],c),pb=new THREE.Vector3().subVectors(verts[b],c);
      return Math.atan2(pa.dot(e2),pa.dot(e1))-Math.atan2(pb.dot(e2),pb.dot(e1));});
    out.push({n:nr, d, idx:[...idx], pts:idx.map(m=>verts[m].clone())});
  }
  return out;
}

export function assignLabels(faces, labels, rng){
  const N=faces.length, out=Array(N).fill(null); let lo=0, hi=N-1;
  for(let i=0;i<N;i++){
    if(out[i]!==null) continue;
    const j=faces.findIndex((f,m)=>m!==i&&out[m]===null&&f.n.dot(faces[i].n)<-0.999);
    if(j>=0){out[i]=labels[lo++]; out[j]=labels[hi--];} else out[i]=labels[lo++];
  }
  return out;
}


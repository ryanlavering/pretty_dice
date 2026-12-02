// Oddball dice (docs/design/oddball-dice-design.md): fair polyhedra from point-group orbits, long dice with pointed ends, the coin, and the ODDBALLS registry.
import * as THREE from 'three';
import { V, range } from './util.js';

/* ---------- point groups as closed sets of 3x3 matrices (row-major arrays of 9) ---------- */
const mul=(a,b)=>{ const o=new Array(9); for(let r=0;r<3;r++)for(let c=0;c<3;c++) o[r*3+c]=a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]; return o; };
export const axisRot=(ax,ang)=>{ const [x,y,z]=new THREE.Vector3(...ax).normalize().toArray(), c=Math.cos(ang), s=Math.sin(ang), t=1-c;
  return [t*x*x+c,t*x*y-s*z,t*x*z+s*y, t*x*y+s*z,t*y*y+c,t*y*z-s*x, t*x*z-s*y,t*y*z+s*x,t*z*z+c]; };
export const rotX=a=>axisRot([1,0,0],a);
export const rotY=a=>axisRot([0,1,0],a);
export const rotZ=a=>axisRot([0,0,1],a);
const mkey=m=>m.map(x=>Math.round(x*1e6)+0).join(',');
export function closeGroup(gens){
  const I=[1,0,0,0,1,0,0,0,1], all=new Map([[mkey(I),I]]); let frontier=[I];
  while(frontier.length){ const next=[];
    for(const m of frontier) for(const g of gens){ const p=mul(g,m), k=mkey(p); if(!all.has(k)){ all.set(k,p); next.push(p); } }
    frontier=next; }
  return [...all.values()];
}
const PHI=(1+Math.sqrt(5))/2, TWO_PI=Math.PI*2;
export const withInversion=G=>[...G,...G.map(m=>m.map(x=>-x))];
const memo=(f)=>{ const c=new Map(); return k=>{ if(!c.has(k)) c.set(k,f(k)); return c.get(k); }; };
const GROUPS={
  T:()=>closeGroup([axisRot([1,1,1],TWO_PI/3),rotZ(Math.PI)]),
  O:()=>closeGroup([axisRot([1,1,1],TWO_PI/3),rotZ(Math.PI/2)]),
  I:()=>closeGroup([axisRot([1,1,1],TWO_PI/3),rotZ(Math.PI),axisRot([0,1,PHI],TWO_PI/5)]),
};
export const group=memo(name=>name.endsWith('h')?withInversion(GROUPS[name[0]]()):GROUPS[name]());   // 'T' 'O' 'I' and the full groups 'Th' 'Oh' 'Ih'

/** Orbit of a unit seed direction under G (deduped). */
export function orbit(G, seed){
  const s=new THREE.Vector3(...seed).normalize(), out=new Map();
  for(const m of G){ const p=new THREE.Vector3(m[0]*s.x+m[1]*s.y+m[2]*s.z,m[3]*s.x+m[4]*s.y+m[5]*s.z,m[6]*s.x+m[7]*s.y+m[8]*s.z), k=p.toArray().map(x=>Math.round(x*1e5)+0).join(','); if(!out.has(k)) out.set(k,p); }
  return [...out.values()];
}
/** The solid whose face normals are the orbit of seed under G: vertices are the polar dual of hull(orbit), n/d per hull face. */
export const orbitSolid=(hull,G,seed)=>hull(orbit(G,seed)).map(f=>f.n.clone().multiplyScalar(1/f.d));

/* ---------- static stability ---------- */
/** Indices of faces a body can rest on: the foot of the perpendicular from the centre of mass falls inside the polygon. */
export function stableFaces(verts, faces, com=null){
  if(!com){ com=new THREE.Vector3(); let W=0; for(const f of faces){ const p0=f.pts[0]; for(let k=1;k<f.pts.length-1;k++){ const a=f.pts[k],b=f.pts[k+1], vol=Math.abs(p0.dot(new THREE.Vector3().crossVectors(a,b)))/6; com.add(p0.clone().add(a).add(b).multiplyScalar(vol/4)); W+=vol; } } if(W>1e-12) com.multiplyScalar(1/W); }
  const out=[];
  faces.forEach((f,i)=>{
    const foot=com.clone().addScaledVector(f.n,f.d-f.n.dot(com)), P=f.pts; let inside=true;
    for(let k=0;k<P.length&&inside;k++){ const a=P[k], b=P[(k+1)%P.length]; if(new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(foot,a)).dot(f.n)<-1e-9) inside=false; }
    if(inside) out.push(i);
  });
  return out;
}

/* ---------- long die (odd N): regular N-gon prism, pointed ends of void faces ---------- */
export function longDie(n){
  const a=Math.cos(Math.PI/n), L=1.6, h=Math.max(1.5*a*a/L,.35), v=[V(0,0,L+h),V(0,0,-(L+h))];
  for(const z of [L,-L]) for(let k=0;k<n;k++){ const t=TWO_PI*k/n; v.push(V(Math.cos(t),Math.sin(t),z)); }
  return v;
}
const isSide=f=>Math.abs(f.n.z)<1e-6;
const sideOrder=faces=>faces.map((f,i)=>i).filter(i=>isSide(faces[i])).sort((p,q)=>Math.atan2(faces[p].n.y,faces[p].n.x)-Math.atan2(faces[q].n.y,faces[q].n.x));
/** Side faces 1..n by azimuth, caps null. */
export function longLabels(faces){ const out=Array(faces.length).fill(null); sideOrder(faces).forEach((i,k)=>{ out[i]=k+1; }); return out; }
/** Per face: the two numbers printed near its long edges. Edge E_m (between side faces m and m+1) is on top when face m-(n-1)/2 is down, so it shows that face's value.
 *  ang is the direction from the face centre to the edge in buildGeometry's UV basis for layout 'edges' (up = +z, right = z x n = increasing azimuth). */
export function longEdges(faces){
  const ord=sideOrder(faces), n=ord.length, out=Array(faces.length).fill(null), val=m=>((m-(n-1)/2)%n+n)%n+1;
  ord.forEach((i,k)=>{ out[i]=[{txt:val(k),ang:0},{txt:val((k-1+n)%n),ang:180}]; });
  return out;
}

/* ---------- coin (d2): 24-gon, t/D = 0.1, 30 degree rim bevel; caps 1 and 2, rim faces void ---------- */
export function coin(){
  const R=1, half=.1, R0=R-half/Math.tan(Math.PI/6), v=[], N=24;
  for(let k=0;k<N;k++){ const t=TWO_PI*k/N; v.push(V(R0*Math.cos(t),R0*Math.sin(t),half),V(R0*Math.cos(t),R0*Math.sin(t),-half),V(R*Math.cos(t),R*Math.sin(t),0)); }
  return v;
}
export const coinLabels=faces=>faces.map(f=>f.n.z>.99?1:f.n.z<-.99?2:null);

/* ---------- registry ---------- */
/** The Phase 0 registry. hull and trapezohedron come from polyhedra.js (passed in: the src/ bundler allows no import cycles). */
export function makeOddballs(hull, trapezohedron){
  const keep=f=>{ let c; return ()=>(c||(c=f())).map(v=>v.clone()); };   // main scales vertices in place: hand out copies
  const solid=(id,label,family,G,seed,read='up')=>({id,sides:+id.slice(1),label,family,read,verts:keep(()=>orbitSolid(hull,group(G),seed)),labels:null});
  const long=n=>({id:'d'+n,sides:n,label:'d'+n,family:'long',read:'down',layout:'edges',verts:keep(()=>longDie(n)),labels:range(1,3*n),labelFaces:longLabels,edgeNumbers:longEdges});
  const list=[
    {id:'d2',sides:2,label:'d2 coin',family:'coin',read:'up',verts:keep(coin),labels:range(1,50),labelFaces:coinLabels},
    long(3), long(5), long(7),
    {id:'d18',sides:18,label:'d18 trapezohedron',family:'trapezohedron',read:'up',verts:keep(()=>trapezohedron(9)),labels:range(1,18)},
    solid('d24','d24 deltoidal','catalan','Oh',[1,1,1+Math.SQRT2]),
    solid('d30','d30 rhombic','catalan','Ih',[0,0,1]),
    solid('d120','d120 disdyakis','catalan','Ih',[1,2.1,3.7]),
  ];
  list.forEach(o=>{ if(!o.labels) o.labels=range(1,o.sides); });
  return list;
}

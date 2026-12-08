import * as C from '../../vendor/cannon-es/dist/cannon-es.js';
const CANNON=C; const _w=console.warn; console.warn=()=>{};
// brute-force convex hull -> faces (CCW seen from outside)
function hullFaces(P){
  const faces=new Map(); const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const n=P.length;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
    let nr=cr(sub(P[j],P[i]),sub(P[k],P[i])); const l=Math.hypot(...nr); if(l<1e-9) continue; nr=nr.map(x=>x/l); const d=dot(nr,P[i]);
    let pos=0,neg=0; for(const q of P){ const s=dot(nr,q)-d; if(s>1e-7) pos++; else if(s<-1e-7) neg++; }
    if(pos&&neg) continue; const out=pos?nr.map(x=>-x):nr, dd=pos?-d:d;
    const key=out.map(x=>x.toFixed(4)).join(',')+'|'+dd.toFixed(4);
    if(!faces.has(key)) faces.set(key,{n:out,d:dd,idx:P.map((q,m)=>Math.abs(dot(out,q)-dd)<1e-6?m:-1).filter(m=>m>=0)});
  }
  return [...faces.values()].map(f=>{ const c=f.idx.reduce((a,m)=>[a[0]+P[m][0]/f.idx.length,a[1]+P[m][1]/f.idx.length,a[2]+P[m][2]/f.idx.length],[0,0,0]);
    const u=sub(P[f.idx[0]],c), ul=Math.hypot(...u), U=u.map(x=>x/ul), W=cr(f.n,U);
    f.idx.sort((a,b)=>{ const pa=sub(P[a],c), pb=sub(P[b],c); return Math.atan2(dot(pa,W),dot(pa,U))-Math.atan2(dot(pb,W),dot(pb,U)); });
    const q0=P[f.idx[0]],q1=P[f.idx[1]],q2=P[f.idx[2]]; if(dot(cr(sub(q1,q0),sub(q2,q1)),f.n)<0) f.idx.reverse(); return f; });
}
export function dreidel(a=.6,h=.8,p=.5,tip=.04,stemL=.5,stemR=.09){
  const P=[]; for(const sx of [-1,1])for(const sz of [-1,1]){ P.push([sx*a,h,sz*a],[sx*a,0,sz*a],[sx*tip,-p,sz*tip]); }
  const V1=4*a*a*h, V2=4*a*a*p/3, V3=Math.PI*stemR*stemR*stemL, yc=(V1*(h/2)+V2*(-p/4)+V3*(h+stemL/2))/(V1+V2+V3); P.forEach(q=>{ q[1]-=yc; });
  const S=[]; for(let k=0;k<8;k++){ const t=k*Math.PI/4; for(const y of [h,h+stemL]) S.push([stemR*Math.cos(t),y-yc,stemR*Math.sin(t)]); }   // origin at the centre of mass of block + point
  const faces=hullFaces(P), sfaces=hullFaces(S); return {P,faces,yc,S,sfaces};
}
export function run({omega,tilt,damp,seed,dt=1/60,a=.6,h=.8,p=.5,tip=.04,noStem=false,maxT=40,fric=.2,g=34,log=false}){
  let s=seed>>>0; const rnd=()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; };
  const {P,faces,yc,S,sfaces}=dreidel(a,h,p,tip);
  const world=new CANNON.World({gravity:new CANNON.Vec3(0,-g,0)}); world.allowSleep=true;
  const mat=new CANNON.Material('m'), dm=new CANNON.Material('d'); world.addContactMaterial(new CANNON.ContactMaterial(dm,mat,{friction:fric,restitution:.1}));
  const fl=new CANNON.Body({mass:0,material:mat,shape:new CANNON.Plane()}); fl.quaternion.setFromEuler(-Math.PI/2,0,0); world.addBody(fl);
  const verts=P.map(q=>new CANNON.Vec3(...q)); const shape=new CANNON.ConvexPolyhedron({vertices:verts,faces:faces.map(f=>f.idx)});
  const b=new CANNON.Body({mass:1,material:dm,shape,angularDamping:damp,linearDamping:.04,sleepSpeedLimit:.1,sleepTimeLimit:1});
  if(!noStem) b.addShape(new CANNON.ConvexPolyhedron({vertices:S.map(q=>new CANNON.Vec3(...q)),faces:sfaces.map(f=>f.idx)}));
  const az=rnd()*6.283; b.position.set(0,p+yc+.4,0); b.quaternion.setFromEuler(tilt*Math.cos(az),0,tilt*Math.sin(az));
  b.angularVelocity.set(0,omega*(rnd()<.5?1:-1),0); world.addBody(b);
  let t=0, fallT=null, upright=0, maxTravel=0;
  while(t<maxT){ world.step(dt); t+=dt; 
    // body frame: tip at local y=-p. axis tilt from vertical:
    const ay=new CANNON.Vec3(0,1,0); const ax=b.quaternion.vmult(ay); const tiltNow=Math.acos(Math.min(1,ax.y));
    if(log&&Math.abs(t*10-Math.round(t*10))<dt*5) console.log(t.toFixed(1),tiltNow.toFixed(2),b.angularVelocity.length().toFixed(1),b.position.y.toFixed(2));
    if(fallT===null&&tiltNow>1.2) fallT=t; maxTravel=Math.max(maxTravel,Math.hypot(b.position.x,b.position.z));
    if(b.sleepState===CANNON.Body.SLEEPING) break; }
  // up face: among faces with side normals (|n.y|<.3), the one with largest world y
  let best=-2,bi=-1; faces.forEach((f,i)=>{ if(Math.abs(f.n.y)>.3) return; const wn=b.quaternion.vmult(new CANNON.Vec3(...f.n)); if(wn.y>best){best=wn.y;bi=i;} });
  const rest=b.quaternion.vmult(new CANNON.Vec3(0,1,0));
  return {t,maxTravel,travel:Math.hypot(b.position.x,b.position.z),fallT,face:bi,flat:best,axisY:rest.y,sleeping:b.sleepState===CANNON.Body.SLEEPING,y:b.position.y};
}
if(process.argv[2]==='one'){ console.log(run({omega:+process.argv[3]||80,tilt:.05,damp:+process.argv[4]||.1,seed:1,log:true})); }

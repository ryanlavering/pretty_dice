// Numerals that straddle an edge (docs/design/oddball-dice-design.md, "Straddling numerals"): on barrel, gem and gum dice the numeral for a result sits ON the edge (or vertex) where faces meet, so part of the glyph lies on each adjoining face and it reads as one numeral across the bend.
// A numeral is a flat DECAL: a glyph on a plane through its anchor with normal n; every face the glyph overlaps shows the orthographic projection of the decal onto that face (one affine map per face, see decalPieces), so the pieces line up by construction for any number of faces.
import * as THREE from 'three';
import { ambiguousLabels } from './faceink.js';
import { antipode, faceFrame, numBox, NUM_CAP, NUM_MARGIN, NUM_GAP } from './oddball.js';

export const STRADDLE_FAMILIES=new Set(['odd','long','tuned']);   // registry families whose numerals straddle edges (the solids keep one numeral inside its face)
export const TILT_MAX=58*Math.PI/180;                              // a face tilted more than this from the decal plane would distort the glyph too much: it is left out of the union
export const MIN_REL=.4;                                           // a straddling numeral must have a cap height of at least this many inradii of its face, or that value keeps the in-face numerals
export const DECAL_CAP=.4;                                         // a straddling numeral is at most this fraction of the extent (2 x inradius) of a typical numbered face: cap height <= 2 x .4 x median inradius = .8 inradii
export const DECAL_SMALL_EXP=3;
export const DECAL_BIG_MAX=3.5;                 // Size slider -> glyph scale: numSize/.65 above the default (at most DECAL_BIG_MAX), (numSize/.65)^3 below it, so the slider minimum (.45) prints at a third of the default
export function decalScale(numSize){ const k=numSize/.65; return k>=1?Math.min(DECAL_BIG_MAX,k):Math.pow(k,DECAL_SMALL_EXP); }
export const ROOM_OUTLIER=.5;
export const DISC_MOVE=.25;   // a numeral may sit up to this fraction of its face inradius away from q, the spot above the centre of mass when the die rests on the face (owner 2026-12-10); a decal there may lie on one face only
const GRID=9, V3=THREE.Vector3, CELL_FIT=1.5;   // CELL_FIT: a piece must stay within this many inradii of its face centre (the atlas cell holds about 1.6 at the default Number size)

const inPoly=(poly,x,y,sg)=>{ for(let k=0;k<poly.length;k++){ const a=poly[k], b=poly[(k+1)%poly.length]; if(sg*((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))<-1e-7) return false; } return true; };
const area2=poly=>{ let s=0; for(let k=0;k<poly.length;k++){ const a=poly[k], b=poly[(k+1)%poly.length]; s+=a[0]*b[1]-b[0]*a[1]; } return s; };

/** Decal frame for the numeral of face i at anchor A with normal nd: up = the numeral's top (the up-slope, -n_i projected on the plane; a flat top uses the die's long axis), right = up x nd (as buildGeometry's face frames). */
function decalFrame(nd,ni){
  let up=ni.clone().negate(); up.addScaledVector(nd,-up.dot(nd));
  if(up.length()<.25){ up=new V3(0,0,1).addScaledVector(nd,-nd.z); if(up.length()<.25) up=new V3(1,0,0).addScaledVector(nd,-nd.x); }
  up.normalize(); return {up,right:new V3().crossVectors(up,nd)};
}

/** Plan the straddling numerals of a read-down die. faces = hull faces (unrounded), labs = value per face (null = no numeral). Returns {decals, fallback, hDie}:
 *  decals[k] = {txt,i,A,n,up,right,h,faces,tilt,rel} (A, n, up, right: arrays; h = cap height in world units; faces = the face indices the glyph box (with margin) overlaps; tilt = largest face tilt in degrees; rel = h / the largest inradius at the antipode);
 *  fallback = values that could not straddle (no feasible edge anchor with a readable size): those keep their in-face numerals. */
export function straddlePlan(faces,labs,scale=1,gs=1,font=null){
  const sc=Math.max(1,scale||1), CF=CELL_FIT*Math.min(1,gs||1);   // CF: an atlas cell holds ~1.6 x the geometry scale gs of face inradii, so below the default Size the pieces must stay nearer the face centre   // the Size setting prints decals at sc x the planned height (main.js numScale): plan the glyph box at that size, so a bigger numeral never spills past the faces it was fitted to (it was clipped flat at the face edge, owner 2026-12-08)
  const fr=faces.map(f=>{ try{ return faceFrame(f); }catch(e){ return {r:.3}; } }), numbered=faces.map((f,j)=>labs[j]!=null);
  const amb=ambiguousLabels(labs), out=[], fallback=[], work=[], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const FJ=faces.map((g,j)=>{ const f=fr[j]; return numbered[j]&&f.C?{n:g.n.toArray(),d:g.n.dot(g.pts[0]),C:f.C.toArray(),rt:f.right.toArray(),up:f.up.toArray(),r:f.r}:null; });
  const rs=fr.filter((x,j)=>numbered[j]).map(x=>x.r).sort((a,b)=>a-b), capDie=DECAL_CAP*2*(rs.length?rs[(rs.length-1)>>1]:1), rooms=[];
  /* The largest cap height h (before the Size factor sc) at which the numeral for face i still fits INSIDE a face at q, the spot above the centre of mass, or up to DISC_MOVE x the inradius from it: its box (numBox, with NUM_MARGIN, turned to the up-slope) must lie within the face polygon. This is the room of the in-face print. */
  const inRoom=(i,q,hits,rref,txt)=>{ const ul=amb.has(txt), ni=faces[i].n; let best=0;
    for(const j of hits){ if(!numbered[j]||!FJ[j]) continue; const F=fr[j], nj=faces[j].n; let u=ni.clone().negate(); u.addScaledVector(nj,-u.dot(nj)); if(u.length()<.25) u=F.up.clone(); u.normalize();
      const ux=[u.dot(F.right),u.dot(F.up)], ax=[ux[1],-ux[0]], poly=faces[j].pts.map(p=>[p.clone().sub(F.C).dot(F.right),p.clone().sub(F.C).dot(F.up)]), sg=area2(poly)>=0?1:-1;
      const edges=poly.map((a,k)=>{ const b=poly[(k+1)%poly.length], dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1; return [-sg*dy/L,sg*dx/L,a]; }), qd=q.clone().sub(F.C), q2=[qd.dot(F.right),qd.dot(F.up)], spots=[[0,0]];
      for(const rho of [.5,1]) for(let t=0;t<8;t++){ const a=t*Math.PI/4; spots.push([DISC_MOVE*rho*rref*Math.cos(a),DISC_MOVE*rho*rref*Math.sin(a)]); }
      const fits=h=>{ const {hw,hh}=numBox(txt,h*sc,ul,font), mg=NUM_MARGIN*rref; for(const sp of spots){ const cx=q2[0]+sp[0], cy=q2[1]+sp[1]; let ok=true;
          for(const [p0,p1] of [[-1,-1],[1,-1],[1,1],[-1,1]]){ const X=cx+p0*hw*ax[0]+p1*hh*ux[0], Y=cy+p0*hw*ax[1]+p1*hh*ux[1]; for(const [nx,ny,a] of edges) if((X-a[0])*nx+(Y-a[1])*ny<mg){ ok=false; break; } if(!ok) break; }
          if(ok) return true; } return false; };
      let lo=0, hi=capDie; if(fits(hi)) lo=hi; else for(let it=0;it<14;it++){ const mid=(lo+hi)/2; if(fits(mid)) lo=mid; else hi=mid; }
      best=Math.max(best,lo); }
    return best; };
  faces.forEach((f,i)=>{ if(labs[i]==null) return;
    const {q,hits}=antipode(faces,i), ni=f.n, rref=Math.max(...hits.map(h=>fr[h].r)), capH=NUM_CAP*rref, txt=String(labs[i]);
    const inR=inRoom(i,q,hits,rref,txt);
    { const nh=hits.filter(h=>numbered[h]); if(nh.length===1&&fr[nh[0]].C&&q.distanceTo(fr[nh[0]].C)<.03*fr[nh[0]].r){ const back=antipode(faces,nh[0]).hits.filter(h=>numbered[h]); if(back.length===1&&back[0]===i&&fr[i].C&&antipode(faces,nh[0]).q.distanceTo(fr[i].C)<.03*fr[i].r){ rooms.push(inR); fallback.push(labs[i]); return; } } }   // centrally symmetric pair (even-N barrels, long dice, the symmetric solids): the antipode is the centre of one numbered face and that face's antipode is this one, so the numeral stays centred there (face-up reading, owner 2026-12-04); it straddles only where the antipode is on an edge or vertex
    // candidate anchors: the antipode itself, the nearest point of each edge of the faces it touches, their vertices and edge midpoints
    const pts=[q.clone()]; for(const h of hits){ const P=faces[h].pts, m=P.length; for(let k=0;k<m;k++){ const a=P[k], b=P[(k+1)%m], ab=b.clone().sub(a), t=Math.max(0,Math.min(1,q.clone().sub(a).dot(ab)/ab.lengthSq()));
      pts.push(a.clone().addScaledVector(ab,t),a.clone().addScaledVector(ab,.5),a.clone()); } }
    /* the numeral belongs where the vertical through the centre of mass leaves the body when the die rests on face i (q): extra anchors on a disc of DISC_MOVE x the inradius around q (two rings, 8 directions), in the plane of the face that holds q, so a numeral can sit at q or close to it instead of snapping to a far edge */
    { const fh=fr[hits[0]]; if(fh&&fh.C) for(const rho of [.5,1]) for(let t=0;t<8;t++){ const a=t*Math.PI/4, k=DISC_MOVE*rho*rref; pts.push(q.clone().addScaledVector(fh.right,k*Math.cos(a)).addScaledVector(fh.up,k*Math.sin(a))); } }
    const cands=[]; const seen=[];
    for(const A of pts){ if(seen.some(s=>s.distanceToSquared(A)<1e-10)) continue; seen.push(A);
      const at=(nd,fr_,h)=>{ const Nn=nd.toArray(), Ar=A.toArray(), Rr=fr_.right.toArray(), Ur=fr_.up.toArray(); // projected polygons of the faces within TILT_MAX of nd; samples of the margin box inside any of them
        const pol=[]; faces.forEach((g,j)=>{ if(!numbered[j]||g.n.angleTo(nd)>TILT_MAX) return; const poly=g.pts.map(p=>[p.clone().sub(A).dot(fr_.right),p.clone().sub(A).dot(fr_.up)]); pol.push({j,poly,sg:area2(poly)>=0?1:-1,nN:dot(FJ[j].n,Nn)}); });
        const {hw,hh}=numBox(txt,h*sc,amb.has(txt),font), ex=hw+NUM_MARGIN*rref, ey=hh+NUM_MARGIN*rref, hit=new Set(); let ok=true;
        for(let a=0;a<GRID;a++) for(let b=0;b<GRID;b++){ const x=-ex+2*ex*a/(GRID-1), y=-ey+2*ey*b/(GRID-1); let any=false; for(const P of pol) if(inPoly(P.poly,x,y,P.sg)){ any=true; hit.add(P.j);
            const q=FJ[P.j], p0=[Ar[0]+x*Rr[0]+y*Ur[0],Ar[1]+x*Rr[1]+y*Ur[1],Ar[2]+x*Rr[2]+y*Ur[2]], t=(q.d-dot(q.n,p0))/P.nN, d=[p0[0]+t*Nn[0]-q.C[0],p0[1]+t*Nn[1]-q.C[1],p0[2]+t*Nn[2]-q.C[2]];
            if(Math.abs(dot(d,q.rt))>CF*q.r||Math.abs(dot(d,q.up))>CF*q.r) ok=false; }
          if(!any) ok=false; }   /* every sample is visited (no early exit): `hit` lists all the faces the box overlaps even when it does not fit, and the decal plane's normal comes from that set (an early exit gave the plane of the first face the scan met, so a numeral whose spot lies near a face edge found no room at all) */
        return {ok,hit}; };
      // the decal plane: normal = mean normal of the faces the glyph spans, found from the top view (-n_i) at a trial size
      let nd=ni.clone().negate(), f0=decalFrame(nd,ni), r0=at(nd,f0,.6*capH); if(!r0.hit.size) continue;
      const nn=new V3(); r0.hit.forEach(j=>nn.add(faces[j].n)); if(nn.length()<1e-6) continue; nd=nn.normalize(); const frm=decalFrame(nd,ni);
      let lo=0, hi=capH, best=0, bestHit=null; const r1=at(nd,frm,capH);
      if(r1.ok){ best=capH; bestHit=r1.hit; } else { for(let it=0;it<12;it++){ const mid=(lo+hi)/2, r=at(nd,frm,mid); if(r.ok){ lo=mid; best=mid; bestHit=r.hit; } else hi=mid; } }
      if(best>0&&bestHit&&(bestHit.size>=2||A.distanceTo(q)<=DISC_MOVE*rref+1e-9)) cands.push({A,nd,frm,hmax:best,dist:A.distanceTo(q),at}); }
    const dec=cands.length?Math.max(...cands.map(c=>c.hmax)):0; rooms.push(Math.max(dec,inR));   /* a numeral's room = the better of its decal and its in-face print */
    if(!cands.length||dec<MIN_REL*rref){ fallback.push(labs[i]); return; }
    work.push({i,txt,rref,cands,hmax:Math.max(...cands.map(c=>c.hmax)),q}); });
  /* ONE numeral size for the whole die (owner 2026-12-10): the lower quartile of the numerals' rooms (each the better of its decal and its in-face print); a numeral whose decal cannot reach that size prints in its face at the same size, shrunk only if its face is too small. The size follows the room smoothly (cap = min(capDie x Size, the room), no steps) */
  const pos0=rooms.filter(x=>x>1e-6).sort((a,b)=>a-b), med=pos0.length?pos0[(pos0.length-1)>>1]:0, pos=pos0.filter(x=>x>=ROOM_OUTLIER*med), hDie=Math.min(capDie,pos.length?pos[(pos.length-1)>>2]:capDie*.3);   /* lower quartile of the rooms, leaving out the hopeless numerals (room under ROOM_OUTLIER x the median: a face too small for any decal or in-face print at the die's size): they print in their faces shrunk to fit, and no longer shrink the whole die */
  // place every numeral at the die size x f; two decals may not overlap (they can share a face). The die size shrinks (f < 1) when neighbours clash, which beats dropping values to the in-face print: the best f minimises fallbacks + 0.4 n (1 - f)
  const clash=(placed,c,h,txt,gap)=>{ const b=numBox(txt,h*sc,amb.has(txt),font), g=NUM_GAP*gap; for(const o of placed){ const dist=c.A.distanceTo(o.A); if(dist>Math.hypot(b.hw,b.hh)+Math.hypot(o.hw,o.hh)+g+1e-9) continue;
      for(let a=0;a<=8;a++) for(let e=0;e<=8;e++){ const x=-b.hw-g/2+(2*b.hw+g)*a/8, y=-b.hh-g/2+(2*b.hh+g)*e/8, P=c.A.clone().addScaledVector(c.frm.right,x).addScaledVector(c.frm.up,y).sub(o.A);
        if(Math.abs(P.dot(o.n))<.5*(o.hh+o.hw)&&Math.abs(P.dot(o.right))<o.hw+g/2&&Math.abs(P.dot(o.up))<o.hh+g/2) return true; } }
    return false; };
  const place=f=>{ const sel=[], fb=[], fcap=Math.min(hDie*f,capDie), boxOf=(w,h)=>numBox(w.txt,h*sc,amb.has(w.txt),font);
    const pl=(k,c)=>{ const w=work[k], bx=boxOf(w,sel[k]?sel[k].h:Math.min(w.hmax,fcap)); return {A:c.A,n:c.nd,right:c.frm.right,up:c.frm.up,hw:bx.hw,hh:bx.hh}; };
    const others=skip=>sel.map((x,k)=>x&&k!==skip.k&&!(skip.also&&skip.also.has(k))?pl(k,x.c):null).filter(Boolean);
    const feasible=(k,c,h)=>{ const w=work[k]; if(c.hmax<h-1e-9) return null; const r=c.at(c.nd,c.frm,h); return r.ok&&(r.hit.size>=2||c.dist<=DISC_MOVE*w.rref+1e-9)?r:null; };
    const best1=(k,placed)=>{ const w=work[k], h=sel[k].h; let pick=null; for(const c of w.cands){ const r=feasible(k,c,h); if(!r||clash(placed,c,h,w.txt,w.rref)) continue; if(!pick||c.dist<pick.c.dist-1e-9) pick={c,r}; } return pick; };
    work.forEach((w,k)=>{ const h=fcap; if(w.hmax<h-1e-6){ sel[k]=null; fb.push(labs[w.i]); return; }
      sel[k]={h,c:null,r:null}; const pick=best1(k,others({k})); if(!pick){ sel[k]=null; fb.push(labs[w.i]); return; } sel[k]={h,c:pick.c,r:pick.r}; });
    /* average impact: a numeral that was pushed off q by a neighbour may take its better spot if that neighbour can move instead and the two together end up closer to their antipodes */
    for(let sweep=0;sweep<2;sweep++){ let changed=false;
      work.forEach((w,a)=>{ if(!sel[a]) return; const cur=sel[a].c;
        for(const c of w.cands){ if(c.dist>=cur.dist-1e-9) break; const r=feasible(a,c,sel[a].h); if(!r) continue;
          const bad=[]; sel.forEach((x,b)=>{ if(x&&b!==a&&clash([pl(b,x.c)],c,sel[a].h,w.txt,w.rref)) bad.push(b); });
          if(!bad.length){ sel[a]={h:sel[a].h,c,r}; changed=true; break; }
          if(bad.length===1){ const b=bad[0], old=sel[b], saved=sel[a]; sel[a]={h:saved.h,c,r}; const pl2=others({k:b}); const nb=(()=>{ const wb=work[b], h=old.h; let pick=null; for(const cb of wb.cands){ const rb=feasible(b,cb,h); if(!rb||clash(pl2,cb,h,wb.txt,wb.rref)) continue; if(!pick||cb.dist<pick.c.dist-1e-9) pick={c:cb,r:rb}; } return pick; })();
            if(nb&&(c.dist+nb.c.dist)/Math.max(w.rref,1e-9)<(cur.dist+old.c.dist)/Math.max(w.rref,1e-9)-1e-6){ sel[b]={h:old.h,c:nb.c,r:nb.r}; changed=true; break; } sel[a]=saved; } } });
      if(!changed) break; }
    const placed=[], res=[];
    work.forEach((w,k)=>{ const x=sel[k]; if(!x) return; const {c,r,h}=x, tilt=Math.max(...[...r.hit].map(j=>faces[j].n.angleTo(c.nd)))*180/Math.PI, bx=boxOf(w,h);
      placed.push({A:c.A,n:c.nd,right:c.frm.right,up:c.frm.up,hw:bx.hw,hh:bx.hh});
      res.push({txt:w.txt,ul:amb.has(w.txt),i:w.i,A:c.A.toArray(),n:c.nd.toArray(),up:c.frm.up.toArray(),right:c.frm.right.toArray(),h,faces:[...r.hit].sort((a,b)=>a-b),tilt,rel:h/w.rref}); });
    return {res,fb,f,cost:fb.length+.4*work.length*(1-f)}; };
  const best=place(1);
  out.push(...best.res); fallback.push(...best.fb);
  return {decals:out,fallback,hDie,refH:hDie};
}

/** Offset every edge k (poly[k] to poly[k+1]) of a convex polygon outward by off[k] and re-intersect the neighbours: the clip grows over the rim strip (round paint). */
function growEdges(poly,off){
  const m=poly.length, sg=area2(poly)>=0?1:-1, L=poly.map((a,k)=>{ const b=poly[(k+1)%m], dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy)||1, nx=sg*dy/l, ny=-sg*dx/l; return {px:a[0]+nx*off[k],py:a[1]+ny*off[k],dx,dy}; });
  return poly.map((p,k)=>{ const A=L[(k+m-1)%m], B=L[k], den=A.dx*B.dy-A.dy*B.dx; if(Math.abs(den)<1e-9) return [p[0],p[1]];
    const t=((B.px-A.px)*B.dy-(B.py-A.py)*B.dx)/den; return [A.px+A.dx*t,A.py+A.dy*t]; });
}

/** The affine map of each face a decal covers. frames = edgesFrames() (rounded faces, cell px). Returns per decal [{j, w:[a,b,c,d,e,f], clip}]: w maps decal-plane world coordinates (u right, v up) to cell px from the cell centre (x' = a u + c v + e, y' = b u + d v + f);
 *  clip = the face polygon in the same px, grown a little (the glyph is only clipped to the face, the cell outside it is not sampled). */
export function decalPieces(plan,frames){
  return plan.decals.map(D=>{ const A=new V3(...D.A), R=new V3(...D.right), U=new V3(...D.up), N=new V3(...D.n);
    const spanned=new Set(D.faces);   // round paint: a face that only shares a vertex with the glyph's faces still carries the glyph over the corner patch (else a blank wedge); its ink is limited to the grown clip, so nothing else shows
    for(const j of D.faces) frames.forEach((F,k)=>{ if(spanned.has(k)||!F.idx||!frames[j].idx||!F.reach||!F.idx.some(v=>frames[j].idx.includes(v))||F.n.angleTo(N)>75*Math.PI/180) return;
      const dup=frames.findIndex(x=>x.col===F.col&&x.row===F.row); if(dup!==k) return; spanned.add(k); });
    const pieces=[...spanned].sort((a,b)=>a-b).map(j=>{ const F=frames[j], nj=F.n, dj=nj.dot(F.pts[0]);
      const px=(u,v)=>{ const p0=A.clone().addScaledVector(R,u).addScaledVector(U,v), t=(dj-nj.dot(p0))/nj.dot(N); p0.addScaledVector(N,t); const d=p0.sub(F.C); return [d.dot(F.right)/F.opx,-d.dot(F.up)/F.opx]; };
      const p00=px(0,0), p10=px(1,0), p01=px(0,1), w=[p10[0]-p00[0],p10[1]-p00[1],p01[0]-p00[0],p01[1]-p00[1],p00[0],p00[1]];
      const poly=F.pts.map(p=>{ const d=p.clone().sub(F.C); return [d.dot(F.right)/F.opx,-d.dot(F.up)/F.opx]; }), cx=poly.reduce((s,p)=>s+p[0],0)/poly.length, cy=poly.reduce((s,p)=>s+p[1],0)/poly.length, rad=Math.max(1,poly.reduce((s,p)=>s+Math.hypot(p[0]-cx,p[1]-cy),0)/poly.length), k=1+2/rad;
      const grown=poly.map(p=>[cx+(p[0]-cx)*k,cy+(p[1]-cy)*k]);
      return {j,w,clip:F.reach?growEdges(grown,F.reach.map(()=>1.3*Math.max(...F.reach)/F.opx+1.5)):grown,face:poly}; });
    return {...D,pieces}; });
}

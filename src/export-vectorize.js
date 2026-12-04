// Solid export (docs/design/stl-3mf-export-design.md, E3): turn a bitmap of numeral ink into closed polygon rings. Pure, no DOM.
// Marching squares with linear interpolation on the grey values (threshold thr), then Douglas-Peucker. Coordinates are in pixels, pixel (i,j) centred at (i+.5,j+.5).

/** gray: Uint8Array/Float32Array of w*h values (0..255 ink = high). Returns rings [[x,y],...] (closed implicitly); nesting is left to the even-odd fill rule of the consumer. */
export function traceRings(gray, w, h, thr=127.5){
  const W=w+2, H=h+2, v=new Float32Array(W*H);                       // padded with background so every contour closes
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) v[(j+1)*W+i+1]=gray[j*w+i];
  const at=(i,j)=>v[j*W+i], pts=new Map(), adj=new Map();            // edge id -> point; edge id -> [neighbour edge ids]
  const eT=(i,j)=>{ const id=(j*W+i)*2, a=at(i,j), b=at(i+1,j); if(!pts.has(id)) pts.set(id,[i+(thr-a)/(b-a),j]); return id; };       // edge between (i,j) and (i+1,j)
  const eL=(i,j)=>{ const id=(j*W+i)*2+1, a=at(i,j), b=at(i,j+1); if(!pts.has(id)) pts.set(id,[i,j+(thr-a)/(b-a)]); return id; };      // edge between (i,j) and (i,j+1)
  const link=(p,q)=>{ (adj.get(p)||adj.set(p,[]).get(p)).push(q); (adj.get(q)||adj.set(q,[]).get(q)).push(p); };
  for(let j=0;j<H-1;j++) for(let i=0;i<W-1;i++){
    const tl=at(i,j)>=thr, tr=at(i+1,j)>=thr, br=at(i+1,j+1)>=thr, bl=at(i,j+1)>=thr, c=(tl?1:0)|(tr?2:0)|(br?4:0)|(bl?8:0);
    if(c===0||c===15) continue;
    const T=()=>eT(i,j), B=()=>eT(i,j+1), L=()=>eL(i,j), R=()=>eL(i+1,j);
    switch(c){ case 1: case 14: link(L(),T()); break; case 2: case 13: link(T(),R()); break; case 3: case 12: link(L(),R()); break; case 4: case 11: link(R(),B()); break;
      case 6: case 9: link(T(),B()); break; case 7: case 8: link(L(),B()); break; case 5: link(L(),T()); link(R(),B()); break; case 10: link(T(),R()); link(L(),B()); break; }
  }
  const rings=[], seen=new Set();
  for(const start of adj.keys()){
    if(seen.has(start)) continue;
    const ring=[]; let prev=-1, cur=start;
    while(cur!==undefined&&!seen.has(cur)){ seen.add(cur); const p=pts.get(cur); ring.push([p[0]-.5,p[1]-.5]); const nb=adj.get(cur); const nx=nb.find(q=>q!==prev&&!seen.has(q)); prev=cur; cur=nx; }   // padding -1, pixel centre +.5: back to unpadded pixel-centre coordinates
    if(ring.length>=3) rings.push(ring);
  }
  return rings;
}

/** Douglas-Peucker on a closed ring (tolerance tol, same units). */
export function simplifyRing(ring, tol){
  const n=ring.length; if(n<=4) return ring;
  const d2=(p,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L=dx*dx+dy*dy; if(!L) return (p[0]-a[0])**2+(p[1]-a[1])**2; const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)); return (p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2; };
  let far=0, fd=-1; for(let i=1;i<n;i++){ const d=(ring[i][0]-ring[0][0])**2+(ring[i][1]-ring[0][1])**2; if(d>fd){ fd=d; far=i; } }
  const keep=new Uint8Array(n); keep[0]=keep[far]=1;
  const rec=(a,b)=>{ if(b-a<2) return; let m=-1, md=tol*tol; for(let i=a+1;i<b;i++){ const d=d2(ring[i],ring[a],ring[b%n]); if(d>md){ md=d; m=i; } } if(m<0) return; keep[m]=1; rec(a,m); rec(m,b); };
  rec(0,far); rec(far,n);
  return ring.filter((_,i)=>keep[i]);
}

/** Signed area (shoelace). */
export const ringArea=r=>{ let a=0; for(let i=0,n=r.length;i<n;i++){ const p=r[i], q=r[(i+1)%n]; a+=p[0]*q[1]-q[0]*p[1]; } return a/2; };

/** One call: grey bitmap -> simplified rings in pixel units, tiny specks dropped. */
export function vectorize(gray, w, h, {thr=127.5, tol=.5, minArea=2}={}){
  return traceRings(gray,w,h,thr).map(r=>simplifyRing(r,tol)).filter(r=>r.length>=3&&Math.abs(ringArea(r))>=minArea);
}

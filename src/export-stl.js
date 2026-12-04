// Solid export (docs/design/stl-3mf-export-design.md, E6-lite and E7): binary STL writer, mesh validation, and a store-only zip (the artifact viewer saves only allow-listed extensions, not .stl). Pure.

/** mesh = {pos: Float32Array (xyz per vertex), tri: Uint32Array (3 per triangle)}. Binary little-endian STL, mm. */
export function stlBytes(mesh, header='Pretty Dice'){
  const {pos,tri}=mesh, n=tri.length/3, buf=new ArrayBuffer(84+n*50), dv=new DataView(buf);
  for(let i=0;i<80&&i<header.length;i++) dv.setUint8(i,header.charCodeAt(i)&127);
  dv.setUint32(80,n,true);
  for(let t=0,o=84;t<n;t++,o+=50){
    const a=tri[t*3]*3, b=tri[t*3+1]*3, c=tri[t*3+2]*3;
    const ux=pos[b]-pos[a], uy=pos[b+1]-pos[a+1], uz=pos[b+2]-pos[a+2], vx=pos[c]-pos[a], vy=pos[c+1]-pos[a+1], vz=pos[c+2]-pos[a+2];
    let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const L=Math.hypot(nx,ny,nz)||1; nx/=L; ny/=L; nz/=L;
    dv.setFloat32(o,nx,true); dv.setFloat32(o+4,ny,true); dv.setFloat32(o+8,nz,true);
    for(const [k,idx] of [[12,a],[24,b],[36,c]]) for(let q=0;q<3;q++) dv.setFloat32(o+k+q*4,pos[idx+q],true);
  }
  return new Uint8Array(buf);
}

/** Watertight check on an indexed mesh: every directed edge used once and its reverse used once; no NaN; volume and bounding box. */
export function validateMesh(mesh){
  const {pos,tri}=mesh, nT=tri.length/3, edges=new Map(); let nan=0, vol=0; const bbox=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  for(let i=0;i<pos.length;i++){ if(!Number.isFinite(pos[i])) nan++; else { const k=i%3; bbox[0][k]=Math.min(bbox[0][k],pos[i]); bbox[1][k]=Math.max(bbox[1][k],pos[i]); } }
  for(let t=0;t<nT;t++){
    const a=tri[t*3], b=tri[t*3+1], c=tri[t*3+2];
    for(const [p,q] of [[a,b],[b,c],[c,a]]){ const k=p+'_'+q; edges.set(k,(edges.get(k)||0)+1); }
    const A=a*3, B=b*3, C=c*3; vol+=(pos[A]*(pos[B+1]*pos[C+2]-pos[B+2]*pos[C+1])-pos[A+1]*(pos[B]*pos[C+2]-pos[B+2]*pos[C])+pos[A+2]*(pos[B]*pos[C+1]-pos[B+1]*pos[C]))/6;
  }
  let open=0, dup=0; for(const [k,c] of edges){ if(c>1) dup++; const [p,q]=k.split('_'); if(edges.get(q+'_'+p)!==c) open++; }
  return {triangles:nT, vertices:pos.length/3, nan, open, dup, watertight:open===0&&dup===0&&nan===0&&nT>0, volume:vol, bbox};
}

const CRC=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; } return t; })();
export const crc32=u8=>{ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++) c=CRC[(c^u8[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };

/** Store-only zip of files [{name, data: Uint8Array}] (no compression: an STL barely compresses and the writer stays tiny). */
export function zipStore(files){
  const enc=new TextEncoder(), parts=[], cen=[]; let off=0;
  for(const f of files){
    const nm=enc.encode(f.name), crc=crc32(f.data), sz=f.data.length, lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x0800,true); lh.setUint16(8,0,true); lh.setUint16(10,0,true); lh.setUint16(12,0x21,true);
    lh.setUint32(14,crc,true); lh.setUint32(18,sz,true); lh.setUint32(22,sz,true); lh.setUint16(26,nm.length,true); lh.setUint16(28,0,true);
    parts.push(new Uint8Array(lh.buffer),nm,f.data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true); ch.setUint16(8,0x0800,true); ch.setUint16(10,0,true); ch.setUint16(12,0,true); ch.setUint16(14,0x21,true);
    ch.setUint32(16,crc,true); ch.setUint32(20,sz,true); ch.setUint32(24,sz,true); ch.setUint16(28,nm.length,true); ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer),nm); off+=30+nm.length+sz;
  }
  const csz=cen.reduce((a,b)=>a+b.length,0), end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true); end.setUint32(12,csz,true); end.setUint32(16,off,true);
  const all=[...parts,...cen,new Uint8Array(end.buffer)], out=new Uint8Array(all.reduce((a,b)=>a+b.length,0)); let o=0; for(const p of all){ out.set(p,o); o+=p.length; }
  return out;
}

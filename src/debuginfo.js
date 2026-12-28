// Debug info for a bug report (PD-480): the whole bag and where the user is, as one text to paste. Names are replaced unless the user says otherwise.
// Pure: no DOM, no storage. main.js gathers the parts. Trimmed from the archived 5.x branch (tag archive/v5.0-sheet), same format name.
export const FMT='pd-replay/1';
export const Z_PREFIX='pd1z:';
export const SIZE_LIMIT=60000;   // plain JSON up to here, gzip + base64 above: a GitHub issue body holds 65,536 characters

const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

/** The names the user typed, in the order they get tokens: [[name, token]]. */
export function nameTable(bag){
  const rows=[], seen=new Set(), add=(from,token)=>{ const f=typeof from==='string'?from.trim():''; if(f.length<2||seen.has(f.toLowerCase())) return; seen.add(f.toLowerCase()); rows.push([f,token]); };
  add(bag.name,'Bag'); add(bag.roller,'Roller');
  (bag.sets||[]).forEach((s,i)=>add(s&&s.name,`Set ${i+1}`));
  (bag.designs||[]).forEach((d,i)=>add(d&&d.name,`Design ${i+1}`));
  ((bag.init&&bag.init.rows)||[]).forEach((r,i)=>add(r&&r.name,`Entry ${i+1}`));
  const pl=new Set(), walk=v=>{ if(Array.isArray(v)) v.forEach(walk); else if(v&&typeof v==='object') for(const [k,x] of Object.entries(v)){ if(k==='players'&&Array.isArray(x)) x.forEach(p=>pl.add(typeof p==='string'?p:p&&p.name)); else walk(x); } };
  walk(bag); [...pl].forEach((p,i)=>add(p,`Player ${i+1}`));
  return rows;
}
/** A copy of the bag with every name replaced in every text (whole word, any case), and the ids that are made from names (also as @id in a formula).
    A look (the design object) keeps its values: a design called Gold must not rename the metal; only its own name goes. */
export function anonymize(bag){
  const names=nameTable(bag), ids=[]; for(const [list,tok] of [[bag.sets,'set'],[bag.designs,'design']]) (list||[]).forEach((x,i)=>{ if(x&&typeof x.id==='string'&&x.id){ ids.push([x.id,`${tok}-${i+1}`]); const u=x.id.replace(/-/g,'_'); if(u!==x.id) ids.push([u,`${tok}_${i+1}`]); } });
  const idMap=new Map(ids), map=new Map(names.map(([f,t])=>[f.toLowerCase(),t]));
  const re=names.length?new RegExp(`(?<![\\p{L}\\p{N}_])(?:${[...names].sort((a,b)=>b[0].length-a[0].length).map(([f])=>esc(f)).join('|')})(?![\\p{L}\\p{N}_])`,'giu'):null;
  const swap=s=>{ if(idMap.has(s)) return idMap.get(s); s=s.replace(/@([a-z0-9_]+)/g,(m,r)=>idMap.has(r)?'@'+idMap.get(r).replace('-','_'):m); return re?s.replace(re,m=>map.get(m.toLowerCase())||m):s; };
  const look=v=>v&&typeof v==='object'&&!Array.isArray(v)?{...structuredClone(v),...(typeof v.name==='string'?{name:swap(v.name)}:{})}:structuredClone(v);
  const walk=(v,k)=>typeof v==='string'?(k==='format'?v:swap(v)):Array.isArray(v)?v.map(x=>walk(x)):v&&typeof v==='object'?(k==='design'?look(v):Object.fromEntries(Object.entries(v).map(([n,x])=>[idMap.get(n)||n,walk(x,n)]))):v;
  return walk(bag);
}
/** {bag, ui, viewport, build, anon} -> the object to encode. */
export function buildBlob({bag,ui,viewport,build,anon}){ return {fmt:FMT,build,viewport,anon:!!anon,snapshot:{bag:anon?anonymize(bag):structuredClone(bag),ui}}; }

const pipe=async(bytes,stream)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
/** {text, compressed}: plain JSON, or pd1z: + base64 of the gzipped JSON when it is long. */
export async function encodeBlob(blob){
  const json=JSON.stringify(blob); if(json.length<=SIZE_LIMIT||typeof CompressionStream==='undefined') return {text:json,compressed:false};
  const z=await pipe(new TextEncoder().encode(json),new CompressionStream('gzip')); let s=''; for(let i=0;i<z.length;i+=0x8000) s+=String.fromCharCode(...z.subarray(i,i+0x8000));
  return {text:Z_PREFIX+btoa(s),compressed:true};
}
/** The reverse, for whoever reads the report (window.__pd.decodeDebugInfo). */
export async function decodeBlob(text){
  let t=String(text||'').trim(); if(t.startsWith(Z_PREFIX)) t=new TextDecoder().decode(await pipe(Uint8Array.from(atob(t.slice(Z_PREFIX.length)),c=>c.charCodeAt(0)),new DecompressionStream('gzip')));
  const b=JSON.parse(t); if(!b||b.fmt!==FMT) throw new Error('This is not Pretty Dice debug info'); return b;
}

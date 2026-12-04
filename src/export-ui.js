// Solid export panel (docs/design/stl-3mf-export-design.md, E9-lite): size in mm, print orientation, depth, one Export button. The heavy modules load only on the first Export (the wasm engine is fetched then).
import { exportSolid, defaultSizeMm, PRESETS } from './export-solid.js';
import { zipStore } from './export-stl.js';

const b64=u8=>{ let s=''; for(let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000)); return btoa(s); };
const el=(tag,attrs={},...kids)=>{ const e=document.createElement(tag); for(const [k,v] of Object.entries(attrs)){ if(k==='style') e.style.cssText=v; else if(k==='text') e.textContent=v; else e.setAttribute(k,v); } kids.forEach(c=>e.append(c)); return e; };

/** Hand the file to the user. In a claude.ai artifact the viewer never allows a plain download: the `downloads` capability saves allow-listed extensions only (zip, not stl), so the STL goes in a zip there. Elsewhere a normal download link. Records the last hand-off in window.__lastExport for tests. */
export async function deliver(filename, bytes){
  const rec=window.__lastExport={filename,bytes:bytes.length,via:null};
  try{
    const cl=window.claude, dl=cl&&cl.use?await cl.use('downloads'):null;
    if(dl&&dl.save){ const zn=filename.replace(/\.stl$/,'.zip'); const z=zipStore([{name:filename,data:bytes}]); rec.via='claude.downloads'; rec.savedAs=zn; await dl.save({filename:zn,data:new Blob([z],{type:'application/zip'})}); return rec; }
  }catch(e){ rec.error=e&&(e.code||e.message)||String(e); if(e&&e.code==='declined') return rec; }
  const url=URL.createObjectURL(new Blob([bytes],{type:'model/stl'})); rec.via='download-link'; rec.url=url;
  if(!window.__noDownload){ const a=document.createElement('a'); a.href=url; a.download=filename; document.body.append(a); a.click(); a.remove(); }
  setTimeout(()=>URL.revokeObjectURL(url),4000); return rec;
}

/** host: the container element. ctx: {dice():[entries], sizeMm(i), setSizeMm(i,v), die count}. */
export function mountExportPanel(host, ctx){
  const btn=el('button',{id:'exp3d','aria-expanded':'false',text:'Export STL (3D print)…',style:'width:100%'});
  const panel=el('div',{id:'exp3dpanel',hidden:'',style:'margin-top:6px'});
  host.append(btn,panel);
  const row=(label,...c)=>el('div',{class:'row'},el('label',{text:label}),...c);
  const dieSel=el('select',{id:'exp3ddie','aria-label':'Die'}), size=el('input',{id:'exp3dsize',type:'number',min:'5',max:'200',step:'0.5','aria-label':'Size in mm',style:'flex:1;min-width:0'}),
    orient=el('select',{id:'exp3dorient','aria-label':'Print orientation'},el('option',{value:'flat',text:'Flat face down (no supports)'}),el('option',{value:'tip',text:'Tip down (needs supports)'})),
    depth=el('input',{id:'exp3ddepth',type:'number',min:'0.1',max:'2',step:'0.1',value:String(PRESETS.pla.depth),'aria-label':'Numeral depth in mm',style:'flex:1;min-width:0'}),
    flat=el('input',{id:'exp3dtipflat',type:'checkbox'}), flatRow=el('label',{style:'display:flex;gap:6px;align-items:center;font-size:12px;color:var(--dim)'},flat,'Tiny flat on the tip for bed contact (1 mm)'),
    go=el('button',{id:'exp3dgo',text:'Export'}), status=el('div',{id:'exp3dstatus',role:'status',style:'font-size:12px;color:var(--dim);margin-top:6px;min-width:0;overflow-wrap:anywhere'}), warn=el('div',{id:'exp3dwarn',style:'font-size:12px;color:#e8b86a;margin-top:4px;overflow-wrap:anywhere'}),
    hint=el('div',{style:'font-size:12px;color:var(--dim);margin-top:6px;overflow-wrap:anywhere'});
  hint.textContent='Preset: PLA (FDM). Numerals and the 6/9 mark are cut in as real relief. Slicers can rotate the model too; supports are the slicer\'s job (tree/organic supports, support only on build plate, 100% infill).';
  panel.append(row('Die',dieSel),row('Size (mm)',size),row('Orientation',orient),row('Depth (mm)',depth),flatRow,el('div',{style:'margin-top:6px'},go),status,warn,hint);
  const cur=()=>+dieSel.value||0;
  const fill=()=>{ const ds=ctx.dice(); dieSel.innerHTML=''; ds.forEach((d,i)=>dieSel.append(el('option',{value:String(i),text:`${i+1}. ${d.name}`}))); dieSel.parentElement.style.display=ds.length>1?'':'none'; syncSize(); };
  const syncSize=()=>{ const d=ctx.dice()[cur()]; const v=ctx.sizeMm(cur()); size.value=v!=null?String(v):''; const df=d&&defaultSizeMm(d.name); size.placeholder=df?`${df} (default)`:'auto from face size'; };
  const syncOrient=()=>{ flatRow.style.display=orient.value==='tip'?'':'none'; }; syncOrient();
  btn.onclick=()=>{ const open=panel.hidden; panel.hidden=!open; btn.setAttribute('aria-expanded',String(open)); if(open) fill(); };
  dieSel.onchange=syncSize; orient.onchange=syncOrient;
  size.onchange=()=>{ const v=parseFloat(size.value); ctx.setSizeMm(cur(), Number.isFinite(v)&&v>=5?Math.min(200,v):null); syncSize(); };
  go.onclick=async()=>{
    go.disabled=true; warn.textContent=''; status.textContent='Loading the 3D engine and building the solid (a few seconds)...';
    try{
      await new Promise(r=>setTimeout(r,30));
      const r=await runExport({index:cur(),size:ctx.sizeMm(cur())??undefined,orient:orient.value,tipFlat:flat.checked,depth:parseFloat(depth.value)||undefined},ctx);
      const s=r.stats; status.textContent=`${s.name}: ${s.dims.map(v=>v.toFixed(1)).join(' x ')} mm, ${s.triangles} triangles, ${(s.bytes/1e6).toFixed(2)} MB, ${s.orient==='tip'?'tip down':'flat face down'}, ${(s.ms/1000).toFixed(1)} s. ${r.note||''}`;
      warn.textContent=r.warnings.join(' ');
      const d=await deliver(r.filename,r.stl); if(d.savedAs) status.textContent+=` Saved as ${d.savedAs} (the viewer saves a zip; unzip it to get the STL).`; if(d.error&&d.error!=='declined') warn.textContent+=` Save problem: ${d.error}`;
    }catch(e){ status.textContent=''; warn.textContent='Export failed: '+(e&&e.message||e); }
    go.disabled=false;
  };
  return {fill};
}

/** Build one die's solid (also the test hook __pd.exportSolid). */
export async function runExport(o, ctx){ const d=ctx.dice()[o.index||0]; if(!d) throw new Error('No such die'); return exportSolid({...d,sizeMm:o.size??ctx.sizeMm(o.index||0)},o); }
export const stlBase64=b64;

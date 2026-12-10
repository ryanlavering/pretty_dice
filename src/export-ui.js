// Solid export panel (docs/design/stl-3mf-export-design.md, E9-lite): size in mm, print orientation, depth, one Export button. The heavy modules load only on the first Export (the wasm engine is fetched then).
import { exportSolid, defaultSizeMm, PRESETS } from './export-solid.js';
import { zipStore } from './export-stl.js';
import { build3mf, layoutGrid, SET_LIMIT, SET_GAP_MM } from './export-3mf.js';

const b64=u8=>{ let s=''; for(let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000)); return btoa(s); };
const el=(tag,attrs={},...kids)=>{ const e=document.createElement(tag); for(const [k,v] of Object.entries(attrs)){ if(k==='style') e.style.cssText=v; else if(k==='text') e.textContent=v; else e.setAttribute(k,v); } kids.forEach(c=>e.append(c)); return e; };

/** Hand the file to the user. In a claude.ai artifact the viewer never allows a plain download: the `downloads` capability saves allow-listed extensions only (zip, not stl), so the STL goes in a zip there unless the viewer starts accepting stl (the bare file is tried first). Elsewhere a normal download link. Records the last hand-off in window.__lastExport for tests. */
export async function deliver(filename, bytes){
  const rec=window.__lastExport={filename,bytes:bytes.length,via:null};
  try{
    const cl=window.claude, dl=cl&&cl.use?await cl.use('downloads'):null;
    if(dl&&dl.save){
      try{ rec.via='claude.downloads'; rec.savedAs=filename; await dl.save({filename,data:new Blob([bytes],{type:/\.3mf$/.test(filename)?'model/3mf':'model/stl'})}); return rec; }   // the bare file first: if the viewer's allow-list ever takes stl/3mf, no zip is needed
      catch(e){ if(!e||(e.code!=='rejected_extension'&&e.code!=='extension_not_enabled')) throw e; rec.savedAs=null; }
      const zn=filename.replace(/\.(stl|3mf)$/,'.zip'); const z=zipStore([{name:filename,data:bytes}]); rec.via='claude.downloads'; rec.savedAs=zn; await dl.save({filename:zn,data:new Blob([z],{type:'application/zip'})}); return rec; }
  }catch(e){ rec.error=e&&(e.code||e.message)||String(e); if(e&&e.code==='declined') return rec; }
  const url=URL.createObjectURL(new Blob([bytes],{type:/\.3mf$/.test(filename)?'model/3mf':'model/stl'})); rec.via='download-link'; rec.url=url;
  if(!window.__noDownload){ const a=document.createElement('a'); a.href=url; a.download=filename; document.body.append(a); a.click(); a.remove(); }
  setTimeout(()=>URL.revokeObjectURL(url),4000); return rec;
}

/** host: the container element. ctx: {dice():[entries], sizeMm(i), setSizeMm(i,v), die count}. */
export function mountExportPanel(host, ctx){
  const btn=el('button',{id:'exp3d','aria-expanded':'false',text:'Export STL (3D print)…',style:'width:100%;min-height:40px'});
  const panel=el('div',{id:'exp3dpanel',hidden:'',style:'margin-top:6px'});
  host.append(btn,panel);
  const row=(label,...c)=>el('div',{class:'row'},el('label',{text:label}),...c);
  const dieSel=el('select',{id:'exp3ddie','aria-label':'Die'}), size=el('input',{id:'exp3dsize',type:'number',min:'5',max:'200',step:'0.5','aria-label':'Size in mm',style:'flex:1;min-width:0'}),
    orient=el('select',{id:'exp3dorient','aria-label':'Print orientation'},el('option',{value:'flat',text:'Flat face down (no supports)'}),el('option',{value:'tip',text:'Tip down (needs supports)'})),
    depth=el('input',{id:'exp3ddepth',type:'number',min:'0.1',max:'2',step:'0.1',value:String(PRESETS.pla.depth),'aria-label':'Number depth in mm',style:'flex:1;min-width:0'}),
    grow=el('input',{id:'exp3dgrow',type:'number',min:'0',max:'0.5',step:'0.05',value:String(PRESETS.pla.grow),'aria-label':'Number grow in mm',style:'flex:1;min-width:0'}),
    flat=el('input',{id:'exp3dtipflat',type:'checkbox'}), flatRow=el('div',{class:'row',style:'display:flex;gap:6px;align-items:center;font-size:12px;color:var(--dim);min-height:40px;width:100%'},flat,el('label',{for:'exp3dtipflat',style:'flex:1;min-width:0;white-space:normal;line-height:1.3',text:'Tiny flat on the tip for bed contact (1 mm)'})),
    fmt=el('select',{id:'exp3dfmt','aria-label':'File format'},el('option',{value:'stl',text:'STL (one die)'}),el('option',{value:'3mf',text:'3MF (slicer project)'})),
    chk=(id,label,on)=>{ const c=el('input',{id,type:'checkbox'}); c.checked=on; return [c,el('div',{class:'row',style:'display:flex;gap:6px;align-items:center;font-size:12px;color:var(--dim);min-height:40px;width:100%'},c,el('label',{for:id,style:'flex:1;min-width:0;white-space:normal;line-height:1.3',text:label}))]; },   // a block row per option (a bare inline <label> ran the options together on one line: owner)
    [setC,setRow]=chk('exp3dset','Whole set: every die in a row on the plate (gap 5 mm, max 12)',false), [hintC,hintRow]=chk('exp3dhints','Add slicer hints (Orca/Bambu)',true), [numC,numRow]=chk('exp3dnum','Numerals as a separate body (for multi-colour printing)',false),
    go=el('button',{id:'exp3dgo',text:'Export',style:'min-height:40px'}), status=el('div',{id:'exp3dstatus',role:'status',style:'font-size:12px;color:var(--dim);margin-top:6px;min-width:0;overflow-wrap:anywhere'}), warn=el('div',{id:'exp3dwarn',style:'font-size:12px;color:#e8b86a;margin-top:4px;overflow-wrap:anywhere'}),
    hint=el('div',{style:'font-size:12px;color:var(--dim);margin-top:6px;overflow-wrap:anywhere'});
  hint.textContent='Preset: PLA (FDM). Numerals and the 6/9 mark are cut in as real relief. Slicers can rotate the model too; supports are the slicer\'s job (tree/organic supports, support only on build plate, 100% infill).';
  const notes=el('div',{id:'exp3dnotes',style:'font-size:12px;color:var(--dim);margin-top:6px;overflow-wrap:anywhere'});
  notes.textContent='Print notes: print flat face down with no supports, or tip down with organic tree supports; 100% infill; seams random (keeps seams off the numeral faces); numeral depth 0.6 mm = 3 layers at 0.2 mm. 3MF hints set supports (tip down only), infill and seams per die for Orca/Bambu. With the numerals body on, each die is two objects named dN-body and dN-numerals (assign the second filament to the numerals in the slicer).';
  panel.append(row('Format',fmt),row('Die',dieSel),setRow,hintRow,numRow,row('Size (mm)',size),row('Orientation',orient),row('Number depth (mm)',depth),row('Number grow (mm per side)',grow),flatRow,el('div',{style:'margin-top:6px'},go),status,warn,notes,hint);
  const cur=()=>+dieSel.value||0;
  const fill=()=>{ const ds=ctx.dice(); dieSel.innerHTML=''; ds.forEach((d,i)=>dieSel.append(el('option',{value:String(i),text:`${i+1}. ${d.name}`}))); syncFmt(); syncSize(); };
  const syncSize=()=>{ const d=ctx.dice()[cur()]; const v=ctx.sizeMm(cur()); size.value=v!=null?String(v):''; const df=d&&defaultSizeMm(d.name); size.placeholder=df?`${df} (default)`:'auto from face size'; };
  const syncFmt=()=>{ const m=fmt.value==='3mf'; setRow.style.display=hintRow.style.display=numRow.style.display=m?'':'none'; if(!m) setC.checked=false; dieSel.parentElement.style.display=(!setC.checked&&ctx.dice().length>1)?'':'none'; go.textContent=m?'Export 3MF':'Export'; btn.textContent=m?'Export 3MF (3D print)…':'Export STL (3D print)…'; }; syncFmt();
  const syncOrient=()=>{ flatRow.style.display=orient.value==='tip'?'':'none'; }; syncOrient();
  btn.onclick=()=>{ const open=panel.hidden; panel.hidden=!open; btn.setAttribute('aria-expanded',String(open)); if(open) fill(); };
  dieSel.onchange=syncSize; fmt.onchange=setC.onchange=syncFmt; orient.onchange=syncOrient;
  size.onchange=()=>{ const v=parseFloat(size.value); ctx.setSizeMm(cur(), Number.isFinite(v)&&v>=5?Math.min(200,v):null); syncSize(); };
  const busy=t=>{ status.textContent=''; const sp=el('span',{class:'exp3dspin','aria-hidden':'true'}); status.append(sp,t); };   // a small spinner while the build runs
  go.onclick=async()=>{
    go.disabled=true; warn.textContent=''; busy('Loading the 3D engine and building the solid (a few seconds)...');
    try{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,0))));   // two frames: the spinner is on screen before the heavy build blocks the page
      if(fmt.value==='3mf'){
        const r=await run3mf({set:setC.checked,index:cur(),orient:orient.value,tipFlat:flat.checked,depth:parseFloat(depth.value)||undefined,grow:parseFloat(grow.value),hints:hintC.checked,numerals:numC.checked,progress:t=>{ busy(t); }},ctx);
        status.textContent=`${r.count} die${r.count>1?'s':''}, ${r.objects} objects, ${r.triangles} triangles, ${(r.bytes.length/1e6).toFixed(2)} MB.`; warn.textContent=r.warnings.join(' ');
        const d=await deliver(r.filename,r.bytes); if(d.savedAs) status.textContent+=/\.zip$/.test(d.savedAs)?` Saved as ${d.savedAs} (the viewer saves a zip; unzip it to get the 3MF).`:` Saved as ${d.savedAs}.`; if(d.error&&d.error!=='declined') warn.textContent+=` Save problem: ${d.error}`;
        go.disabled=false; return; }
      const r=await runExport({index:cur(),size:ctx.sizeMm(cur())??undefined,orient:orient.value,tipFlat:flat.checked,depth:parseFloat(depth.value)||undefined},ctx);
      const s=r.stats; status.textContent=`${s.name}: ${s.dims.map(v=>v.toFixed(1)).join(' x ')} mm, ${s.triangles} triangles, ${(s.bytes/1e6).toFixed(2)} MB, ${s.orient==='tip'?'tip down':'flat face down'}, ${(s.ms/1000).toFixed(1)} s. ${r.note||''}`;
      warn.textContent=r.warnings.join(' ');
      const d=await deliver(r.filename,r.stl); if(d.savedAs) status.textContent+=/\.zip$/.test(d.savedAs)?` Saved as ${d.savedAs} (the viewer saves a zip; unzip it to get the STL).`:` Saved as ${d.savedAs}.`; if(d.error&&d.error!=='declined') warn.textContent+=` Save problem: ${d.error}`;
    }catch(e){ status.textContent=''; warn.textContent='Export failed: '+(e&&e.message||e); }
    go.disabled=false;
  };
  /* PD-236: the app calls this after every dice rebuild; an open panel re-reads the die list, the size field and its placeholder (keeping the chosen die when it still exists) */
  const refresh=()=>{ if(panel.hidden) return; const keep=dieSel.value; fill(); if([...dieSel.options].some(o=>o.value===keep)){ dieSel.value=keep; syncFmt(); syncSize(); } };
  return {fill,refresh};
}

/** Build one die's solid (also the test hook __pd.exportSolid). */
export async function runExport(o, ctx){ const d=ctx.dice()[o.index||0]; if(!d) throw new Error('No such die'); return exportSolid({...d,sizeMm:o.size??ctx.sizeMm(o.index||0)},o); }
export const stlBase64=b64;

/** 3MF: one die (index) or the whole set (set:true, row layout) as 3MF objects; optional numerals body per die and slicer hints. Returns {bytes, filename, count, objects, triangles, warnings, items}. */
export async function run3mf(o, ctx){
  const ds=ctx.dice(), idx=o.set?ds.map((_,i)=>i):[o.index||0]; if(!ds.length) throw new Error('No dice to export');
  if(idx.length>SET_LIMIT) throw new Error(`The set has ${idx.length} dice; the whole-set export is limited to ${SET_LIMIT}. Export dice one at a time.`);
  const items=[], warnings=[], bbs=[], parts=[]; let tri=0;
  for(let n=0;n<idx.length;n++){ const i=idx[n]; if(o.progress) o.progress(`Building die ${n+1} of ${idx.length} (${ds[i].name})...`); await new Promise(r=>setTimeout(r,0));
    const r=await exportSolid({...ds[i],sizeMm:o.size??ctx.sizeMm(i)},{orient:o.orient,tipFlat:o.tipFlat,depth:o.depth,grow:o.grow,numeralBody:!!o.numerals});
    r.warnings.forEach(w=>{ if(!warnings.includes(w)) warnings.push(w); }); const nm=`${ds[i].name}-${n+1}`.replace(/[^\w%~.-]+/g,'-').replace(/%/g,'pct'), tip=r.stats.orient==='tip';
    bbs.push(r.stats.bbox); tri+=r.mesh.tri.length/3;
    if(o.numerals&&r.numMesh){ parts.push({name:`${nm}-body`,mesh:r.mesh,tip,die:n},{name:`${nm}-numerals`,mesh:r.numMesh,tip,die:n}); tri+=r.numMesh.tri.length/3; }
    else { if(o.numerals) warnings.push(`${nm}: no numeral body (nothing was cut)`); parts.push({name:nm,mesh:r.mesh,tip,die:n}); } }
  const T=layoutGrid(bbs,SET_GAP_MM); parts.forEach(p=>{ p.tx=T[p.die][0]; p.ty=T[p.die][1]; p.hints=o.hints!==false; });
  const bytes=build3mf(parts,{hints:o.hints!==false});
  const filename=o.set?`pretty-dice-set-${idx.length}dice.3mf`:`pretty-dice-${ds[idx[0]].name.replace(/[^\w%~.-]+/g,'-').replace(/%/g,'pct')}-${(ctx.sizeMm(idx[0])??defaultSizeMm(ds[idx[0]].name)??0)||'auto'}mm${o.orient==='tip'?'-tip':''}.3mf`;
  return {bytes,filename,count:idx.length,objects:parts.length,triangles:tri,warnings,items:parts.map(p=>({name:p.name,tx:p.tx,ty:p.ty}))};
}

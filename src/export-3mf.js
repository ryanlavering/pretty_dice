// Solid export slice 2 (docs/design/stl-3mf-export-design.md): 3MF writer. Core 3MF (one mesh object per body, build items, millimeter) plus optional Bambu/Orca per-object metadata. Pure.
import { zipStore } from './export-stl.js';

export const HINT_KEYS=[['enable_support','1'],['support_type','tree(auto)'],['support_style','organic'],['sparse_infill_density','100%'],['seam_position','random'],['support_top_z_distance','0.1'],['support_interface_top_layers','3'],['support_interface_spacing','0.1']];   // the last three: closer, denser support contact so the faces that rest on supports come out cleaner (tip down only)
export const SET_LIMIT=12;
export const SET_GAP_MM=5;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=v=>{ const s=(+v).toFixed(5); return s.replace(/\.?0+$/,'')||'0'; };

/** Row layout on the build plate: bbox [[x0,y0,z0],[x1,y1,z1]] per item; returns [tx,ty] per item (gap mm between bboxes, row starts at x=gap, y centred on 0 + bed offset 0). */
/** Square-ish grid (ceil(sqrt(N)) columns): cells sized by the widest bbox of their column and deepest of their row, each die centred in its cell. Returns [tx,ty] per item. */
export function layoutGrid(bboxes, gap=SET_GAP_MM){ const n=bboxes.length, cols=Math.max(1,Math.ceil(Math.sqrt(n))), rows=Math.ceil(n/cols), w=Array(cols).fill(0), d=Array(rows).fill(0);
  bboxes.forEach((b,i)=>{ w[i%cols]=Math.max(w[i%cols],b[1][0]-b[0][0]); d[(i/cols)|0]=Math.max(d[(i/cols)|0],b[1][1]-b[0][1]); });
  const x0=[],y0=[]; let x=gap; for(let c=0;c<cols;c++){ x0.push(x); x+=w[c]+gap; } let y=gap; for(let r=0;r<rows;r++){ y0.push(y); y+=d[r]+gap; }
  return bboxes.map((b,i)=>{ const c=i%cols, r=(i/cols)|0; return [x0[c]+w[c]/2-(b[0][0]+b[1][0])/2, y0[r]+d[r]/2-(b[0][1]+b[1][1])/2]; }); }

export function layoutRow(bboxes, gap=SET_GAP_MM){ let x=gap; return bboxes.map(b=>{ const t=[x-b[0][0], -(b[0][1]+b[1][1])/2]; x+=b[1][0]-b[0][0]+gap; return t; }); }

/** items: [{name, mesh:{pos,tri}, tx, ty, tip:boolean, hints:boolean}]. Object ids are 1..N in order and appear in both 3D/3dmodel.model and Metadata/model_settings.config. Returns the .3mf bytes (store-only zip). */
export function build3mf(items, {hints=true, title='Pretty Dice'}={}){
  const enc=new TextEncoder(); let objs='', blds='', cfg='';
  items.forEach((it,i)=>{
    const id=i+1, {pos,tri}=it.mesh; const vs=[]; for(let v=0;v<pos.length;v+=3) vs.push(`<vertex x="${num(pos[v])}" y="${num(pos[v+1])}" z="${num(pos[v+2])}"/>`);
    const ts=[]; for(let t=0;t<tri.length;t+=3) ts.push(`<triangle v1="${tri[t]}" v2="${tri[t+1]}" v3="${tri[t+2]}"/>`);
    objs+=`<object id="${id}" name="${esc(it.name)}" type="model"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object>\n`;
    blds+=`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${num(it.tx||0)} ${num(it.ty||0)} 0"/>`;
    cfg+=`  <object id="${id}">\n    <metadata key="name" value="${esc(it.name)}"/>\n`;
    if(hints&&it.hints!==false){ for(const [k,v] of HINT_KEYS){ if(k!=='sparse_infill_density'&&k!=='seam_position'&&!it.tip) continue; cfg+=`    <metadata key="${k}" value="${v}"/>\n`; } }
    cfg+='    <metadata key="extruder" value="1"/>\n  </object>\n';
  });
  const model=`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Title">${esc(title)}</metadata><metadata name="Application">Pretty Dice</metadata>\n<resources>\n${objs}</resources>\n<build>${blds}</build>\n</model>\n`;
  const ct='<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>';
  const rels='<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const files=[{name:'[Content_Types].xml',data:enc.encode(ct)},{name:'_rels/.rels',data:enc.encode(rels)},{name:'3D/3dmodel.model',data:enc.encode(model)}];
  if(hints) files.push({name:'Metadata/model_settings.config',data:enc.encode(`<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${cfg}</config>\n`)});
  return zipStore(files);
}

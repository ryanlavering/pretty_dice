// Per-face ink: the one path that draws every numeral (and its underline) into a face's atlas cell, centred on the glyph INK (not the font box), and reports the tight keep-out boxes the filigree must avoid.
// Pure canvas code (no three), so the solid export (docs/design/stl-3mf-export-design.md, E2) can call the same functions into a mask channel.

/** Where a dot after 6 and 9 can be drawn: only the standard face-centre numeral layouts. Edge layouts (barrel, long, prism, gem, gum, mapped, straddling numerals) have no room beside the numeral, so a chosen 'dot' is drawn as the underline there. */
export const dotSupported=layout=>layout!=='edges';
/** The mark actually drawn: dot where unsupported becomes underline; none and underline are kept. */
export const effectiveMark=(mark,layout)=>mark==='dot'&&!dotSupported(layout)?'underline':mark;
export const UL_GAP=.09;
export const UL_THICK=.075;      // underline: gap below the numeral ink and bar thickness, in ink heights (cap height)
export const KEEP_K=.12;                      // filigree keep-out: the glyph ink (and underline bar) grown by this many ink heights (cap height) on every side; one constant for every size, so it scales with the numeral size
export const UL_HALF_H=.5+UL_GAP+UL_THICK;    // distance from the ink centre to the underline's lower edge, in cap heights (oddball.js numBox adds the stroke)
const ROT180={0:'0',1:'1',6:'9',8:'8',9:'6'};

/** The labels of one die that need the 6/9 mark (underline or dot): a label gets it iff turning it half a turn (digits reversed; 0 1 8 stay, 6 and 9 swap; any other digit means it cannot be turned) reads as a DIFFERENT label that is also on this die. Compared as shown strings (pad2: the percentile die prints 00 10 ... 90, so 60 turns into 09, which is not on it: no mark). Returns a Set of the shown strings. Pure; atlas, numBox, the straddle plan and the export all use it. */
export function ambiguousLabels(labels,pad2){
  const shown=[...labels||[]].filter(l=>l!=null&&typeof l!=='object').map(l=>pad2?String(l).padStart(2,'0'):String(l)), on=new Set(shown), out=new Set();
  for(const s of on){ if(!/^\d+$/.test(s)||![...s].every(c=>c in ROT180)) continue; const r=[...s].reverse().map(c=>ROT180[c]).join(''); if(r!==s&&on.has(r)) out.add(s); }
  return out;
}

/** Draw one numeral so that the centre of its ink box lands on (x,y), turned by rot (canvas radians, text up = -y when rot is 0). o = {css, weight, px, fill, stroke (line width px, 0 none), underline}. Returns {w,h} (ink size, px) and keep = the keep-out box in cell-centre coordinates {x,y,rot,l,r,t,b} (local frame, y down; l/t negative). */
export function drawNumeral(g, txt, x, y, rot, o){
  txt=String(txt); g.save(); g.translate(x,y); g.rotate(rot);
  g.font=`${o.weight} ${o.px}px ${o.css}`; g.textAlign='center'; g.textBaseline='alphabetic'; g.fillStyle=g.strokeStyle=o.fill;
  const m=g.measureText(txt), w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight, h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  const ox=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2, oy=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2, lw=o.stroke||0;    // text anchor that puts the ink centre on the origin
  g.fillText(txt,ox,oy); if(lw){ g.lineJoin='round'; g.lineWidth=lw; g.strokeText(txt,ox,oy); }
  const ul=!!o.underline, top=-h/2-lw/2; let bottom=h/2+lw/2, hw=w/2+lw/2;
  let bw0=0,y00=0,th0=0; if(ul){ const gap=UL_GAP*h, th=UL_THICK*h, bw=Math.max(w,.45*h)+lw, y0=bottom+gap; g.fillRect(-bw/2,y0,bw,th); bottom=y0+th; hw=Math.max(hw,bw/2); bw0=bw; y00=y0; th0=th; }
  g.restore();
  const mg=KEEP_K*h;
  return {w,h,ul,keep:{x,y,rot,l:-hw-mg,r:hw+mg,t:top-mg,b:bottom+mg,m:mg,txt,font:`${o.weight} ${o.px}px ${o.css}`,ox,oy,lw,bar:ul?[-bw0/2,y00,bw0,th0]:null}};
}

/** All of one face's ink: items = [{txt,x,y,rot,css,weight,px,stroke,underline}] (x,y in px from the cell centre (cx,cy), y down). Returns the keep-out boxes (cell-centre coordinates; a straddling piece gives {poly}). An item with `m` (+ `clip`) is one face's piece of a straddling numeral. */
export function drawFaceInk(g, cx, cy, items, fill, cell){
  const keep=[];
  for(const it of items){
    if(it.m){ /* a piece of a straddling numeral (straddle.js decal): the glyph is drawn through the affine map it.m (glyph px -> cell px from the cell centre), clipped to this face's polygon it.clip (and the cell), so the pieces on the faces it spans line up */
      g.save(); g.beginPath(); g.rect(cx-cell/2,cy-cell/2,cell,cell); g.clip(); g.beginPath(); it.clip.forEach(([px,py],i)=>i?g.lineTo(cx+px,cy+py):g.moveTo(cx+px,cy+py)); g.closePath(); g.clip();
      g.translate(cx,cy); g.transform(...it.m);
      const k=drawNumeral(g,it.txt,0,0,0,{css:it.css,weight:it.weight,px:it.px,stroke:it.stroke,underline:it.underline,fill}).keep, [a,b,c,d,e,f]=it.m;
      g.restore(); keep.push({poly:[[k.l,k.t],[k.r,k.t],[k.r,k.b],[k.l,k.b]].map(([X,Y])=>[a*X+c*Y+e,b*X+d*Y+f]),...k,tf:[a,b,c,d,e,f]}); continue; }
    const k=drawNumeral(g,it.txt,cx+it.x,cy+it.y,it.rot,{css:it.css,weight:it.weight,px:it.px,stroke:it.stroke,underline:it.underline,fill}).keep; k.x=it.x; k.y=it.y; { const c=Math.cos(it.rot||0), s=Math.sin(it.rot||0); k.tf=[c,s,-s,c,it.x,it.y]; } keep.push(k); }
  return keep;
}

/** Fill the keep-out of one face into g (origin at the cell centre) with the current fill: every glyph (and underline bar) of the face grown by its margin m, by stroking the same text with line width 2m on top of its own stroke (round joins), so the shape follows the real ink. A keep entry carries what the export needs too: tf (glyph frame -> cell centre), txt, font, ox/oy (text anchor), lw (the numeral's own stroke), m (the margin), bar. */
export function fillKeep(g, keep){
  for(const k of keep||[]){ if(!k.font){ if(k.poly){ g.beginPath(); k.poly.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y)); g.closePath(); g.fill(); } continue; }
    g.save(); g.transform(...k.tf); g.font=k.font; g.textAlign='center'; g.textBaseline='alphabetic'; g.lineJoin='round'; g.lineWidth=(k.lw||0)+2*k.m; g.strokeText(k.txt,k.ox,k.oy); g.fillText(k.txt,k.ox,k.oy);
    if(k.bar){ const [x,y,w,h]=k.bar; g.lineWidth=2*k.m; g.fillRect(x,y,w,h); g.strokeRect(x,y,w,h); }
    g.restore(); }
}

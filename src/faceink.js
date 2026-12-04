// Per-face ink: the one path that draws every numeral (and its underline) into a face's atlas cell, centred on the glyph INK (not the font box), and reports the tight keep-out boxes the filigree must avoid.
// Pure canvas code (no three), so the solid export (docs/design/stl-3mf-export-design.md, E2) can call the same functions into a mask channel.

/** Where a dot after 6 and 9 can be drawn: only the standard face-centre numeral layouts. Edge layouts (barrel, long, prism, gem, gum, mapped, straddling numerals) have no room beside the numeral, so a chosen 'dot' is drawn as the underline there. */
export const dotSupported=layout=>layout!=='edges';
/** The mark actually drawn: dot where unsupported becomes underline; none and underline are kept. */
export const effectiveMark=(mark,layout)=>mark==='dot'&&!dotSupported(layout)?'underline':mark;
export const UL_GAP=.09;
export const UL_THICK=.075;      // underline: gap below the numeral ink and bar thickness, in ink heights (cap height)
export const KEEP_PAD=.12;                    // filigree keep-out: pad around the numeral ink (and underline), in ink heights
export const UL_HALF_H=.5+UL_GAP+UL_THICK;    // distance from the ink centre to the underline's lower edge, in cap heights (oddball.js numBox adds the stroke)
const ROT180=new Set('01689');

/** True when the number needs an underline: every digit survives a half turn (0 1 6 8 9) and at least one is a 6 or a 9. So 6, 9, 16, 19, 60, 66, 68, 69, 86, 89, 90, 96, 98, 99 get one; 2 3 4 5 7 and the digits-only-0-1-8 numbers (8, 10, 11, 18, 80, 88) never do. */
export function isAmbiguous(txt){ const s=String(txt); return /^\d+$/.test(s)&&[...s].every(c=>ROT180.has(c))&&/[69]/.test(s); }

/** Draw one numeral so that the centre of its ink box lands on (x,y), turned by rot (canvas radians, text up = -y when rot is 0). o = {css, weight, px, fill, stroke (line width px, 0 none), underline}. Returns {w,h} (ink size, px) and keep = the keep-out box in cell-centre coordinates {x,y,rot,l,r,t,b} (local frame, y down; l/t negative). */
export function drawNumeral(g, txt, x, y, rot, o){
  txt=String(txt); g.save(); g.translate(x,y); g.rotate(rot);
  g.font=`${o.weight} ${o.px}px ${o.css}`; g.textAlign='center'; g.textBaseline='alphabetic'; g.fillStyle=g.strokeStyle=o.fill;
  const m=g.measureText(txt), w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight, h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  const ox=(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2, oy=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2, lw=o.stroke||0;    // text anchor that puts the ink centre on the origin
  g.fillText(txt,ox,oy); if(lw){ g.lineJoin='round'; g.lineWidth=lw; g.strokeText(txt,ox,oy); }
  const ul=!!o.underline&&isAmbiguous(txt), top=-h/2-lw/2; let bottom=h/2+lw/2, hw=w/2+lw/2;
  if(ul){ const gap=UL_GAP*h, th=UL_THICK*h, bw=Math.max(w,.45*h)+lw, y0=bottom+gap; g.fillRect(-bw/2,y0,bw,th); bottom=y0+th; hw=Math.max(hw,bw/2); }
  g.restore();
  const pad=KEEP_PAD*h;
  return {w,h,ul,keep:{x,y,rot,l:-hw-pad,r:hw+pad,t:top-pad,b:bottom+pad}};
}

/** All of one face's ink: items = [{txt,x,y,rot,css,weight,px,stroke,underline}] (x,y in px from the cell centre (cx,cy), y down). Returns the keep-out boxes (cell-centre coordinates; a straddling piece gives {poly}). An item with `m` (+ `clip`) is one face's piece of a straddling numeral. */
export function drawFaceInk(g, cx, cy, items, fill, cell){
  const keep=[];
  for(const it of items){
    if(it.m){ /* a piece of a straddling numeral (straddle.js decal): the glyph is drawn through the affine map it.m (glyph px -> cell px from the cell centre), clipped to this face's polygon it.clip (and the cell), so the pieces on the faces it spans line up */
      g.save(); g.beginPath(); g.rect(cx-cell/2,cy-cell/2,cell,cell); g.clip(); g.beginPath(); it.clip.forEach(([px,py],i)=>i?g.lineTo(cx+px,cy+py):g.moveTo(cx+px,cy+py)); g.closePath(); g.clip();
      g.translate(cx,cy); g.transform(...it.m);
      const k=drawNumeral(g,it.txt,0,0,0,{css:it.css,weight:it.weight,px:it.px,stroke:it.stroke,underline:it.underline,fill}).keep, [a,b,c,d,e,f]=it.m;
      g.restore(); keep.push({poly:[[k.l,k.t],[k.r,k.t],[k.r,k.b],[k.l,k.b]].map(([X,Y])=>[a*X+c*Y+e,b*X+d*Y+f])}); continue; }
    const k=drawNumeral(g,it.txt,cx+it.x,cy+it.y,it.rot,{css:it.css,weight:it.weight,px:it.px,stroke:it.stroke,underline:it.underline,fill}).keep; k.x=it.x; k.y=it.y; keep.push(k); }
  return keep;
}

/** Clip g (origin at the cell centre) so nothing is drawn inside the keep-out boxes of the face. */
export function clipOutKeep(g, cell, keep){
  for(const k of keep||[]){ const c=Math.cos(k.rot||0), s=Math.sin(k.rot||0); g.beginPath(); g.rect(-cell/2,-cell/2,cell,cell);
    (k.poly||[[k.l,k.t],[k.r,k.t],[k.r,k.b],[k.l,k.b]].map(([a,b])=>[k.x+a*c-b*s,k.y+a*s+b*c])).forEach(([px,py],i)=>{ i?g.lineTo(px,py):g.moveTo(px,py); }); g.closePath(); g.clip('evenodd'); }
}

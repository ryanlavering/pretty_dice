/* The throw page, index.html?throw=1 (PD-479): only the mat and the dice, made to sit in a frame of another page of the same web address.
   It talks with that page by postMessage, both ways checked for the same origin and for the window:
     mat -> {pd:'ready',v:1}          loaded, can throw
     page -> {pd:'dice',id,dice:[20,8]} lay these out (1 to 12 of d4 d6 d8 d10 d12 d20 d100)
     page -> {pd:'throw',id}          throw them now; a flick on the mat does the same
     mat -> {pd:'thrown',id}          they are rolling
     mat -> {pd:'landed',id,values}   what each shows, in the order asked, once
     mat -> {pd:'no',id,why}          cannot
   Only faces go out, never sums, and nothing that comes in can set a result: the throw is the app's own.
   Nothing is saved: index.html drops every storage write in this mode before any other script runs. */
export const THROW_SIDES=[4,6,8,10,12,20,100];
export const THROW_MAX=12;
export function throwNotation(list){ return list.map(s=>'1d'+(s===100?'%':s)).join('+'); }
export function throwListOK(list){ return Array.isArray(list)&&list.length>=1&&list.length<=THROW_MAX&&list.every(s=>THROW_SIDES.includes(s)); }
/* dice: the app's dice on the mat; parts: the faces read ({label}). d% is two dice (tens, ones) and one value, 00+0 = 100; a d10's 0 is 10. */
export function throwValues(dice,parts){
  const out=[];
  dice.forEach((d,i)=>{ if(d.part==='tens'){ const t=parts[i].label+parts[i+1].label; out.push(t===0?100:t); }
    else if(d.part!=='ones') out.push(d.name==='d10'&&parts[i].label===0?10:parts[i].label); });
  return out;
}
/* app: {stage, lay(notation), toss(velocity), dice(), read(), atRest(), flickVel(dx,dy,ms), flickMin(pointerType), flickMs} */
export function startThrowPage(app){
  const framed=window.parent!==window, origin=location.origin;
  let cur=null;   // {id, phase:'laid'|'thrown'|'done'}
  const post=m=>{ if(framed) window.parent.postMessage(m,origin); };
  const no=(id,why)=>post({pd:'no',id,why});
  function lay(id,list){
    if(!throwListOK(list)){ cur=null; no(id,'dice'); return; }
    try{ app.lay(throwNotation(list)); cur={id,phase:'laid'}; }
    catch(e){ console.error(e); cur=null; no(id,'error'); }
  }
  function toss(vel){
    if(!cur||cur.phase!=='laid') return;
    cur.phase='thrown';
    try{ app.toss(vel); post({pd:'thrown',id:cur.id}); }
    catch(e){ console.error(e); no(cur.id,'error'); cur=null; }
  }
  /* The app calls this each time it has read the dice. A leaning die is thrown again by the app itself, so only a read with every die flat counts; a short wait checks that the faces hold. */
  function landed(){
    const c=cur; if(!c||c.phase!=='thrown'||!app.atRest()) return;
    const seen=throwValues(app.dice(),app.read()).join();
    setTimeout(()=>{ if(cur!==c||c.phase!=='thrown'||!app.atRest()) return;
      const values=throwValues(app.dice(),app.read()); if(values.join()!==seen){ landed(); return; }
      c.phase='done'; post({pd:'landed',id:c.id,values}); },250);
  }
  if(framed){
    addEventListener('message',e=>{
      if(e.origin!==origin||e.source!==window.parent) return;
      const m=e.data; if(!m||typeof m!=='object') return;
      if(m.pd==='dice') lay(m.id,m.dice);
      else if(m.pd==='throw'){ if(cur&&cur.id===m.id) toss(null); else no(m.id,'unknown'); }
    });
  } else {
    const p=document.createElement('div'); p.id='throwsay';
    const a=document.createElement('a'); a.href='./'; a.textContent='Open Pretty Dice';
    p.append('This mat throws dice for another game.',a); document.body.append(p);
  }
  /* Only a flick does anything on the mat: the app's own taps, drags, menus and keys never see these events. */
  let down=null;
  const eat=e=>e.stopPropagation();
  for(const t of ['pointermove','wheel','contextmenu','click','dblclick']) app.stage.addEventListener(t,e=>{ e.preventDefault(); eat(e); },{capture:true,passive:false});
  app.stage.addEventListener('pointerdown',e=>{ eat(e); down={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()}; try{ e.target.setPointerCapture(e.pointerId); }catch{} },true);
  app.stage.addEventListener('pointercancel',e=>{ eat(e); down=null; },true);
  app.stage.addEventListener('pointerup',e=>{ eat(e); const d=down; down=null; if(!d||d.id!==e.pointerId) return;
    const dx=e.clientX-d.x, dy=e.clientY-d.y, ms=performance.now()-d.t;
    if(Math.hypot(dx,dy)>app.flickMin(e.pointerType)&&ms<app.flickMs) toss(app.flickVel(dx,dy,Math.max(30,ms))); },true);
  for(const t of ['keydown','keyup']) addEventListener(t,eat,true);
  lay(null,[20]);   // something on the mat until the page asks for its dice
  if(cur) cur.phase='done';
  post({pd:'ready',v:1});
  return {landed};
}

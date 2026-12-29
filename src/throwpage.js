/* The throw page, index.html?throw=1 (PD-479): only the mat and the dice, made to sit in a frame of another page of the same web address.
   It talks with that page by postMessage, both ways checked for the same origin and for the window:
     mat -> {pd:'ready',v:1}          loaded, can throw
     page -> {pd:'dice',id,dice:[20,8]} lay these out (1 to 12 of d4 d6 d8 d10 d12 d20 d100)
     page -> {pd:'throw',id}          throw them now; a flick on the mat does the same
     mat -> {pd:'thrown',id}          they are rolling
     mat -> {pd:'again',id,n}         n leaning dice are about to be thrown again: allow more time (PD-484)
     mat -> {pd:'landed',id,values}   what each shows, in the order asked, once
     page -> {pd:'total',id,total,sub} optional, after landed: what the throw comes to by the game's rules, shown large on the mat ('17', '12 + 5')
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
/* What the mat shows of a throw before, or without, the game's own total. Bonuses and advantage are the game's to know, so d20s are never added up; other dice are. */
export function throwSummary(list,values){
  if(values.length===1) return {total:String(values[0]),sub:''};
  if(list.includes(20)) return {total:values.join(' \u00B7 '),sub:''};
  return {total:String(values.reduce((a,b)=>a+b,0)),sub:values.join(' + ')};
}
/* app: {stage, lay(notation), toss(velocity), dice(), read(), atRest(), leaning(), waiting(), flickVel(dx,dy,ms), flickMin(pointerType), flickMs}. leaning(): how many dice lie leaning, about to be thrown again; waiting(): is a leaning die being given time to fall flat */
export function startThrowPage(app){
  const framed=window.parent!==window, origin=location.origin;
  let cur=null, watch=0;   // {id, list, phase:'laid'|'thrown'|'done', again: thrown again so far}
  const tell=document.createElement('div'), tot=document.createElement('div'), say=document.createElement('div');
  tell.id='throwtell'; tell.setAttribute('role','status'); tot.className='tot'; say.className='say'; tell.append(tot,say); document.body.append(tell);
  const show=(total,words)=>{ if(tot.textContent!==total) tot.textContent=total; if(say.textContent!==words) say.textContent=words; tot.classList.toggle('long',total.length>7); tell.classList.toggle('on',!!(total||words)); };
  const text=(v,n)=>(typeof v==='string'||Number.isFinite(v))?String(v).replace(/\s+/g,' ').trim().slice(0,n):'';
  /* PD-484: a die that leans says so, and says that it is thrown again */
  function look(){
    const c=cur; if(!c||c.phase!=='thrown'){ clearInterval(watch); return; }
    const n=app.leaning();
    if(n){ if(!c.lean){ c.lean=true; c.again++; post({pd:'again',id:c.id,n}); } show('',n>1?n+' dice are leaning: throwing them again':'A die is leaning: throwing it again'); }
    else { c.lean=false; if(app.waiting()) show('','A die is leaning: giving it a moment'); else if(!app.atRest()) show('',c.again?'Thrown again, because it was leaning':''); }
  }
  const post=m=>{ if(framed) window.parent.postMessage(m,origin); };
  const no=(id,why)=>post({pd:'no',id,why});
  function lay(id,list){
    clearInterval(watch); show('','');
    if(!throwListOK(list)){ cur=null; no(id,'dice'); return; }
    try{ app.lay(throwNotation(list)); cur={id,list:[...list],phase:'laid',again:0,lean:false}; }
    catch(e){ console.error(e); cur=null; no(id,'error'); }
  }
  function toss(vel){
    if(!cur||cur.phase!=='laid') return;
    cur.phase='thrown';
    try{ app.toss(vel); post({pd:'thrown',id:cur.id}); clearInterval(watch); watch=setInterval(look,150); }
    catch(e){ console.error(e); no(cur.id,'error'); cur=null; }
  }
  /* The app calls this each time it has read the dice. A leaning die is thrown again by the app itself, so only a read with every die flat counts; a short wait checks that the faces hold. */
  function landed(){
    const c=cur; if(!c||c.phase!=='thrown'||!app.atRest()) return;
    const seen=throwValues(app.dice(),app.read()).join();
    setTimeout(()=>{ if(cur!==c||c.phase!=='thrown'||!app.atRest()) return;
      const values=throwValues(app.dice(),app.read()); if(values.join()!==seen){ landed(); return; }
      c.phase='done'; clearInterval(watch); const s=throwSummary(c.list,values); show(s.total,s.sub); post({pd:'landed',id:c.id,values}); },250);
  }
  if(framed){
    addEventListener('message',e=>{
      if(e.origin!==origin||e.source!==window.parent) return;
      const m=e.data; if(!m||typeof m!=='object') return;
      if(m.pd==='dice') lay(m.id,m.dice);
      else if(m.pd==='total'){ if(cur&&cur.id===m.id&&cur.phase==='done'&&text(m.total,16)) show(text(m.total,16),text(m.sub,60)); }   // words only: the faces stay as they fell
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

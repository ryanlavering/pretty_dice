// "X. Undo": a small bar for a change that has no other way back (PD-290, PD-308). One at a time: a newer offer replaces the older one.
let bar=null, timer=0;
export function hideUndo(){ clearTimeout(timer); if(bar) bar.hidden=true; }
/** Show text with an Undo button for ms; pressing it runs fn once. */
export function offerUndo(text,fn,ms=12000){
  if(!bar){ bar=document.createElement('div'); bar.id='undobar'; bar.setAttribute('role','status'); document.body.append(bar); }
  clearTimeout(timer);
  const t=document.createElement('span'), u=document.createElement('button'), x=document.createElement('button');
  t.textContent=text; u.type=x.type='button'; u.className='btn pri'; u.id='undobtn'; u.textContent='Undo'; x.className='btn'; x.textContent='×'; x.setAttribute('aria-label','Dismiss');
  u.onclick=()=>{ hideUndo(); fn(); }; x.onclick=hideUndo;
  bar.replaceChildren(t,u,x); bar.hidden=false; place(); timer=setTimeout(hideUndo,ms);
}
/* just above the roll dock, so it never covers the Roll button */
function place(){ if(!bar||bar.hidden) return; bar.style.bottom=''; const q=document.getElementById('qbar'), r=q&&q.getBoundingClientRect(); if(r&&r.height&&r.top>60) bar.style.bottom=Math.round(innerHeight-r.top+8)+'px'; }
addEventListener('resize',place);

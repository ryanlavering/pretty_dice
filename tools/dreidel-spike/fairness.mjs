import {run} from './sim.mjs';
const base={a:.45,h:1,p:.8,tip:.01};
function trial(label,over,n=600){ const res=[]; for(let i=0;i<n;i++) res.push(run({omega:70,tilt:.15,damp:.1,seed:3000+i*7,...base,...over}));
  const side=res.filter(r=>r.flat>.97), ts=res.map(r=>r.t).sort((x,y)=>x-y), f=new Map(); side.forEach(r=>f.set(r.face,(f.get(r.face)||0)+1));
  const fs=[...f.entries()].sort((a,b)=>a[0]-b[0]).map(e=>e[1]); const mean=side.length/4, chi=fs.reduce((a,c)=>a+(c-mean)**2/mean,0);
  console.log(label.padEnd(30),'side',side.length+'/'+n,'t med',ts[n>>1].toFixed(1),'p90',ts[Math.floor(n*.9)].toFixed(1),'max',ts[n-1].toFixed(1),'faces',fs.join('/'),'chi2',chi.toFixed(1)); }
trial('with stem collider',{});
trial('no stem collider',{noStem:true});

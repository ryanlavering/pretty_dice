#!/bin/bash
# In-app dreidel spin measurement: N seeded rolls through the real startRoll/assist code (pd.startRoll + pd.step), headless.
# Usage: tools/dreidel-spike/app-measure.sh N 'DRD overrides as a JS object, e.g. {tip:.002,omegaMed:90}' [seed]
# Needs the test server on 8151 (node scripts/serve.mjs 8151) because scripts/probe-dreidel.mjs points there.
cd "$(dirname "$0")/../.." || exit 1
N=${1:-100}; OV=${2:-{\}}; SEED=${3:-5}; BASE=${4:-1000}
JS="(()=>{ Object.assign(pd.debugCtl.DRD,$OV); globalThis.__DREIDEL={tip:pd.debugCtl.DRD.tip}; pd.buildDice(); const out=[]; for(let n=1;n<=$N;n++){ pd.reseed($BASE+n); pd.startRoll(); let fall=null, maxTravel=0, t=0; const b=pd.bodies[0], om=b.dreidelOmega, th=b.dreidelTilt; const x0=b.position.x,z0=b.position.z;
  while(!pd.settled&&t<2000){ pd.step(3); t++; const q=b.quaternion, ay=2*(q.y*q.z-q.w*q.x); if(fall==null&&Math.abs(ay)<.36) fall=pd.rollT; maxTravel=Math.max(maxTravel,Math.hypot(b.position.x-x0,b.position.z-z0)); }
  out.push({om:+om.toFixed(1),th:+th.toFixed(2),fall,t:pd.rollT,leans:pd.leans.filter(Boolean).length,face:pd.faces[0],tr:maxTravel,settled:pd.settled}); } return out; })()"
node scripts/probe-dreidel.mjs "$JS" --query 'shape=dreidel&lite' --seed "$SEED" 2>/dev/null > /tmp/dreidel-app-measure.json
python3 tools/dreidel-spike/app-stats.py /tmp/dreidel-app-measure.json

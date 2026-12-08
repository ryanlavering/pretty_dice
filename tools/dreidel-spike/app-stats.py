import json,sys
from collections import Counter
d=json.load(open(sys.argv[1]))
print(len(d), 'unsettled',sum(not r['settled'] for r in d),'leans',sum(r['leans'] for r in d))
fs=sorted(r['fall'] if r['fall'] is not None else r['t'] for r in d)
q=lambda p:fs[int(p*(len(fs)-1))]
print('fall p5/25/50/75/95/max',[round(q(p),1) for p in (.05,.25,.5,.75,.95,1)])
ts=sorted(r['t'] for r in d); print('settle p5/50/95/max',[round(ts[int(p*(len(ts)-1))],1) for p in (.05,.5,.95,1)])
c=Counter(r['face'] for r in d); print(dict(c)); m=len(d)/4; print('chi2',round(sum((c[k]-m)**2/m for k in (1,2,3,4)),1))
tr=sorted(r['tr'] for r in d); print('travel med/p90/max',round(tr[len(tr)//2],2),round(tr[int(.9*len(tr))],2),round(tr[-1],2))
print('fall buckets 0-2,2-4,4-6,6-8,8+',[sum(a<=x<b for x in fs) for a,b in((0,2),(2,4),(4,6),(6,8),(8,99))])

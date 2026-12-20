"""Wood left between any two cut lines of a part (hole to hole, hole to edge) and narrow necks. python tools/strip_check.py 3 [limit]"""
import json,sys,itertools
from shapely.geometry import Polygon,LineString
from shapely.ops import nearest_points
d=json.load(open(f'out/kit_{sys.argv[1]}.json')); lim=float(sys.argv[2]) if len(sys.argv)>2 else 1.45; seen=set(); bad=[]; small=9e9
for p in d['parts']:
    if p['id'] in seen: continue
    seen.add(p['id']); rings=[Polygon(p['outer']).exterior]+[Polygon(h).exterior for h in p['holes']]
    small=min([small]+[Polygon(h).area for h in p['holes']])
    for (i,a),(j,b) in itertools.combinations(enumerate(rings),2):
        w=a.distance(b)
        if w<lim: q=nearest_points(a,b)[0]; bad.append((round(w,2),p['id'],'edge' if i==0 else 'hole','hole',tuple(round(v,1) for v in q.coords[0])))
bad.sort(); out={}
for w,i,*r in bad: out.setdefault(i,[]).append((w,*r))
print('t',d['t'],'strips under',lim,'mm:',sum(map(len,out.values())),'| smallest hole mm2',round(small,2))
for i,v in out.items(): print('  ',i,len(v),v[:3])

"""Collision test of the build guide: replays every move exactly as the page shows it.
A moving part may not enter a placed part or the table top. python tools/guide_check.py out/guide_3.json"""
import json,sys,numpy as np
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from manifold3d import Manifold,CrossSection
d=json.load(open(sys.argv[1])); t=d['t']; S=[]; bad=0; n=0; worst=0
def box(b): return np.array(b).reshape(2,3)
for p in d['parts']:
    q=orient(Polygon(p['outer'],p['holes']),1.0); f=p['f']
    m=CrossSection([np.array(q.exterior.coords[:-1])]+[np.array(h.coords[:-1]) for h in q.interiors]).extrude(t).translate([0,0,-t/2])
    S.append(m.transform(np.array([[f['u'][i],f['v'][i],f['n'][i],f['o'][i]] for i in range(3)],float)))
placed=[]
def hit(a,A,b,B):
    x,y=box(a.bounding_box()),box(b.bounding_box())
    if (x[1]<y[0]+1e-3).any() or (x[0]>y[1]-1e-3).any(): return 0
    return (a^b).volume()
for k,m in enumerate(d['moves']):
    if 'part' in m: mov=[m['part']]; poses=[{m['part']:M} for M in m['poses']]
    else: mov=[i for i in placed if d['parts'][i]['group'] in m['ways']]; w=m['ways']; L=len(next(iter(w.values()))); poses=[{i:w[d['parts'][i]['group']][e] for i in mov} for e in range(L)]
    assert mov,m['title']
    rest=[(i,S[i].transform(np.array(m['still'][d['parts'][i]['group']],float))) for i in placed if i not in mov]; seen=set()
    for e,po in enumerate(poses):
        n+=1
        for i in mov:
            a=S[i].transform(np.array(po[i],float)); lo=a.bounding_box()[1]
            on_base='base'==d['parts'][i]['group'] or any(d['parts'][j]['group']=='base' for j in placed)
            if lo<-t-.02 and ('table',i) not in seen: seen.add(('table',i)); bad+=1; print(k+1,m['title'],'|',d['parts'][i]['key'],'goes',round(-t-lo,2),'mm into the table at pose',e,'of',len(poses)-1)
            for j,b in rest:
                if (i,j) in seen: continue
                v=hit(a,0,b,0); worst=max(worst,v if v<=.08 else 0)
                if v>.08: seen.add((i,j)); bad+=1; print(k+1,m['title'],'|',d['parts'][i]['key'],'hits',d['parts'][j]['key'],round(v,2),'mm3 at pose',e,'of',len(poses)-1)
    if 'part' in m: placed.append(m['part'])
# the last pose must be the finished model
end=d['moves'][-1]['still']; off=max(abs(np.array(M,float)-np.eye(4)[:3]).max() for M in end.values())
print('t',t,'moves',len(d['moves']),'poses',n,'placed',len(set(placed)),'end pose error',round(off,6),'largest ignored touch',round(worst,3),'PROBLEMS',bad)

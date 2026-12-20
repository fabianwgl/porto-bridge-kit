"""Nudges parts on the boards until every gap is at least WANT mm at 2.7, 3.0 and 3.3 mm ply.
Run tools/sheets.js for the three thicknesses first (out/chk_2.7, out/chk_3, out/chk_3.3). Rewrites site/layout.js"""
import json,re,math
from shapely.geometry import Polygon
from shapely.affinity import translate
from shapely.ops import nearest_points
WANT,EDGE,W,H=1.0,3.6,400,300
src=open('site/layout.js').read(); L=json.loads(re.search(r'const L=(\{.*?\n?\});?\s*\nif',src,re.S).group(1))
G={}
for t in ('2.7','3','3.3'):
    for s in range(3):
        for p in json.load(open(f'out/chk_{t}/sheet-{s+1}.json')): G.setdefault(p['key'],[]).append(Polygon(p['outer']))
sh={k:[0.,0.] for k in G}; at=lambda k,i:translate(G[k][i],*sh[k]); area={k:G[k][0].area for k in G}
pairs=[(a,b) for s in range(3) for ks in [[k for k in G if L[k]['s']==s]] for i,a in enumerate(ks) for b in ks[i+1:] if G[a][1].distance(G[b][1])<5]
for it in range(600):
    worst=9
    for a,b in pairs:
        for i in range(3):
            p,q=at(a,i),at(b,i); d=p.distance(q); worst=min(worst,d)
            if d<WANT:
                n,m=nearest_points(p,q); v=(m.x-n.x,m.y-n.y); l=math.hypot(*v)
                if l<1e-6: c=(q.centroid.x-p.centroid.x,q.centroid.y-p.centroid.y); v=c; l=math.hypot(*c)
                k=(WANT-d+.02)/l; fa=area[b]/(area[a]+area[b])
                sh[a][0]-=v[0]*k*fa; sh[a][1]-=v[1]*k*fa; sh[b][0]+=v[0]*k*(1-fa); sh[b][1]+=v[1]*k*(1-fa)
    for k in G:
        for i in range(3):
            b=at(k,i).bounds; sh[k][0]+=max(0,EDGE-b[0])-max(0,b[2]-W+EDGE); sh[k][1]+=max(0,EDGE-b[1])-max(0,b[3]-H+EDGE)
    if worst>=WANT-.001: break
print('rounds',it+1,'smallest gap',round(worst,3),'moved',sum(1 for v in sh.values() if math.hypot(*v)>.01),'largest move',round(max(math.hypot(*v) for v in sh.values()),2))
assert worst>.95
for k,(x,y) in sh.items(): L[k]['x']=round(L[k]['x']+x,3); L[k]['y']=round(L[k]['y']+y,3)
body='{'+','.join('\n"%s":%s'%(k,json.dumps(v,separators=(',',':'))) for k,v in L.items())+'}'
open('site/layout.js','w').write(re.sub(r'const L=\{.*?\n?\};?\s*\nif',lambda m:'const L='+body+';\nif',src,count=1,flags=re.S))
